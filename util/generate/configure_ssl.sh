# domain_name = domain_name

# UPDATE eg_whitelabel_clients SET fqdn = 'https://domain_name' WHERE domain = 'domain_name';

set -e

sudo certbot --webroot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ --webroot-path /home/ubuntu/public_html/wl_shaman -d domain_name arg_for_www_domain certonly

if [ -e /home/ubuntu/public_html/wl_shaman/util/generate/temp-nginx-conf/domain_name.conf ]
then
    echo "Copy from backup ssl nginx config"
	sudo cp /home/ubuntu/public_html/wl_shaman/util/generate/temp-nginx-conf/domain_name.conf /etc/nginx/conf.d/ssl_clients/domain_name.conf
else
    echo "Create new ssl nginx config"
	python create_ssl_ngix_config.py domain_name
fi

sudo nginx -t
# sudo service nginx reload