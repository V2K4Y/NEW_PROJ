# WL Admin exports: implementation and complete Linux deployment

**Replacement server, 9 October 2026:** the current authoritative deployment instructions are [FRESH_SERVER_SETUP.md](../export-service/FRESH_SERVER_SETUP.md), for a fresh Ubuntu server with its own public IP and normal HTTPS port 443. The old server continuation and version-specific examples below are historical context; do not reuse their IP, filesystem UUID or port-forwarding topology.

Prepared 5 October 2026. This guide describes the implemented source in `export-service/`, the Tornado integration, and the remaining server acceptance steps. It supersedes the older demo/planning documents for this implementation. The companion [full source bundle](wl-admin-export-full-source.md) contains the complete first-party code and exact dashboard integration sections.

For your already configured `export-01` server with `exportadmin`, the existing `exportsrv` account, and working Windows SSH keys, start with [the tailored continuation](export-01-next-steps.md). It skips completed OS/account steps, preserves the existing LVM layout, and keeps application migration execution deferred. Your server output confirms Ubuntu 26.04 with PostgreSQL `18/export`, listening on `127.0.0.1:5443`, and data directory `/data/export-postgres`; reuse that cluster. PostgreSQL 16 commands below apply to the generic Ubuntu 24.04 fresh-install example only.

## 1. What runs where

```text
Admin browser on the institution's existing website
  -> authenticated /wl_admin/content_export on Tornado
  -> fixed-IP restricted HTTPS /internal/exports/* on export Nginx
  -> Fastify on 127.0.0.1:3100
  -> independent export PostgreSQL cluster + Redis/BullMQ
  -> one worker -> official Dropbox OAuth SDK -> bounded Undici streams
  -> /data/exports/<trusted-client>/<export-uuid>/files and parts

Download button -> Tornado checks session, role, tenant
  -> Fastify checks client/export/part/state/expiry and mounted UUID
  -> signed ticket valid for 120 seconds
  -> browser navigates to https://exports.example.com/api/v1/download/<ticket>
  -> Fastify validates ticket again -> X-Accel-Redirect
  -> Nginx reads the protected ZIP, including HEAD and Range/206
```

Tornado's existing database is unchanged. The Node server has no connection string, credentials, network access requirement, or schema permissions for that database. Only Tornado queries Shaman data. Browser arguments contain dataset/export/part selectors; browser tenant IDs, Dropbox paths, and credentials are never authority.

There is one active export per client, across datasets, tabs, Tornado processes, and API processes. Every ZIP is independently extractable and capped at 50 GiB including ZIP overhead. A source larger than a ZIP part is split into numbered byte segments. No large source or ZIP is buffered in memory.

## 2. Existing integration locations and decisions

| Location | Current implementation |
|---|---|
| `app.py`, `/wl_admin/content_export` | Existing route retained, already maps to `WLAdminContentExport`. No additional browser export route. |
| `handlers/wl_admin.py`, `WLAdminContentExport` | Demo dictionaries/timers removed. Decorators retained; role, origin, feature, trusted context and signed service calls added. |
| `handlers/services/content_export.py` | New business rules, tenant-filtered queries, MiB conversion, Dropbox base-path joining, signed bounded client, background transfer. |
| `handlers/base.py`, `BaseHandler.prepare` | Existing host/session context retained. `eg_hosttable_prefix`, `current_user`, `current_user_name`, and `access_level` are the only identity sources. |
| `handlers/base.py`, `USER_LEVEL_5` / `USER_ROLES` | Existing worktree already permits the route for levels 0–5. Explicit export allow-list is also `{0,1,2,3,4,5}`. Levels 6–12 are denied. Confirm this privilege policy before launch. |
| `handlers/api.py`, `GenericHandler.get_admin_features` | Existing endpoint and feature semantics retained. Features are enabled by row presence, not by interpreting arbitrary `meta_value` strings. Test Series also requires the cached `total_tests` sum to be positive. |
| `template/wl_admin/homepage.html`, `wl_admin_export_panel` | One dataset selector, one Create export button, progress and history. |
| `static/js/wl_admin/homepage.js`, export functions | Fresh feature response, intersected with server-authorized datasets; 10-second polling with one status request in flight, pause while hidden, visibility refresh, terminal stop; one download button per ZIP. |
| `static/js/wl_admin/common.js` | Existing feature/sidebar conventions inspected and retained. Export panel fetches the same feature endpoint freshly to avoid relying on stale cookies. |

The feature endpoint is `/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features`.

| Dataset | Required permission/features | Exported content |
|---|---|---|
| Users | Approved export role | ID, name, email, phone, role, creation date, phone country code. No passwords, sessions, or auth secrets. |
| Video Courses | `ft_allow_video_course` | Tenant-owned courses, mapped tenant-owned videos, classifications, Dropbox IDs and paths. |
| Live Classes | `ft_allow_live_classes` AND `ft_allow_live_class_recording` | Recorded schedules only, with both a nonempty recording path and file ID. |
| E-Library | `ft_allow_e_library` | Tenant-owned ebook courses, mapped tenant-owned ebooks, classifications. |
| Test Series | `ft_allow_test_series` from existing admin feature response | Catalog and full structured question, answer, section, passage, solution and feature data. |

Upload code currently divides Dropbox sizes by `1024*1024` for all three media datasets. Tornado uses Decimal arithmetic to reconstruct an integer byte count. The worker obtains authoritative Dropbox metadata before disk planning and replaces reconstructed sizes with exact Dropbox bytes. It pins a Dropbox revision; an edited/deleted source is reported instead of silently mixing versions.

`getDropboxAppsBasePaths` supplies the live application's base path. Stored relative paths are prefixed once; already-prefixed paths are retained. Traversal is rejected. The app/account used by the new OAuth client must see the same live namespace and immutable file IDs as the existing Shaman Dropbox integration.

## 3. APIs, payloads and lifecycle

### Browser actions (same-origin only)

```text
GET  /wl_admin/content_export?action=get_status
POST /wl_admin/content_export   action=create_export&dataset_key=video_courses
POST /wl_admin/content_export   action=get_download_url&export_id=<uuid>&part_id=<uuid>
```

jQuery provides `X-Requested-With: XMLHttpRequest`; POST also checks Origin when present. Ensure the existing Tornado proxy forwards the real HTTPS protocol. `app.py` enables `xheaders`; its listener is loopback. Browser responses retain `write_api_response`: `{status, result: {data}, msg}`.

### Private service endpoints

| Method / path | Function |
|---|---|
| POST `/internal/exports/create` | Reserve a tenant job using a unique request UUID; accepts the flat manifest envelope and optional bounded initial `files`. |
| POST `/internal/exports/status` | Return only safe status/history for the signed trusted tenant. |
| POST `/internal/exports/:id/chunks` | Idempotently append a flat file batch or bounded base64 artifact bytes. |
| POST `/internal/exports/:id/finalize` | Verify exact chunk count, commit queued state, hand off to BullMQ. |
| POST `/internal/exports/:id/abort` | Mark an unfinished manifest transfer failed. |
| POST `/internal/exports/:id/download-ticket` | Authorize one ready, unexpired ZIP part for the signed client. |
| GET/HEAD `/api/v1/download/:ticket` | Validate signed ticket, recheck database ownership/expiry/mount/file, return protected acceleration header. |
| GET `/health` | Local process liveness only. |
| GET `/ready` | Local PostgreSQL, Redis, UUID mount and worker heartbeat readiness. |

Nginx exposes only the ticket download publicly. It restricts `/internal/` to Tornado's configured fixed IP/CIDR and rejects other public paths. Node binds only loopback.

```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Institution Admin",
  "requester_access_level": 5,
  "requested_at": "2026-10-05T12:00:00Z",
  "dataset_key": "video_courses",
  "dataset_label": "Video Courses",
  "files": []
}
```

Creation first reserves a durable `manifest_building` job and returns immediately to the browser. Tornado sends tenant-filtered metadata in background batches of 50 files, preserving the requested flat `files` shape. Structured Users/Test Series data is serialized in PostgreSQL into NDJSON, split into at most 32,768-character pieces before reaching Python, encoded into at most 128 KiB byte chunks, and signed independently. Large test records therefore do not require a large Python JSON object or HTTP request.

Chunks carry the same trusted identity, `sequence` starting at zero, and either `files` or `artifact_b64`. A PostgreSQL transfer receipt stores a SHA-256 of each exact raw chunk. Same sequence/same bytes is accepted; conflicting bytes or missing sequence is rejected. Finalization includes `chunk_count`.

The state flow is `manifest_building -> queued -> downloading -> packaging -> completed` or `completed_with_warnings`. Errors become `failed`; retention cleanup sets `expired`. Partial transfers have a sliding 30-minute expiry. Completed exports remain downloadable for 72 hours. A Tornado crash during transfer does not enqueue incomplete content: the unfinished job expires and the admin can create a fresh export. Node/Redis/worker restarts after finalization resume from the independent PostgreSQL state.

Internal headers on every POST:

```text
Authorization: Bearer <separate-internal-token>
X-Request-Id: <stable-operation-request-uuid>
X-Internal-Export-Timestamp: <UTC ISO timestamp>
X-Internal-Export-Nonce: <fresh-uuid-for-every-attempt>
X-Internal-Export-Signature: <HMAC-SHA256 hex>
```

The HMAC input is `timestamp + "." + nonce + "." + raw_body_bytes`. Separate bearer/HMAC secrets are compared in constant time. Current and previous keys support rotation. Timestamps must be within five minutes. Redis `SET export-nonce:<uuid> 1 EX 300 NX` prevents replay. Retries reuse request UUID, sequence and exact body, and sign with a new timestamp/nonce. Tornado retries uncertain timeout/network/5xx once, with bounded certificate-validated aiohttp requests and no redirects.

Ticket payload fields are version, client, export, part, expiry and random ticket ID. They are signed with a third independent secret. The URL contains no filename or filesystem path. Tickets remain reusable during their short TTL so HEAD, initial GET and Range retries work. A download already opened by Nginx may continue past ticket expiry; a new/resumed HTTP request needs a fresh ticket after expiry.

## 4. Install Linux on a genuinely fresh machine

Use Ubuntu Server 24.04 LTS amd64 for the command examples below. Use the official ISO and checksum from [Ubuntu releases](https://releases.ubuntu.com/24.04/). The [Ubuntu installation guide](https://ubuntu.com/server/docs/tutorial/basic-installation/) documents installer screens.

1. Record the server hardware, disk identifiers, intended static address, gateway, DNS, export domain, admin workstation IP, Tornado fixed egress/VPN address, and console/rescue access.
2. Boot the verified installer ISO from USB or the management console. Select language, keyboard and network. Use the assigned static IP or a DHCP reservation.
3. In custom storage, allocate the OS/root volume around 100 GB and the export data volume around 3.4 TB. Choose ext4. Set mount points `/` and `/data`. Formatting is appropriate only for the disks you have explicitly identified as new/blank in the installer.
4. Create a named administrator account, install OpenSSH, and import an SSH public key. `exportsrv` will be created later as a separate non-login service account.
5. Finish installation and reboot. Test a second SSH session while retaining the console/first session. Set the hostname and ensure time synchronization works.

**Existing server branch:** the server in the request already has `/dev/mapper/ubuntu--vg-ubuntu--lv` as `/` (100 GB) and `/dev/mapper/ubuntu--vg-data--lv` as `/data` (3.4 TB), UUID `3502f91a-34d7-41b3-b177-c013fadad13e`. Skip storage creation and formatting entirely. No LVM, `mkfs`, partition, destructive cleanup, firewall, or SSH-lockout commands have been executed by this implementation.

Run these read-only checks first:

```bash
lsblk -o NAME,SIZE,FSTYPE,UUID,MOUNTPOINTS
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
df -h / /data
timedatectl status
```

On the described existing server, `/etc/fstab` should mount the configured UUID at `/data`:

```fstab
UUID=3502f91a-34d7-41b3-b177-c013fadad13e /data ext4 defaults 0 2
```

On a new disk, UUIDs will differ. Use the actual UUID from `lsblk`/`findmnt` in both fstab and `EXPORT_MOUNT_UUID`; do not copy the existing UUID onto a different machine. The application deliberately refuses a wrong UUID, a root-disk fallback, a non-ext4 mount, or a symlinked export root.

## 5. OS packages, accounts and directories

The following are operator commands on the Linux export server, not commands to run in the Windows Shaman checkout:

```bash
sudo apt update
sudo apt upgrade
sudo apt install -y ca-certificates curl xz-utils openssl python3 git rsync \
  nginx certbot postgresql-16 postgresql-client-16 redis-server acl util-linux
sudo hostnamectl set-hostname shaman-exports
sudo timedatectl set-ntp true
sudo groupadd --system export-download
sudo groupadd --system export-config
sudo useradd --system --home /nonexistent --shell /usr/sbin/nologin \
  --gid export-download --groups export-config exportsrv
sudo usermod -aG export-download www-data
```

Before making directories, verify `/data` is the intended mounted volume. Then:

```bash
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
sudo install -d -o exportsrv -g export-download -m 2750 /data/exports
sudo install -d -o exportsrv -g export-download -m 2750 /var/log/export-service
sudo install -d -o root -g export-config -m 0750 /etc/export-service
sudo install -d -o root -g root -m 0755 /opt/export-service
```

Directories inherit `export-download`; workers write files with mode `0640` and directories `2750`. `www-data` can read ZIPs and traverse directories, but cannot create/modify/remove exports. Restart Nginx after changing group membership. Avoid any ACL that grants `www-data` write permission. No route lists directories or serves source files directly.

## 6. Install a verified Node 24 LTS runtime

The project requires Node major 24, uses a committed npm lockfile, and does not use a process manager in addition to systemd. The runtime used for local verification was Node 24.19.0. Select an available patched Node 24 LTS build from the [official release index](https://nodejs.org/download/release/latest-v24.x/).

```bash
mkdir -p "$HOME/export-bootstrap"
cd "$HOME/export-bootstrap"
curl --fail --show-error --location https://nodejs.org/dist/index.json -o node-index.json
NODE_VERSION=$(python3 -c 'import json; print(next(x["version"] for x in json.load(open("node-index.json")) if x["version"].startswith("v24.") and x["lts"]))')
case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64) NODE_ARCH=arm64 ;;
  *) echo 'Unsupported architecture'; exit 1 ;;
esac
NODE_ARCHIVE="node-${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz"
curl --fail --show-error --location "https://nodejs.org/dist/${NODE_VERSION}/${NODE_ARCHIVE}" -o "$NODE_ARCHIVE"
curl --fail --show-error --location "https://nodejs.org/dist/${NODE_VERSION}/SHASUMS256.txt" -o SHASUMS256.txt
awk -v name="$NODE_ARCHIVE" '$2 == name {print}' SHASUMS256.txt > selected.sha256
test -s selected.sha256
sha256sum --check selected.sha256
sudo install -d -o root -g root -m 0755 /opt/node-versions
sudo tar -xJf "$NODE_ARCHIVE" -C /opt/node-versions
sudo ln -sfn "/opt/node-versions/node-${NODE_VERSION}-linux-${NODE_ARCH}" /opt/node
/opt/node/bin/node --version
/opt/node/bin/npm --version
```

Keep downloaded checksums/version in your change record. Future Node security updates replace the verified runtime symlink and restart the services during a maintenance window.

## 7. Independent PostgreSQL on the data volume

Structured record chunks are stored as bounded `bytea` artifacts in the export database. Put this **new export cluster** on `/data`, not the 100 GB OS volume. Otherwise a large structured export could fill root. It does not use or replicate Tornado's database.

The fresh Ubuntu package may create `16/main` on port 5432. Leave any existing cluster untouched. Create a separately named `16/export` cluster on port 5443:

```bash
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
sudo pg_createcluster 16 export --port 5443 --datadir /data/export-postgres
sudo install -d /etc/systemd/system/postgresql@16-export.service.d
sudoedit /etc/systemd/system/postgresql@16-export.service.d/export-mount.conf
```

Use this drop-in:

```ini
[Unit]
RequiresMountsFor=/data/export-postgres
```

In `/etc/postgresql/16/export/postgresql.conf`, set:

```conf
listen_addresses = '127.0.0.1'
port = 5443
password_encryption = 'scram-sha-256'
```

Require SCRAM for TCP localhost in `/etc/postgresql/16/export/pg_hba.conf`. Preserve the local postgres peer-auth entry:

```conf
local   all      postgres                              peer
host    exports  exportsrv  127.0.0.1/32                scram-sha-256
```

Start this cluster, then create its role/database interactively:

```bash
sudo systemctl daemon-reload
sudo systemctl start postgresql@16-export
sudo -u postgres psql -p 5443
```

```sql
CREATE ROLE exportsrv LOGIN;
\password exportsrv
CREATE DATABASE exports OWNER exportsrv;
REVOKE ALL ON DATABASE exports FROM PUBLIC;
\connect exports
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO exportsrv;
\q
```

Choose a long password containing URL-safe characters or percent-encode it in `DATABASE_URL`. `\password` avoids putting the password in command history. Configure normal PostgreSQL backup, autovacuum, WAL limits and disk monitoring for this cluster. Artifact values are cleared at export expiry; PostgreSQL may retain allocated heap/TOAST space for reuse. Monitor `/data/export-postgres` separately from `/data/exports` and retain the 200 GiB disk reserve. Do not run production `VACUUM FULL`, database deletion or recursive filesystem cleanup automatically.

## 8. Private Redis with durable queue state

Edit `/etc/redis/redis.conf`:

```conf
bind 127.0.0.1 ::1
protected-mode yes
appendonly yes
appendfsync everysec
maxmemory 2gb
maxmemory-policy noeviction
```

Add a long `requirepass` using your secret manager/editor, and put the same password into the service `REDIS_URL`, for example `redis://:<password>@127.0.0.1:6379/2`. Do not put it in shell arguments or use `redis-cli -a` in logged sessions.

```bash
sudo systemctl restart redis-server
sudo systemctl enable redis-server
sudo ss -lntp
```

Redis should listen only on loopback. BullMQ owns the queue. PostgreSQL queued/downloading/packaging rows are also a durable outbox, reconciled every 30 seconds, so loss of Redis queue state does not erase finalized exports. Use `noeviction`; an evicted nonce could otherwise weaken replay protection. Readiness checks require an active worker heartbeat.

## 9. Dropbox OAuth setup

Use a Dropbox app/account authorized for the existing live content namespace. Full Dropbox access is required if an app-folder namespace cannot see the current live file IDs. Enable the minimum applicable `files.metadata.read` and `files.content.read` scopes. Obtain a refresh token using OAuth offline access, following the [official offline OAuth flow](https://dropbox.tech/developers/using-oauth-2-0-with-offline-access) and [scope documentation](https://dropbox.tech/developers/customizing-scopes-in-oauth-flow).

1. Open the Dropbox developer console as the account responsible for the existing live content.
2. Create/select the service app, select the access type matching the current namespace, enable read scopes, and register the exact HTTPS OAuth redirect URI used by your operator tool.
3. Generate an authorization URL with your app key, `response_type=code`, `token_access_type=offline`, the selected scopes, redirect URI and a cryptographically random state.
4. Verify returned state. Exchange the short-lived authorization code at `/oauth2/token` with `grant_type=authorization_code`, app key/secret and matching redirect URI. Use a private operator tool/secret manager; do not paste token responses into chat, browser source, logs, shell history or this repository.
5. Store app key, app secret and refresh token only in `/etc/export-service/export.env` or your service secret manager. The official SDK automatically refreshes access tokens server-side.
6. On staging, verify one known live Dropbox ID and its path namespace. The Node server cannot obtain these credentials from Tornado's database.

The worker resolves metadata through the official SDK and then uses the returned HTTPS Dropbox temporary link for Undici streaming. It never uses SDK binary downloads that buffer a large file. SDK requests have a 30-second bound. Download response headers have a 30-second bound, stream inactivity a 60-second bound, and each file attempt a six-hour bound. Downloads begin with at most three simultaneous streams; SDK calls are also paced, 429 waits honor Retry-After, and retries use exponential backoff plus jitter.

## 10. Place the source, install dependencies and create secrets

Transfer only `export-service/` and its lockfile to `/opt/export-service`. Exclude local `.env`, `node_modules`, npm cache and any Shaman credentials. Example from your deployment checkout on a trusted Linux workstation:

```bash
rsync -av --exclude=node_modules --exclude=.env --exclude=.npm-cache \
  export-service/ deploy@EXPORT_HOST:/tmp/export-service-release/
```

On the export server:

```bash
sudo rsync -av /tmp/export-service-release/ /opt/export-service/
sudo chown -R root:root /opt/export-service
cd /opt/export-service
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm ci --omit=dev --ignore-scripts
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm audit --omit=dev --audit-level=high
sudo cp .env.example /etc/export-service/export.env
sudo chown root:export-config /etc/export-service/export.env
sudo chmod 0640 /etc/export-service/export.env
```

Generate three separate random secrets directly into the protected file without printing them:

```bash
sudo python3 - <<'PY'
from pathlib import Path
import secrets
p = Path('/etc/export-service/export.env')
lines = p.read_text().splitlines()
keys = {'INTERNAL_TOKEN', 'HMAC_SECRET', 'TICKET_SECRET'}
lines = [line.split('=', 1)[0] + '=' + secrets.token_hex(32)
         if line.split('=', 1)[0] in keys else line for line in lines]
p.write_text('\n'.join(lines) + '\n')
p.chmod(0o640)
PY
sudoedit /etc/export-service/export.env
```

Replace the database/Redis passwords, domain and Dropbox values. Verify the mount UUID. Transfer the bearer and HMAC secrets to Tornado through the secret manager; the ticket secret stays on the export server. `www-data` is in `export-download`, while the separate `export-config` group protects the environment file. Verify these permissions:

```bash
sudo -u www-data test ! -r /etc/export-service/export.env
sudo -u www-data test ! -w /data/exports
sudo -u exportsrv test -r /etc/export-service/export.env
```

Only `exportsrv` and root can now read service credentials; `www-data` retains read-only export access. Source files remain root-owned.

**Migration deferred at your request. No migration has been executed.** The following is an operator reference for a separately authorized future deployment against the **new** database; do not run it during this review. It loads the environment in a subshell and prints no secret values:

```bash
sudo -u exportsrv bash -c 'set -a; . /etc/export-service/export.env; set +a; cd /opt/export-service; /opt/node/bin/node scripts/migrate.js'
```

Migration `001_initial.sql` creates `export_jobs`, `export_files`, `export_parts`, plus `export_chunks` for idempotent transfer receipts. It includes tenant-bound foreign keys, unique request UUID, partial unique active-client index, states, counters, attempt/error fields, retention and indexes. It is intentionally a one-time migration for a new database. It is never run implicitly from an HTTP request or API startup.

## 11. Domain, TLS, Nginx and connectivity

Create the DNS A/AAAA records for your real export domain. Route inbound HTTPS to the export server. For an office/NAT installation, configure a stable public address, router port forwarding, and correct DNS; omit AAAA unless IPv6 also works. The browser needs a reachable HTTPS download endpoint. Tornado needs a stable source address or private VPN address.

Choose one internal connectivity pattern:

- Fixed public egress: replace Nginx's sample `allow 10.66.0.2/32` with Tornado's actual fixed public egress `/32`. Tornado connects to the public HTTPS export hostname.
- Private/VPN: use an existing trusted WireGuard/VPN network, assign fixed addresses such as export `10.66.0.1` and Tornado `10.66.0.2`, and restrict Nginx to the latter. Resolve the same TLS hostname to `10.66.0.1` on Tornado through split DNS or a managed hosts entry. Browsers resolve it to the public address. Restrict the VPN peer to the required endpoint and use certificate-validated HTTPS even within the VPN.

A VPN is optional when fixed public egress is available. Do not deploy an `allow all` internal location. The example CIDR must be replaced with your real routing value; it is not auto-discovered from browser data or forwarded headers.

Bootstrap TLS without referencing certificate files that do not yet exist:

```bash
sudo install -d -o root -g root -m 0755 /var/www/acme
sudoedit /etc/nginx/sites-available/export-bootstrap
```

Temporary HTTP-only site:

```nginx
server {
    listen 80;
    server_name exports.example.com;
    location /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 404; }
}
```

Replace the domain, enable the site and obtain a certificate:

```bash
sudo ln -s /etc/nginx/sites-available/export-bootstrap /etc/nginx/sites-enabled/export-bootstrap
sudo nginx -t
sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/acme -d exports.example.com
sudo cp /opt/export-service/nginx/export-service.conf /etc/nginx/sites-available/export-service
sudoedit /etc/nginx/sites-available/export-service
```

In the final config, set the real domain, certificate paths and fixed Tornado address. Remove only the temporary bootstrap site symlink you just created, enable the final site, validate and reload:

```bash
sudo unlink /etc/nginx/sites-enabled/export-bootstrap
sudo ln -s /etc/nginx/sites-available/export-service /etc/nginx/sites-enabled/export-service
sudo nginx -t
sudo systemctl restart nginx
sudo certbot renew --dry-run
```

Configure a successful-renewal deploy hook that reloads Nginx (`/etc/letsencrypt/renewal-hooks/deploy/reload-nginx`, executable, containing `#!/bin/sh` and `systemctl reload nginx`). Confirm Certbot's renewal timer is enabled. The internal alias and acceleration behavior follow [Nginx's core module documentation](https://nginx.org/en/docs/http/ngx_http_core_module.html).

The protected location is `internal`, aliases only `/data/exports/`, disables symlinks, supports sendfile/AIO threads, and sends private/no-store cache headers. Ticket paths are omitted from access AND error URI logs; API logs never record request bodies, bearer/HMAC headers, ticket values or sensitive Dropbox values. The public endpoint has IP request/connection limits. Inspect your external load balancer/CDN logging too: it must not persist ticket URL credentials. Bypass caches for downloads.

Review firewall/router policy manually: allow SSH only from your admin management path, allow 80 for ACME (or use DNS validation), allow public 443 for downloads, allow VPN traffic only if selected, and expose neither 3100, 5443, nor 6379. Preserve working SSH/console access before applying any firewall or SSH-authentication change. This guide intentionally does not execute a firewall reset or lockout-prone SSH change.

## 12. systemd startup and verification

```bash
sudo cp /opt/export-service/systemd/export-api.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-worker.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-cleanup.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-cleanup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/export-api.service \
  /etc/systemd/system/export-worker.service /etc/systemd/system/export-cleanup.service \
  /etc/systemd/system/export-cleanup.timer
sudo systemctl enable --now export-api.service export-worker.service export-cleanup.timer
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
sudo systemctl status export-api export-worker export-cleanup.timer
sudo journalctl -u export-api -u export-worker --since '10 minutes ago'
sudo ss -lntp
```

Both long-running services use the non-login `exportsrv` account. Units contain `RequiresMountsFor=/data/exports`, `ReadWritePaths=/data/exports /var/log/export-service`, a restrictive umask, no capabilities, no new privileges, filesystem protection and memory limits. API shutdown stops accepting new work. Worker shutdown drains active work; after its five-minute systemd stop timeout an interrupted job is recovered on restart. The worker also holds a PostgreSQL singleton lock to prevent accidental duplicate processes and per-job locks shared with cleanup.

Cleanup runs every 15 minutes with randomized delay and after boot. Before deletion it verifies the UUID, derives the directory from database tenant/UUID values, checks containment/symlinks, obtains the worker-compatible job lock, rechecks expiry and revokes parts. It never recursively deletes `/data`, an arbitrary browser path, or an active locked worker directory. Normal expiry deletion is authorized service behavior; do not manually invoke production cleanup to test storage.

## 13. Configure and deploy the Tornado side

Add these values through the existing Tornado environment/secret mechanism; do not commit the real `.env`:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.example.com
EXPORT_SERVICE_PUBLIC_URL=https://exports.example.com
EXPORT_INTERNAL_TOKEN=<same-as-Node-INTERNAL_TOKEN>
EXPORT_HMAC_SECRET=<same-as-Node-HMAC_SECRET>
```

The internal URL may use the same hostname resolved privately on Tornado. Both URLs must be HTTPS origins without path/query/credentials. Root CA validation remains enabled. `EXPORT_SERVICE_PUBLIC_URL` must be the public browser-reachable origin even when Tornado uses split DNS.

Deploy `handlers/services/content_export.py` and the scoped export sections of `handlers/wl_admin.py`, `static/js/wl_admin/homepage.js`, and `template/wl_admin/homepage.html`. Keep the existing route, BaseHandler context, role mappings and feature endpoint. Preserve unrelated worktree changes. Reload Tornado using the project's existing deployment procedure and refresh the browser so new JS/template assets load.

Use an authenticated staging admin to create exports; this executes the read-only, server-derived tenant queries. Do not supply a browser tenant ID to SQL or build `eg_<prefix>_users` from a URL parameter. The dynamic user table name is generated solely from `int(self.eg_hosttable_prefix)`. Validate production table columns, classification mappings, Dropbox namespaces and cached feature values against your deployed Shaman version before rolling out to all clients.

The legacy requirements pin Tornado 5.1, asyncpg 0.17 and aiohttp 2.3.10. The new client retains a compatibility branch for aiohttp 2.x timeouts and wraps the entire request in a 45-second asyncio timeout. The actual legacy runtime/asyncpg cursor behavior was not available in the local Python environment; test these versions in staging and plan a separately reviewed runtime upgrade. This feature does not silently replace the application's dependency pins.

## 14. Complete environment inventory

| Node variable | Default/example | Purpose |
|---|---|---|
| `NODE_ENV` | production | Operational environment. |
| `HOST`, `PORT` | 127.0.0.1, 3100 | Loopback API listener; external HOST rejected. |
| `DATABASE_URL` | localhost:5443/exports | Independent export PostgreSQL. |
| `REDIS_URL` | localhost:6379/2 | Private BullMQ/replay/rate-limit store. |
| `INTERNAL_TOKEN`, `INTERNAL_TOKEN_PREVIOUS` | secret, optional previous | Bearer authentication and rotation. |
| `HMAC_SECRET`, `HMAC_SECRET_PREVIOUS` | independent secret, optional previous | Exact-body request signing and rotation. |
| `TICKET_SECRET`, `TICKET_SECRET_PREVIOUS` | third secret, optional previous | Short-lived part tickets and rotation. |
| `PUBLIC_URL` | https://exports.example.com | Validated public origin. |
| `EXPORT_ROOT` | /data/exports | Fixed private export root. |
| `EXPORT_MOUNT_UUID` | 3502f91a-34d7-41b3-b177-c013fadad13e | Required live ext4 `/data` filesystem UUID. |
| `MAX_EXPORT_WORKERS` | 1 | Singleton export worker concurrency; values above one rejected. |
| `DROPBOX_CONCURRENCY` | 3 | Concurrent streams/metadata tasks; bounded 1–8. |
| `MAX_PART_BYTES` | 53687091200 | Total ZIP part cap, 50 GiB. |
| `DISK_RESERVE_BYTES` | 214748364800 | Preserve 200 GiB free. |
| `EXPORT_TTL_HOURS` | 72 | Queued/complete retention window. |
| `TICKET_TTL_SECONDS` | 120 | Part-ticket life, maximum 300 seconds. |
| `MAX_MANIFEST_FILES` | 1000000 | File/chunk-count cap. |
| `MAX_JOB_SOURCE_BYTES` | 1649267441664 | 1.5 TiB source cap; actual disk preflight can reject earlier. |
| `MAX_BODY_BYTES` | 1048576 | Bounded internal HTTP request/response contract. |
| `MAX_ARTIFACT_CHUNK_BYTES` | 131072 | Bounded structured transfer bytes. |
| `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REFRESH_TOKEN` | provision privately | Read-only Dropbox OAuth authority. |
| `LOG_LEVEL` | info | Pino log threshold. |

Tornado variables are the four in section 13. Staging test-only variables: `EXPORT_TEST_DATABASE_URL` (disposable DB name ending `_export_test`), `EXPORT_STAGING_ACCEPTANCE=yes`, and optional `EXPORT_ACCEPTANCE_INTERNAL_URL` (default local loopback). They are not production service settings.

For secret rotation, first deploy current+previous keys to Node, then change Tornado to new bearer/HMAC keys, restart both services, validate, and remove previous keys after requests have drained and the replay window has passed. Rotate the ticket secret independently; retain its previous key through the maximum ticket lifetime. Never reuse the same value for bearer, HMAC and ticket secrets.

## 15. Automated checks and full acceptance matrix

Local verification completed: **18 Node tests passed; 6 Python tests passed; npm audit found 0 vulnerabilities; Python compilation and frontend JS syntax passed.** Node tests stream a 64 MiB fixture in 64 KiB chunks and generate/extract real ZIP64 parts with oversized media and duplicate names. Auth/API tests use real Fastify but mocked repositories/storage where Linux services are unavailable. Python tests validate business rules with stubbed runtime imports; they are not a real Tornado/asyncpg deployment test.

One real PostgreSQL integration test is included but **skipped locally** because a disposable PostgreSQL server was unavailable. Docker was installed but its daemon was not running. Linux mount/systemd/Nginx, live Dropbox and real restart/reboot checks remain unexecuted. Do not interpret local unit tests as production acceptance.

On a Linux development/staging checkout:

```bash
cd /opt/export-service
env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
python3 -m unittest discover -s /PATH/TO/SHAMAN/tests -p test_content_export.py -v
```

The PostgreSQL integration test applies the migration to a disposable schema. It remains deferred under your instruction not to run migrations. For a separately authorized future test, create a disposable independent database `shaman_export_test` (no production data), configure a restricted test role, and inject its URL through your secret manager:

```bash
export EXPORT_TEST_DATABASE_URL='postgresql://TEST_ROLE:TEST_PASSWORD@127.0.0.1:5443/shaman_export_test'
env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm run test:integration
```

The integration test creates a UUID-named schema, applies the actual migration, exercises concurrent creates, retries, chunk receipts, finalization, ownership and expiry, then removes only that test schema. It refuses database names without `_export_test`. Use real secret injection instead of typing the illustrative password URL into logged history.

On the staging export server with TLS/Nginx/worker running, this opt-in script creates ten small synthetic artifact files for reserved test tenant `9999001`, waits for packaging and checks public ticket HEAD and Range/206. It does not delete storage; normal staging retention handles its files:

```bash
sudo -u exportsrv bash -c 'set -a; . /etc/export-service/export.env; set +a; cd /opt/export-service; EXPORT_STAGING_ACCEPTANCE=yes /opt/node/bin/node scripts/acceptance.js'
```

| Scenario | Verification / expected result |
|---|---|
| One file / ten files | Local stream tests; staging script; then one real file in each enabled media dataset. Exact byte counts, completed job, usable ZIP. |
| Large file | Local 64 MiB generated stream. On staging use a real multi-GiB source; watch RSS, disk and progress, not only a tiny fixture. |
| ZIP multipart / >50 GiB source | Local test uses a small cap to exercise real split ZIPs. Staging verifies large limits, ZIP64 extraction and reassembly. |
| Duplicate tabs | Concurrent PostgreSQL test and two actual browser tabs. One active client job; second create returns existing job. |
| Accepted request / timeout retry | Integration test repeats request UUID and exact chunk with new authentication nonce. No duplicate job/files/chunks. |
| Invalid / replayed signature | Local API/auth tests. Real Redis staging: replay exact headers must return 409; fresh nonce must succeed. |
| Unauthorized tenant | API and PostgreSQL tests reject another client's part; two actual tenant logins cannot see each other's history/tickets. |
| Disabled feature / denied role | Python feature/role tests. Staging remove/disable feature via normal admin controls and verify create is denied server-side, even with handcrafted dataset input. |
| Missing Dropbox file | Retry test never retries definitive missing source. Staging move/delete a fixture externally: warning for partial export, failure if all sources missing. |
| Dropbox 429 | Retry-After/backoff tests. Simulate in a staging source adapter or controlled proxy; no concurrency surge, request retry waits. |
| Worker crash/restart | Interrupted stream test covers partial removal. On staging terminate the worker mid-file, start it again, verify BullMQ stall/recovery and no ready partial ZIP. |
| Reboot / Redis loss | Reboot staging with a finalized job, verify `/data` mounts before services and PostgreSQL outbox reconstructs jobs. Never reset production Redis to test this. |
| Insufficient disk | Exact reserve arithmetic test. Staging temporarily raise reserve beyond available free bytes; job fails without writing large sources. Restore settings afterward. |
| Wrong UUID / mount missing | Mount verifier tests. In staging use a deliberately wrong configured UUID: ready/download/worker/cleanup refuse operation. Do not unmount a busy production volume. |
| Traversal / symlink | Local path tests; staging symlink fixture in private export directory must be rejected. Direct protected path requests return 404. |
| Expiry / ticket authorization | Auth and PostgreSQL tests. Staging expired ticket rejects new request; expired job/part cannot obtain a new ticket. |
| HEAD / Range resume | Staging acceptance script. HEAD 200 with Accept-Ranges; byte range 206 with Content-Range and exactly requested bytes. |
| Browser polling | Two tabs; background one, observe no polls while hidden; foreground refresh; one status request in flight; completed job stops polling. |
| Credential and storage privacy | Source/config review; verify public internal routes denied, no direct directory URL, no headers/body/ticket values in logs, www-data cannot read environment or write exports. |

For manual Range testing, obtain a fresh ticket through the authenticated Tornado Download button, keep the URL private, and run on your workstation:

```bash
read -r -s -p 'Fresh ticket URL: ' DOWNLOAD_URL
printf '\n'
curl --head "$DOWNLOAD_URL"
curl --fail --dump-header /tmp/export-range.headers \
  -H 'Range: bytes=0-1023' "$DOWNLOAD_URL" -o /tmp/export-range.bin
wc -c /tmp/export-range.bin
```

Inspect headers for 206, Accept-Ranges and Content-Range; the body is 1024 bytes. Do not use `curl -v` or copy a ticket into shared logs. A browser or download manager can request a fresh URL through Tornado if a resume occurs after ticket expiry.

## 16. Downloaded data and reassembly

Extract every ZIP part into one directory using a ZIP64-capable tool. Every archive includes README instructions and safe metadata mapping original names to immutable export file IDs. Files with the same name remain distinct. Oversized source segments have a numerical suffix. Users/Test Series chunks are named `*.ndjson.fragment-000000001` etc.; join bytes in sequence before parsing JSON.

The supplied offline helper performs bounded copying and refuses missing/duplicate segments or an existing output file:

```bash
python3 /opt/export-service/scripts/reassemble.py /PATH/TO/EXTRACTED/EXPORT
```

After reassembly, each line of Users/Test Series NDJSON is a JSON record. For CSV, transform the Users JSON records locally with a CSV library and formula-safe treatment; the implemented transfer format is NDJSON, preserving Unicode and structured Test Series values. Full test JSON field types match the current PostgreSQL representation; callers may need to parse JSON-encoded string fields such as legacy qdata.

## 17. Deployment order, operations and unresolved assumptions

Rollout order: confirm source/query/privilege assumptions; install Linux and verify storage; create accounts and independent data-volume PostgreSQL/Redis; provision read-only Dropbox OAuth; place source and secrets; migrate the export database; establish TLS and fixed Tornado connectivity; start systemd services; run staging integration/acceptance; deploy Tornado/UI changes; test all enabled datasets with two tenants; then enable for production admins.

Monitor readiness, failed jobs, cleanup timer failures, `/` and `/data` free space, PostgreSQL/WAL space, Redis memory/AOF persistence, clock synchronization, Dropbox auth/429 rates and TLS renewal. Jobs include counters, attempt counts and sanitized error codes. Use export UUIDs for support correlation. Back up the independent database/config through your normal encrypted process; backing up huge short-lived ZIPs is optional according to your retention policy. Successful state lives in PostgreSQL, not a process-local demo dictionary.

For application updates, stage an immutable source release, validate dependency lock/audit and tests, stop services gracefully, install the source, then start worker/API and check ready. Do not overwrite a live worker's code mid-job. The initial migration is not reversible by this guide; roll back application code only against a compatible export schema. Rotate secrets or revoke ticket issuance if a credential is exposed.

Remaining site-specific inputs: real export domain and DNS/NAT routing, admin management path, Tornado fixed egress/VPN address, actual new-machine UUID if different, OAuth app/account namespace and refresh token, PostgreSQL/Redis secrets, role policy approval, deployed table/column validation, and real staging restart/Range results. The implementation exports only files jointly owned by the tenant and its media courses; cross-tenant shared library mappings are deliberately excluded. If licensed shared content must be exported, add a separately authorized query policy after reviewing ownership.

The code provides downloads once the server is deployed; no real client link can be issued from this Windows checkout without a running server, trusted tenant session and a completed part. The public URL is generated anew on every authorized Download action, never hardcoded to `/data/exports`.

## 18. Delivered file inventory

Changed existing files (only export sections): `handlers/wl_admin.py`, `static/js/wl_admin/homepage.js`, `template/wl_admin/homepage.html`.

New Tornado/test files: `handlers/services/content_export.py`, `tests/test_content_export.py`.

New service files:

```text
export-service/.gitignore
export-service/README.md
export-service/.env.example
export-service/package.json
export-service/package-lock.json
export-service/src/config.js
export-service/src/log.js
export-service/src/db.js
export-service/src/auth.js
export-service/src/paths.js
export-service/src/storage.js
export-service/src/repositories.js
export-service/src/queue.js
export-service/src/dropbox.js
export-service/src/packaging.js
export-service/src/app.js
export-service/src/server.js
export-service/src/worker.js
export-service/src/cleanup.js
export-service/migrations/001_initial.sql
export-service/systemd/export-api.service
export-service/systemd/export-worker.service
export-service/systemd/export-cleanup.service
export-service/systemd/export-cleanup.timer
export-service/nginx/export-service.conf
export-service/scripts/migrate.js
export-service/scripts/acceptance.js
export-service/scripts/reassemble.py
export-service/test/security.test.js
export-service/test/storage-streaming.test.js
export-service/test/api.test.js
export-service/test/packaging.test.js
export-service/test/integration/repository.test.js
```

New delivery docs: this guide and `docs/wl-admin-export-full-source.md`. Existing unrelated worktree changes and prior documents were preserved. No production service, disk, firewall, database or external account was modified from this checkout.
