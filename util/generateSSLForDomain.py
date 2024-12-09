import sys, subprocess
from datetime import datetime
from os import path


def runCMD(cmd):
    proc = subprocess.Popen(cmd, shell=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    out, err = proc.communicate()
    with open("generate_ssl_for_domain_error.log", "a", encoding="utf-8") as f:
        msg = "CMD: %s\n\nOUT: %s\n\nERR: %s\n\nDATE: %s\n\n------------------\n\n\n" % (cmd, out.decode('utf-8') if out else "", err.decode('utf-8') if err else "", datetime.utcnow())
        f.write(msg)

    out = out.decode('utf-8') if out else ""
    # There is an issue with "certbot" which is even when certificates are successfully generate, it sends some characters in error stream.
    # Hence we also test the success message in "out" before raising an error.
    if err and "Congratulations! Your certificate" not in out:
        err = err.decode('utf-8')
        raise Exception(err)

    return out


def main(domain_name, old_domain=None):
    default_template_path = "/home/ubuntu/public_html/wl_shaman/util/wl_client_nginx_template.config"
    final_nginx_config_folder = "/etc/nginx/conf.d/ssl_clients"

    '''
    Generate SSL config from certbot. 
    IMPORTANT: 
    1. '-n' flag: It is added to prevent blocking on user input
    2. '--expand' flag: If an existing certificate is a strict subset of the requested names, always expand and replace it with the additional names. 
    '''
    cmd = "certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ certonly --webroot --webroot-path /home/ubuntu/public_html/wl_shaman --expand -n -d %s" % domain_name
    if domain_name[0:4] != 'www.':
        cmd += " -d www.%s" % domain_name
    runCMD(cmd)

    # Create the new nginx config for the client and move to required location with "sudo" (We first create locally, as Python cannot write in required location)
    with open(default_template_path, "r", encoding="utf-8") as f:
        file_data = f.read()
    file_data = file_data.replace("exampledomain.com", domain_name)

    server_block_for_www_domain = '''\nserver {
        listen 80;
        listen 443;
        server_name www.exampledomain.com;

        ssl_certificate /home/ubuntu/certbot/config/live/exampledomain.com/fullchain.pem;
        ssl_certificate_key /home/ubuntu/certbot/config/live/exampledomain.com/privkey.pem;

        return 301 $scheme://exampledomain.com$request_uri;\n}\n''' if domain_name[0:4] != 'www.' else ''
    server_block_for_www_domain = server_block_for_www_domain.replace("exampledomain.com", domain_name)
    file_data = file_data.replace('server_block_for_www_domain', server_block_for_www_domain)

    nginx_config_file_name = "%s.conf" % domain_name
    with open(nginx_config_file_name, "w", encoding="utf-8") as f:
        f.write(file_data)
    cmd = "sudo mv %s %s" %  (nginx_config_file_name, final_nginx_config_folder)
    runCMD(cmd)

    if old_domain:
        old_domain_nginx_conf_file_path = "/etc/nginx/conf.d/ssl_clients/%s.conf" % old_domain
        if path.exists(old_domain_nginx_conf_file_path):
            try:
                if path.exists("/home/ubuntu/certbot/config/live/%s" % old_domain) or path.exists("/home/ubuntu/certbot/config/renewal/%s" % old_domain):
                    cmd = "certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ delete --cert-name %s" % old_domain
                    runCMD(cmd)
            except Exception as e:
                with open("remove_ssl_for_domain_error.log", "a", encoding="utf-8") as f:
                    msg = "CMD: %s\n\nERR: %s\n\nDATE: %s\n\n------------------\n\n\n" % (cmd, e, datetime.utcnow())
                    f.write(msg)
            cmd = "sudo rm %s" % old_domain_nginx_conf_file_path
            runCMD(cmd)

    # Reload nginx to make the configuration file effective
    cmd = "sudo service nginx reload"
    runCMD(cmd)


if __name__ == '__main__':
    domain_name = sys.argv[1]
    old_domain = sys.argv[2] if len(sys.argv) >= 3 else None
    main(domain_name, old_domain)
