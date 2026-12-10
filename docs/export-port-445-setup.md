# Cloudflare and Nginx with public 81/445 forwarding

Prepared 6 October 2026 for the selected topology. Public IPv4: **124.123.79.84**. Hostname: **exports.edugorilla.org**. Public **81 -> export-server private 80**, public **445 -> export-server private 443**. Existing public 80/443 remain assigned to the first project. This guide does not change that server and does not run a database migration.

The result is **https://exports.edugorilla.org:445**, including the port in every generated download link. DNS maps the hostname to the IP; it does not select a port. A URL without `:445` reaches the first project on public 443. This is the unavoidable tradeoff of direct port-based separation. Cloudflare's ordinary HTTP proxy does not support 81/445, so this hostname uses DNS only and does not receive Cloudflare proxy/WAF protection. See [Cloudflare supported ports](https://developers.cloudflare.com/fundamentals/reference/network-ports/).

```text
Browser -> exports.edugorilla.org:445 -> 124.123.79.84:445
        -> router -> export server private IP:443 -> Nginx
        -> Node at 127.0.0.1:3100 validates the ticket
        -> Nginx serves the permitted ZIP from /data/exports
```

## 1. Configure Cloudflare DNS

Open Cloudflare -> **edugorilla.org -> DNS -> Records**. Inspect any existing `exports` A/AAAA/CNAME records; update the intended record rather than adding a conflicting destination. Save:

| Field | Value |
|---|---|
| Type | A |
| Name | exports |
| IPv4 address | 124.123.79.84 |
| Proxy status | DNS only, gray cloud |
| TTL | Auto |

Do not enter the port into the address field, and do not change the main website's DNS or zone-wide SSL settings. Do not add AAAA unless this deployment also has verified IPv6 routing. [Cloudflare record instructions](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/).

Cloudflare's proxy SSL mode does not apply to this DNS-only route. Nginx needs a browser-trusted certificate; use Let's Encrypt rather than an Origin CA certificate intended only for a proxied connection.

## 2. Check router and host firewall

Keep these TCP rules targeted at the export server's stable LAN IP:

| Public port | Export server private port |
|---|---|
| 81 | 80 |
| 445 | 443 |

On the export Ubuntu machine:

```bash
ip -br -4 address
sudo ufw status verbose
sudo ss -lntp
```

If UFW is active and these private listener ports are not allowed:

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Allow **80/443** on the Ubuntu machine, because that is what reaches it after router translation. Keep its SSH rules. Do not enable/reset an inactive firewall blindly. Node 3100, PostgreSQL 5443, and Redis 6379 stay private.

Confirm the ISP public IP remains 124.123.79.84; if it changes, update DNS. A stable public IP avoids interruption. Port reachability will be tested after Nginx is configured.

## 3. Install Nginx and Certbot's DNS plugin

Use Ubuntu apt for both Certbot and its plugin:

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-dns-cloudflare dnsutils
dig +short A exports.edugorilla.org @1.1.1.1
dig +short AAAA exports.edugorilla.org @1.1.1.1
```

Expected A answer: **124.123.79.84**. No AAAA is expected for this IPv4-only setup. Do not combine this apt installation with a separate snap-installed Certbot.

## 4. Create a Cloudflare token for certificate DNS validation

In Cloudflare: **profile -> API Tokens -> Create Token**, select the **Edit zone DNS** template. Restrict zone resources to **Include -> Specific zone -> edugorilla.org**. Confirm DNS edit permission for that zone, then create the token. Store it locally; do not send it in chat. This is a separate Cloudflare token, unrelated to Dropbox and the Node signing secrets. [Token creation](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/).

On Ubuntu:

```bash
sudo install -d -o root -g root -m 0700 /root/.secrets/certbot
sudoedit /root/.secrets/certbot/cloudflare.ini
```

Paste the one-line INI setting with the real token:

```ini
dns_cloudflare_api_token = YOUR_PRIVATE_CLOUDFLARE_API_TOKEN
```

Then protect the file:

```bash
sudo chown root:root /root/.secrets/certbot/cloudflare.ini
sudo chmod 0600 /root/.secrets/certbot/cloudflare.ini
```

## 5. Obtain the certificate without using public port 80

```bash
sudo certbot certonly --dns-cloudflare \
  --dns-cloudflare-credentials /root/.secrets/certbot/cloudflare.ini \
  --dns-cloudflare-propagation-seconds 60 \
  -d exports.edugorilla.org
```

Provide your certificate-management email and the required agreement. Certbot creates and removes a temporary TXT validation record through the API. This does not require incoming 80/81/443/445 access and does not change the export A record's proxy status. [DNS plugin instructions](https://certbot-dns-cloudflare.readthedocs.io/en/stable/).

Use the actual paths reported by Certbot. For the first certificate, normally:

```text
/etc/letsencrypt/live/exports.edugorilla.org/fullchain.pem
/etc/letsencrypt/live/exports.edugorilla.org/privkey.pem
```

Do not use the earlier export-server webroot certificate command for this topology: HTTP-01 validates public port 80, not 81. A hostname certificate remains valid when HTTPS uses port 445. [Let's Encrypt validation methods](https://letsencrypt.org/docs/challenge-types/).

## 6. Install the exact Nginx configuration

The full configuration is [nginx-exports-port-445.conf](nginx-exports-port-445.conf). It is for the **export server**, not the first project's server. It listens on private 80/443, redirects HTTP to public :445, keeps private files protected, and initially blocks internal requests until Tornado's IP is configured.

From Windows PowerShell, send the prepared file using your working SSH destination (replace `EXPORT_SERVER_SSH_ADDRESS` with it):

```powershell
scp "D:\VKY\Projects\shaman\docs\nginx-exports-port-445.conf" exportadmin@EXPORT_SERVER_SSH_ADDRESS:/home/exportadmin/
```

On Ubuntu:

```bash
sudo ls -l /etc/nginx/sites-enabled
sudo install -o root -g root -m 0644 "$HOME/nginx-exports-port-445.conf" /etc/nginx/sites-available/exports-port-445
sudoedit /etc/nginx/sites-available/exports-port-445
```

Inside `/internal/`, replace the commented placeholder and uncomment it:

```nginx
allow YOUR_ACTUAL_TORNADO_OUTGOING_IPV4/32;
deny all;
```

Use the fixed IP from which Tornado's requests reach this server, not the admin browser IP. If it is unknown, leave the placeholder commented and keep `deny all`; TLS checks will still work, but Tornado submissions remain blocked. Never use the placeholder as an active directive. If Certbot reported a different certificate directory, update both TLS file paths too.

Enable only one export-site configuration. These commands remove only the earlier example export symlinks if they exist, preserve other sites, and enable the new file:

```bash
if [ -L /etc/nginx/sites-enabled/export-bootstrap ]; then
  sudo unlink /etc/nginx/sites-enabled/export-bootstrap
fi
if [ -L /etc/nginx/sites-enabled/export-service ]; then
  sudo unlink /etc/nginx/sites-enabled/export-service
fi
if [ ! -e /etc/nginx/sites-enabled/exports-port-445 ]; then
  sudo ln -s /etc/nginx/sites-available/exports-port-445 /etc/nginx/sites-enabled/exports-port-445
fi
sudo nginx -t
```

If a differently named export site exists, inspect it for duplicate hostname/listener or rate-limit-zone definitions before enabling this one. If `nginx -t` fails, correct its reported issue before reloading. Nothing above restarts the first server.

After successful validation:

```bash
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

Do not change `listen 443 ssl` to 445: 445 is the public router port, not this Nginx listener. The sample intentionally omits HSTS: HSTS can upgrade explicit HTTP :81 to HTTPS :81 rather than :445. Use the HTTPS :445 URL directly for clients. See [HSTS port mapping](https://www.rfc-editor.org/rfc/rfc6797#section-8.3). An inherited parent-domain HSTS policy can also affect browser requests to HTTP :81; the direct HTTPS :445 URL remains the intended entry point.

## 7. Verify local Nginx and external routing separately

Local TLS test, bypassing router/DNS while keeping certificate verification:

```bash
curl -I --resolve exports.edugorilla.org:443:127.0.0.1 https://exports.edugorilla.org/
```

Expected: valid TLS and **404**, because the export hostname has no public homepage.

From Windows on a different internet connection, or another external device:

```powershell
curl.exe -I https://exports.edugorilla.org:445/
curl.exe -I http://exports.edugorilla.org:81/
curl.exe -I https://exports.edugorilla.org:445/__protected_exports/probe.zip
```

Expected HTTPS root: **404 with a valid certificate**. Expected HTTP :81: **301**, with `Location: https://exports.edugorilla.org:445/`. Expected direct protected path: **404**. These checks work before Node starts and do not prove the application is ready. Do not use `-k` to bypass certificate verification.

If local TLS works but external :445 times out, check router forwarding, Ubuntu firewall, and the external network's port policy. If external tests work but an inside-office test fails, investigate NAT loopback. Some client networks may not permit nonstandard HTTPS ports; test the networks your clients use. The standard-port gateway alternative remains available if that becomes a requirement.

## 8. Enable automatic certificate renewal

```bash
sudo install -d -o root -g root -m 0755 /etc/letsencrypt/renewal-hooks/deploy
sudoedit /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
```

Paste:

```sh
#!/bin/sh
/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx
```

Then:

```bash
sudo chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
sudo systemctl enable --now certbot.timer
sudo systemctl list-timers --all | grep certbot
sudo certbot renew --dry-run
```

Keep the credentials file and token valid for future renewals. Token expiry/revocation requires replacing the local credential and retesting renewal. DNS validation does not require the public HTTP :81 mapping for renewals.

## 9. Set the application origins, including the public port

On the export server:

```bash
sudoedit /etc/export-service/export.env
```

Set:

```dotenv
PUBLIC_URL=https://exports.edugorilla.org:445
HOST=127.0.0.1
PORT=3100
```

Keep the rest of the protected environment. Do not put 445 into Node's `PORT`, Redis, or PostgreSQL settings. Keep the three required Dropbox refresh-flow values; access-token-only support has not been implemented.

On Tornado, through its existing protected environment mechanism:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org:445
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org:445
EXPORT_INTERNAL_TOKEN=THE_SAME_VALUE_AS_NODE_INTERNAL_TOKEN
EXPORT_HMAC_SECRET=THE_SAME_VALUE_AS_NODE_HMAC_SECRET
```

Current source supports HTTPS origins containing an explicit port. Existing signed link generation uses `PUBLIC_URL`, so download links automatically contain :445 after configuration/restart. Do not replace the port in an already signed link manually.

If Tornado is inside the office and NAT loopback is unavailable, configure a verified private route separately: resolve this TLS hostname to the export server's LAN IP on Tornado, use internal `https://exports.edugorilla.org` on private 443, and retain public `https://exports.edugorilla.org:445` for browser links. The internal allow rule must match Tornado's actual private source in that route. Do not change public Cloudflare DNS to the LAN address.

## 10. Application activation remains separate from HTTPS

No migration is run here. Copying source and installing dependencies does not create the export schema. Inspect it read-only:

```bash
sudo -u postgres psql -p 5443 -d exports -c "SELECT to_regclass('public.export_jobs') AS jobs, to_regclass('public.export_files') AS files, to_regclass('public.export_parts') AS parts, to_regclass('public.export_chunks') AS chunks;"
```

If the database is missing, any result is blank, or existing tables have not been checked against the supplied schema, keep API/worker/cleanup unstarted. DNS and HTTPS can still be completed. Existing `/ready` checks do not validate every table definition.

Only after compatible schema, credentials, and Tornado IP restrictions have already been confirmed, install/start the supplied units using the activation section of [the deployment guide](export-domain-and-activation.md). If API/worker units are already installed and active, restart them after editing their environment:

```bash
sudo systemctl restart export-api.service export-worker.service
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
```

Reload Tornado through the existing project's deployment procedure, then run one small approved staging tenant export. Its download link must start with `https://exports.edugorilla.org:445/api/v1/download/`. Verify the intended files, certificate, HEAD/Range behavior, and expiry before enabling scheduled cleanup. Keep signed ticket URLs and credentials out of shared diagnostic output.

These files were prepared locally, not installed on your Linux server. Current Node configuration was checked to accept and retain the public HTTPS :445 origin without any network/database connection. Nginx syntax, DNS, certificate issuance, forwarding, and live downloads must be verified on the actual server using the commands above.
