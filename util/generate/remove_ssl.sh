sudo rm -rf /home/ubuntu/certbot/config/live/domain_name
sudo rm -rf /home/ubuntu/certbot/config/archive/domain_name
sudo rm -rf /home/ubuntu/certbot/config/renewal/domain_name
certbot --config-dir /home/ubuntu/certbot/config --work-dir /home/ubuntu/certbot/work --logs-dir /home/ubuntu/certbot/logs/ delete --cert-name domain_name
sudo mv /etc/nginx/conf.d/ssl_clients/domain_name.conf /home/ubuntu/public_html/wl_shaman/util/generate/temp-nginx-conf/domain_name.conf
sudo nginx -t
