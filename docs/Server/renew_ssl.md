
### Renew SSL Process for Clients on the TestSeries Server

To renew an SSL certificate for any client hosted on the TestSeries server, follow the steps below:

1. **Connect to the TestSeries server** and attach to the tmux session:
   - Run: `tmux a -t J`
   - Once inside, press **Ctrl + b → 4** to switch to the **SSL window**.

2. **View SSL configuration files**:
   - Navigate to: `/etc/nginx/conf.d/ssl_clients`
   - Run `ls` to check the available client SSL configuration files.

3. **Automated SSL Renewal**:
   - The script **`renewssl.py`** handles daily SSL renewals for all clients via a scheduled cron job.
   - If the automatic renewal fails for a specific client, proceed with manual renewal.

4. **Manual SSL Renewal Steps**:
   - Locate the client configuration file in `/etc/nginx/conf.d/ssl_clients`.
   - Temporarily move it to the home directory:
     - `sudo mv <client-domain>.conf ~`
   - Test and reload Nginx:
     - `sudo nginx -t`
     - `sudo service nginx reload`
   - Manually renew the SSL certificate using Certbot:
     ```
     sudo certbot        --config-dir /home/ubuntu/certbot/config        --work-dir /home/ubuntu/certbot/work        --logs-dir /home/ubuntu/certbot/logs/        --webroot-path /home/ubuntu/public_html/wl_shaman        -d <domain> -d www.<domain>        certonly
     ```
     *(The exact Certbot command is available in the `renewSSL` method inside `renewSSL.py`.)*
   - After renewal, move the configuration file back to its original directory:
     - `sudo mv <client-domain>.conf /etc/nginx/conf.d/ssl_clients/`
   - Run Nginx test and reload again:
     - `sudo nginx -t`
     - `sudo service nginx reload`

---

### Renew SSL Process for ERP Server

1. **Connect to the ERP server**:
   - Run: `tmux a -t J`
   - Navigate to `/home/ubuntu/J/general`
   - Confirm the presence of the SSL renewal script using `ls`:
     - Script name: **`renewssl.py`**

2. **Automated Renewal via Cron**:
   - The script is configured in cron to run **every 15 days** automatically.
   - To check or update the schedule, open the crontab:
     - `crontab -e`

3. **Manual ERP SSL Renewal (If Required)**:
   - Navigate to: `/etc/nginx/conf.d/wp_erps`
   - All ERP SSL configurations are stored here.
   - Follow the same process used in the TestSeries manual SSL renewal.
   - For reference commands, review the script:
     - `shaman/util/general/renewERPSSL.py`

---

### SSL Renewal Process for the portal `https://dbsproxystream.edugorilla.com`

This server acts as a **backup content server** for high video consumption clients.  
The SSL certificates for this server follow a separate renewal process.

Refer to the complete SSL renewal documentation here:

🔗 **https://gitlab.com/edugorilla1/Dropbox-Proxy-Stream-Download**
