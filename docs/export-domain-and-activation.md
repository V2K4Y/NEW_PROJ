# Connect the in-house export server to a domain

**Selected deployment:** use [the complete public-445 guide](export-port-445-setup.md) for the current router mappings and Cloudflare/Nginx configuration. Its DNS-01 certificate instructions supersede the direct-public-80 bootstrap below.

**Topology update:** public TCP 80/443 already forward to another project; the export server has public TCP 81 -> private 80 and public TCP 445 -> private 443. Follow [the shared-public-IP continuation](export-shared-public-ip.md) before applying this guide's direct-port forwarding or HTTP certificate bootstrap. Public 81 does not satisfy HTTP-01 validation. The recommended path is hostname routing through the existing public 443 server; direct port 445 is an alternative with explicit-port URLs.

Prepared 6 October 2026. This continues the existing `/opt/export-service` deployment on your Ubuntu server. PostgreSQL's export cluster is on port **5443**, Redis stays local, and export storage is `/data/exports`. **Do not execute a migration.** DNS and HTTPS can be configured independently of the export database schema.

The hostname is **`exports.edugorilla.org`**, with DNS hosted on Cloudflare. This guide uses a directly reachable IPv4 address and router port forwarding. If your internet connection uses CGNAT or blocks inbound traffic, resolve that first with the ISP or a separately configured public gateway. A certificate alone does not make an unreachable server reachable.

The supplied office public IPv4 is **124.123.79.84**. Its static-IP status, inbound reachability, router forwarding, the Ubuntu server's LAN address, and Tornado's outgoing address are still unverified.

## 1. Establish the network path

The download path will be:

```text
Client browser -> exports.edugorilla.org -> office public IP
               -> router TCP 443 -> Ubuntu Nginx TCP 443
               -> Node ticket verification on 127.0.0.1:3100
               -> protected ZIP file under /data/exports
```

Tornado also needs to reach this hostname to submit signed export requests. Its source address must be allowed in Nginx. Browser IPs are not the Tornado server's outgoing IP.

On Ubuntu, inspect addresses and routing:

```bash
ip -br -4 address
ip -4 route
curl -4 --fail --silent --show-error https://api.ipify.org
printf '\n'
```

The `curl` result is the outgoing internet IPv4 address. Compare it with the router's WAN address. If they differ, investigate double NAT or CGNAT with your network administrator/ISP. Reserve a stable LAN address for this Ubuntu machine using your router's DHCP reservation, or your existing network configuration. Do not rewrite Netplan blindly during an SSH session.

Prefer a static public IP for this setup. A changing public IP needs automated DNS updates and can interrupt exports until DNS catches up.

At your router, add these inbound TCP mappings, substituting the server's actual LAN IP:

| Public port | Destination | Destination port |
|---|---|---|
| 80 | Ubuntu server LAN IPv4 | 80 |
| 443 | Ubuntu server LAN IPv4 | 443 |

Do not forward 3100, 5443, or 6379. If the router already forwards 80/443 to another server, configure that existing gateway to route this hostname to the export server; do not replace the mappings without checking existing services.

## 2. Add DNS

In the Cloudflare dashboard, select **edugorilla.org -> DNS -> Records -> Add record**. First check for an existing `exports` A/AAAA/CNAME record; inspect it before replacing it. For the new direct IPv4 setup, add:

| Type | Name | Value | Initial TTL |
|---|---|---|---|
| A | `exports` | `124.123.79.84` | 300 seconds, if available |

Set **Proxy status: DNS only (gray cloud)**, then save. Cloudflare supplies DNS while browsers connect directly to your Nginx server. Cloudflare's proxy SSL/TLS mode does not apply to this DNS-only hostname; use the publicly trusted Let's Encrypt certificate on Nginx. Do not use a Cloudflare Origin CA certificate for direct browser access. Instructions: [create a Cloudflare record](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/), [DNS-only proxy status](https://developers.cloudflare.com/dns/proxy-status/).

Most DNS interfaces expect `exports` as the record name under `edugorilla.org`; some expect the complete hostname. Do not put `https://`, a port, `/data/exports`, or the private LAN IP in the public A record. Leave the main website's records intact. Do not add an AAAA record unless IPv6 routing, firewall rules, and Nginx listening are also configured.

If your DNS provider offers an HTTP proxy/CDN, use plain DNS for initial direct-connect verification. A proxy requires a separate review of large-file limits, download caching, ticket URL logging, and which source IP Nginx sees.

Install the remaining tools if needed:

```bash
sudo apt update
sudo apt install -y nginx certbot dnsutils
```

Check public DNS:

```bash
dig +short A exports.edugorilla.org @1.1.1.1
dig +short AAAA exports.edugorilla.org @1.1.1.1
```

The A answer must be `124.123.79.84`. An unexpected AAAA answer should be corrected before proceeding. DNS caches can retain old answers until their TTL expires.

Inspect the current host firewall:

```bash
sudo ufw status verbose
```

If UFW is active and web ports are not permitted, add only these rules:

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

These commands do not activate an inactive firewall. Keep your existing SSH access rules. Router/ISP rules must also permit the connections.

## 3. Bootstrap HTTP before requesting a certificate

First inspect current Nginx sites and ports to avoid conflicting hostnames/listeners:

```bash
sudo ss -lntp
sudo ls -l /etc/nginx/sites-enabled
```

The following assumes the `export-bootstrap` and `export-service` sites do not already exist. If they exist, inspect and update them rather than creating another site for the same hostname.

```bash
sudo install -d -o root -g root -m 0755 /var/www/acme/.well-known/acme-challenge
sudoedit /etc/nginx/sites-available/export-bootstrap
```

Paste this, replacing the hostname:

```nginx
server {
    listen 80;
    server_name exports.edugorilla.org;

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
        default_type text/plain;
        return 200 "Export server HTTP endpoint ready.\n";
    }
}
```

Enable and validate:

```bash
sudo ln -s /etc/nginx/sites-available/export-bootstrap /etc/nginx/sites-enabled/export-bootstrap
sudo nginx -t
```

Only after `nginx -t` succeeds:

```bash
sudo systemctl enable --now nginx
sudo systemctl reload nginx
printf 'export-domain-check\n' | sudo tee /var/www/acme/.well-known/acme-challenge/export-check >/dev/null
sudo chmod 0644 /var/www/acme/.well-known/acme-challenge/export-check
```

From a device outside the office network, such as a phone using mobile data, open:

```text
http://exports.edugorilla.org/.well-known/acme-challenge/export-check
```

It must display `export-domain-check`. A timeout usually means the routing/firewall path is incomplete. A different website indicates incorrect DNS or forwarding. Testing only from inside the office can be misleading because some routers do not support NAT loopback.

## 4. Issue the HTTPS certificate

After the external HTTP check succeeds:

```bash
sudo certbot certonly --webroot -w /var/www/acme -d exports.edugorilla.org
```

Provide your certificate-management email and accept the required terms. A successful command reports the certificate and key paths; use those actual paths in Nginx. For the first certificate they normally are:

```text
/etc/letsencrypt/live/exports.edugorilla.org/fullchain.pem
/etc/letsencrypt/live/exports.edugorilla.org/privkey.pem
```

The webroot HTTP-01 challenge needs public port 80. DNS-01 is an alternative for certificate issuance when port 80 cannot be opened, but clients still need a reachable HTTPS download endpoint. See [Let's Encrypt challenge types](https://letsencrypt.org/docs/challenge-types/) and [Certbot documentation](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot).

## 5. Install the protected HTTPS site

```bash
sudo cp /opt/export-service/nginx/export-service.conf /etc/nginx/sites-available/export-service
sudoedit /etc/nginx/sites-available/export-service
```

Make these replacements in that file:

1. The supplied source template contains `exports.example.com`. Replace every occurrence with `exports.edugorilla.org`, including certificate paths. If Certbot reported a different certificate directory, use it.
2. Replace `allow 10.66.0.2/32;` in `/internal/` with the actual fixed public outgoing IP of your Tornado server, for example `allow YOUR_TORNADO_EGRESS_IP/32;`. With an existing VPN, use its actual Tornado peer IP instead.
3. If you do not yet know Tornado's source IP, remove the sample `allow` line and retain `deny all;`. Configure the real allow rule before activation. Do not use `allow all;`.

Keep the loopback upstream `127.0.0.1:3100`, the protected `internal` location, and the `/data/exports/` alias as supplied. Do not expose that directory as a public static location. Nginx's [internal location documentation](https://nginx.org/en/docs/http/ngx_http_core_module.html#internal) explains the protected redirect behavior.

Enable the final site while removing only the bootstrap symlink created above:

```bash
sudo unlink /etc/nginx/sites-enabled/export-bootstrap
sudo ln -s /etc/nginx/sites-available/export-service /etc/nginx/sites-enabled/export-service
sudo nginx -t
```

Only if validation succeeds:

```bash
sudo systemctl reload nginx
curl -I https://exports.edugorilla.org/
curl -I https://exports.edugorilla.org/__protected_exports/probe.zip
```

Both return **404 by design**, with valid HTTPS. There is no public homepage at this hostname, and direct protected-file URLs are blocked. The actual download route uses a signed ticket. Test HTTPS from outside the office too. Do not use `curl -k` to bypass certificate validation.

If only the inside-office request fails, configure the router's NAT loopback or internal DNS to resolve the same hostname to the server's LAN IP for local users. The public DNS answer stays the public IP.

## 6. Enable certificate renewal checks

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

This uses Ubuntu's apt-installed Certbot. Do not also install a second Certbot through snap. Keep the challenge path and port 80 reachable for future webroot renewals.

## 7. Set matching application origins and credentials

On the export server:

```bash
sudoedit /etc/export-service/export.env
```

Set:

```dotenv
PUBLIC_URL=https://exports.edugorilla.org
```

Keep the verified `/data` UUID, PostgreSQL port 5443, Redis authentication, and the three distinct internal/HMAC/ticket secrets. The current source requires Dropbox app key, app secret, and refresh token; access-token-only configuration is not implemented.

On the Tornado server, use its existing protected environment mechanism:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org
EXPORT_INTERNAL_TOKEN=THE_SAME_VALUE_AS_NODE_INTERNAL_TOKEN
EXPORT_HMAC_SECRET=THE_SAME_VALUE_AS_NODE_HMAC_SECRET
```

The ticket secret stays on the export server. If Tornado uses a VPN/private route, resolve the internal hostname privately on Tornado while keeping the public URL browser-reachable. Verify the source IP Nginx sees matches the `/internal/` allow rule.

## 8. Database checkpoint: no migration

The source copy, `npm ci`, and `npm test` do not create export tables. Inspect their existence without changing anything:

```bash
sudo -u postgres psql -p 5443 -d exports -c "SELECT to_regclass('public.export_jobs') AS jobs, to_regclass('public.export_files') AS files, to_regclass('public.export_parts') AS parts, to_regclass('public.export_chunks') AS chunks;"
```

If the database itself does not exist, or any result is blank, the export schema is incomplete. **Keep API, worker, and cleanup unstarted.** DNS and HTTPS can remain operational, but exports cannot function. Resolve the schema step separately; this guide does not authorize or execute any migration. Table names alone are not proof of a compatible schema: any pre-existing tables must match the supplied schema before activation.

## 9. Activate only after compatible schema and credentials are confirmed

Do not run this section while the schema checkpoint is incomplete. Install the API and worker units:

```bash
sudo cp /opt/export-service/systemd/export-api.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-worker.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/export-api.service /etc/systemd/system/export-worker.service
sudo systemctl enable --now export-api.service export-worker.service
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
sudo systemctl status export-api export-worker --no-pager
sudo journalctl -u export-api -u export-worker --since '10 minutes ago' --no-pager
```

`/ready` checks database/Redis/mount availability and the worker heartbeat; it does not validate every export table definition. The schema checkpoint is still required. Keep 3100 bound to loopback. Public `/health` and `/ready` are intentionally closed by Nginx.

Deploy the scoped Tornado/dashboard changes through your normal deployment process. Run one approved staging tenant's small export from WL Admin, check progress, and use its per-part download button. Verify the resulting ZIP contains the intended tenant's files and the download supports resume/Range. Do not share signed ticket URLs or tokens in diagnostic output.

After validating the mounted UUID, retention, and one real export, enable scheduled expiry cleanup:

```bash
sudo cp /opt/export-service/systemd/export-cleanup.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-cleanup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/export-cleanup.service /etc/systemd/system/export-cleanup.timer
sudo systemctl enable --now export-cleanup.timer
```

Cleanup deletes expired export artifacts according to the configured retention. Do not manually launch cleanup as a connectivity test.
