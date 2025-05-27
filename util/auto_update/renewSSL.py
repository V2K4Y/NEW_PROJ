import asyncio, glob, os, re, traceback, math, asyncpg, sys
from subprocess import Popen, PIPE
from datetime import datetime, timezone
from dateutil import tz
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


NGINX_SSL_TEMP_PATH = "/etc/nginx/conf.d/temp_configs"
NGINX_SSL_LIVE_FOLDER_PATH = "/etc/nginx/conf.d/ssl_clients"

def runCMD(cmd, show_command=True, success_indicator_word_in_error=None, success_indicator_word_in_success=None):
    if show_command: print('  |', cmd)
    proc = Popen(cmd, shell=True, stdout=PIPE, stderr=PIPE)
    out, err = proc.communicate()
    out = out.decode('utf-8')
    if err:
        err = err.decode('utf-8')
        if (success_indicator_word_in_error is None or success_indicator_word_in_error not in err) and 'failure' not in err:
            if success_indicator_word_in_success is None or success_indicator_word_in_success not in out:
                print("out:", out)
                print("err:", err)
                raise Exception(err)
    return out, err if err else None


def getCertificateExpireDate(certbot_client_folder_path):
    def parseDate(date_str):
        date_str = date_str.split('=')[1]
        return datetime.strptime(date_str, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
    cmd = "openssl x509 -dates -noout < %s/cert.pem" % certbot_client_folder_path
    output, err = runCMD(cmd, False)
    cert_start_date, cert_expire_date = list(map(parseDate, output.splitlines()))
    return cert_expire_date


def getNginxSSLFilePath(certbot_client_folder_path):
    domain_name = os.path.basename(certbot_client_folder_path)
    cmd = 'sudo grep -rl "\\b%s\\b" %s' % (domain_name, NGINX_SSL_LIVE_FOLDER_PATH)
    output, err = runCMD(cmd, False)
    if len(output.splitlines()) != 1:
        raise Exception("Multiple files / No File found for domain")
    return output.strip()


def moveClientNginxLiveConfigToTemp(nginx_client_config_file_path):
    cmd = "sudo mv %s %s" % (nginx_client_config_file_path, NGINX_SSL_TEMP_PATH)
    runCMD(cmd)


def moveClientNginxTempConfigToLiveLocation(nginx_client_config_file_path):
    temp_path = "%s/%s" % (NGINX_SSL_TEMP_PATH, os.path.basename(nginx_client_config_file_path))
    if not os.path.exists(temp_path):
        return

    cmd = "sudo mv %s %s" % (temp_path, os.path.dirname(nginx_client_config_file_path))
    runCMD(cmd)


def renewSSL(certbot_client_folder_path):
    domain_name = os.path.basename(certbot_client_folder_path)
    cmd = "sudo certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ --webroot-path /home/ubuntu/public_html/wl_shaman renew --cert-name %s" % domain_name
    output, err = runCMD(cmd, success_indicator_word_in_success='Congratulations, all renewals succeeded.')
    print(output)

    print('@@@@ 63', output)
    print('@@@@ 64', err)

    # If the primary domain shows up in the error, then we will consider that the website is no longer operational and we will delete the certificates
    # Note: 'Input the webroot for ' is just a extra check that is important to us and not get the certifcate deleted for those corner cases
    if 'All renewal attempts failed' in err and 'Input the webroot for ' not in err and ('Domain: %s' % domain_name) in output:
        # Delete the certificate
        cmd = "sudo certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ delete --cert-name %s" % domain_name
        output, err = runCMD(cmd, success_indicator_word_in_success='Deleted all files relating to certificate')
        print('@@@@ 72', output)
        print('@@@@ 73', err)

        # Delete the nginx config file
        cmd = "sudo rm %s/%s.conf" % (NGINX_SSL_TEMP_PATH, domain_name)
        output, err = runCMD(cmd)

        return

    # This is the case when "webroot_map" was not in config file
    if 'All renewal attempts failed' in err and ('Failed authorization procedure. www.%s' % domain_name) in err:
        print('>> The string that you were lookig for has been found')

        cmd = "sudo certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ certonly --webroot --webroot-path /home/ubuntu/public_html/wl_shaman -d %s" % domain_name
        output, err = runCMD(cmd, success_indicator_word_in_success='Congratulations! Your certificate and chain have been saved at')
        print('@@@@ 87', output)
        print('@@@@ 88', err)
        return


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'renewSSL.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return 

    certbot_live_folder = "/home/ubuntu/certbot/config/live"
    current_time = datetime.utcnow().replace(tzinfo=timezone.utc)

    expired_cert_info_array = []
    for certbot_client_folder_path in glob.glob(certbot_live_folder + "/*"):
        if not os.path.isdir(certbot_client_folder_path):
            continue
        cert_expire_date = getCertificateExpireDate(certbot_client_folder_path)
        if os.path.basename(certbot_client_folder_path) == "testseries.careerachiever360.com":
            continue
        if (cert_expire_date - current_time).days < 5:
            print("Certificate expired:", os.path.basename(certbot_client_folder_path))
            try:
                nginx_client_config_path = getNginxSSLFilePath(certbot_client_folder_path)
            except:
                # Skip the website certificate that has issue becuase we don't wan't the overall process to stop due to issue with a specific website 
                continue
            expired_cert_info_array.append([certbot_client_folder_path, nginx_client_config_path])

    print('>> Total websites to renew:', len(expired_cert_info_array))

    batch_size = 20
    total_batches = math.ceil(len(expired_cert_info_array)/batch_size)
    print('>> Total batches:', total_batches)

    for batch_idx in range(0, len(expired_cert_info_array), batch_size):
        print('>> Processing batch: %s/%s' % (round(batch_idx/batch_size)+1, total_batches))

        curr_batch_expired_certificates = expired_cert_info_array[batch_idx : batch_idx + batch_size]

        try:
            # Move expired files to temp location
            print()
            for expired_cert_info in curr_batch_expired_certificates:
                moveClientNginxLiveConfigToTemp(expired_cert_info[1])
            # Reload NGIXN
            print()
            cmd = "sudo service nginx reload"
            runCMD(cmd)
            # Renew SSL
            print()
            for expired_cert_info in curr_batch_expired_certificates:
                try:
                    renewSSL(expired_cert_info[0])
                except:
                    exc_info = sys.exc_info() 
                    traceback_lines = ''.join(traceback.format_exception(*exc_info))
                    error_msg = "%s%s\n%s\n\n" % (traceback_lines, os.path.basename(expired_cert_info[0]), datetime.now())
                    # Error logging for tracking and debugging purposes
                    with open("renew_ssl_for_domain_error.log", "a", encoding="utf-8") as f:
                        f.write(error_msg)
                    traceback.print_exc()            
            # Move temp location SSL files to nginx
            print()
            for expired_cert_info in curr_batch_expired_certificates:
                moveClientNginxTempConfigToLiveLocation(expired_cert_info[1])
            # Reload NGIXN
            print()
            cmd = "sudo service nginx reload"
            runCMD(cmd)
        except:
            print('\n>> ERROR. Restoring nginx SSL config back')
            for expired_cert_info in curr_batch_expired_certificates:
                moveClientNginxTempConfigToLiveLocation(expired_cert_info[1])
            cmd = "sudo service nginx reload"
            runCMD(cmd)

            traceback.print_exc()

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())