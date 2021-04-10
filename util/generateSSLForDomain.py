import sys, subprocess


def runCMD(cmd):
    proc = subprocess.Popen(cmd, shell=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    out, err = proc.communicate()
    if err:
        err = err.decode('utf-8')
        raise Exception(err)
    return out.decode('utf-8')


def main(domain_name):
    default_template_path = "/home/ubuntu/public_html/wl_shaman/util/wl_client_nginx_template.config"
    final_nginx_config_folder = "/etc/nginx/conf.d/ssl_clients"

    # Generate SSL config from certbot
    cmd = "certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ certonly --webroot --webroot-path /home/ubuntu/public_html/wl_shaman -d %s" % domain_name
    runCMD(cmd)

    # Create the new nginx config for the client and move to required location with "sudo" (We first create locally, as Python cannot write in required location)
    with open(default_template_path, "r", encoding="utf-8") as f:
        file_data = f.read()
    file_data = file_data.replace("exampledomain.com", domain_name)
    nginx_config_file_name = "%s.conf" % domain_name
    with open(nginx_config_file_name, "w", encoding="utf-8") as f:
        f.write(file_data)
    cmd = "sudo mv %s %s" %  (nginx_config_file_name, final_nginx_config_folder)
    runCMD(cmd)

    # Reload nginx to make the configuration file effective
    cmd = "sudo service nginx reload"
    runCMD(cmd)


if __name__ == '__main__':
    domain_name = sys.argv[1]
    main(domain_name)