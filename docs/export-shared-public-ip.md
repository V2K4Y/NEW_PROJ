# Two projects on public IP 124.123.79.84

The selected approach is now direct public **445 -> private 443**, with public **81 -> private 80**. Follow [the complete port-445 setup guide](export-port-445-setup.md) and [its exact Nginx configuration](nginx-exports-port-445.conf). The gateway approach below is an alternative if standard-port URLs become required.

Confirmed 6 October 2026: public 80/443 forward to another project's private IP; public 81 -> export server private 80 and public 445 -> export server private 443. The export hostname is `exports.edugorilla.org`. No migration is authorized or executed.

## Recommended: hostname routing on the existing public web server

Keep public 80/443 forwarding to their current destination. Configure that existing web server as the gateway for the new hostname:

```text
Internet -> 124.123.79.84:443 -> existing web server
  Existing project's hostname -> existing project
  exports.edugorilla.org       -> export server's LAN IP and Nginx
```

Both hostnames can use the same public IP and standard HTTPS port. An ordinary router port-forward rule selects a destination by port; the web server selects the project by hostname. Nginx's `server_name` selects virtual servers, with TLS SNI and HTTP Host participating in selection. See [Nginx server names](https://nginx.org/en/docs/http/server_names.html).

Keep the Cloudflare record:

| Field | Value |
|---|---|
| Type | A |
| Name | exports |
| Address | 124.123.79.84 |
| Proxy | DNS only |

This does not configure the gateway by itself. Add a dedicated hostname configuration on the existing web server; preserve its current project's configuration. We still need the existing web-server software (Nginx/Apache/IIS/etc.), administrator access, both servers' actual LAN IPs, and Tornado's outgoing IP to produce a deployable configuration.

The final configuration must account for:

- A valid certificate for `exports.edugorilla.org` on the public HTTPS gateway. Use the existing certificate management process, or DNS-01 as below on the machine terminating TLS.
- Gateway forwarding to the export server's Nginx, which serves the protected files after Node ticket validation. Do not proxy downloads straight to Node and bypass the Nginx file-serving step.
- HTTPS with certificate verification for an HTTPS backend, or a deliberately private HTTP backend listener. Proxying HTTPS requests into the existing redirect-only HTTP backend creates a redirect loop; configure the chosen backend listener explicitly.
- Tornado source-IP restrictions at the gateway. The export server sees the gateway as its TCP peer, so its existing sample Tornado allow rule cannot be used unchanged. Restrict backend ingress to the gateway, and configure any forwarded-client-IP trust only for that actual gateway address.
- Disabled download caching and ticket URI logging on both layers, bounded internal request bodies, download streaming, adequate transfer timeouts, and Range/HEAD forwarding.
- Matching application origins without a custom port:

```dotenv
# Export server
PUBLIC_URL=https://exports.edugorilla.org

# Tornado server
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org
```

After the gateway path works and is verified, the direct public 81/445 mappings need not be part of the client download path. Do not remove or change existing mappings while their users are unknown.

## Alternative: retain direct public 445 forwarding

With the existing mappings, clients must use:

```text
https://exports.edugorilla.org:445
```

A DNS A/CNAME record does not carry a web-server port. The URL without `:445` uses public port 443 and reaches the other project's server.

Keep Cloudflare **DNS only** for this route. Ordinary Cloudflare HTTP proxying does not support 81 or 445. See [Cloudflare supported proxy ports](https://developers.cloudflare.com/fundamentals/reference/network-ports/).

Set the origins consistently:

```dotenv
# Export server
PUBLIC_URL=https://exports.edugorilla.org:445

# Tornado server
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org:445
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org:445
```

The current Node and Tornado origin validation permits HTTPS origins containing explicit ports. Export-server Nginx still listens on private port 443, because the router translates public 445 to private 443. Do not change its listener to 445 for this mapping.

In the deployed export Nginx HTTP server, change the HTTPS redirect to include the public port:

```nginx
location / {
    return 301 https://exports.edugorilla.org:445$request_uri;
}
```

Use HTTPS directly for client links; public HTTP 81 is not part of the intended download URL. Enable the existing download protections and real Tornado source-IP allow rule. Obtain the certificate using DNS-01 below instead of the earlier standalone export-server HTTP webroot command.

## Certificate issuance through Cloudflare DNS

Let's Encrypt HTTP-01 uses public port 80 and cannot validate on public 81. The existing gateway could route the hostname's challenge path appropriately, but DNS-01 avoids changing its HTTP routing. Certificates are issued for the hostname, not a TCP port: one for `exports.edugorilla.org` is valid on 443 or 445. See [Let's Encrypt challenges](https://letsencrypt.org/docs/challenge-types/).

For apt-installed Certbot on Ubuntu:

```bash
sudo apt update
sudo apt install -y certbot python3-certbot-dns-cloudflare
sudo install -d -o root -g root -m 0700 /root/.secrets/certbot
sudoedit /root/.secrets/certbot/cloudflare.ini
```

Create a Cloudflare API token through your profile's API Tokens page using DNS edit permission restricted to the **edugorilla.org** zone. Paste the token locally into that file:

```ini
dns_cloudflare_api_token = YOUR_PRIVATE_CLOUDFLARE_API_TOKEN
```

Then:

```bash
sudo chmod 0600 /root/.secrets/certbot/cloudflare.ini
sudo certbot certonly --dns-cloudflare \
  --dns-cloudflare-credentials /root/.secrets/certbot/cloudflare.ini \
  --dns-cloudflare-propagation-seconds 60 \
  -d exports.edugorilla.org
```

Use the actual certificate paths Certbot reports in Nginx. Configure the successful-renewal Nginx reload hook and renewal timer as in [the original guide](export-domain-and-activation.md), then run `sudo certbot renew --dry-run`. For the gateway approach, the certificate must be available on the TLS-terminating gateway; issuing it only on the export server is insufficient. If the backend also uses HTTPS, provision and verify its certificate separately.

The DNS plugin needs a zone-restricted DNS-edit API token and stores its credentials path for renewal. Do not paste the token into chat. See [Certbot Cloudflare DNS plugin instructions](https://certbot-dns-cloudflare.readthedocs.io/en/stable/).

## Activation checkpoint

Keep API, worker, and cleanup unstarted until the compatible export database schema, environment credentials, source-IP restrictions, and network path are verified. Preparing DNS, certificates, and gateway configuration does not require any migration. The database prohibition remains in effect.
