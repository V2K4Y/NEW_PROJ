# Replacement export server: Ubuntu deployment and access guide

Updated 9 October 2026. This is the current deployment guide. The replacement server has its **own public IP**, so use normal public ports **80/443**, without router forwarding or port 445. The assumed domain is `exports.edugorilla.org`. Run Linux commands yourself through SSH; the commands in this document have not been executed on your server.

**Current user-selected policy:** defer production/development IP restrictions. The supplied Nginx template now accepts internal POST connections from any IP, with Node's Bearer token, HMAC, timestamp and nonce checks still mandatory. References below to allowed source IPs and unapproved-source 403 checks describe the later restricted policy; those checks apply only after enabling the IP rules. SSH firewall restrictions and signed client download checks remain in place.

**No migration is run by this guide or by application startup.** On a genuinely fresh database, the application schema will be absent. Provisioning infrastructure can proceed, but exports cannot work until the compatible schema is provided through a separately approved database change or compatible backup restoration. Section 8 is an explicit gate, not an instruction to bypass that requirement.

## 1. Values to collect and deployment layout

Replace these values before using the commands. The old server's IP and filesystem UUID must not be reused.

| Value | Where it comes from |
|---|---|
| `NEW_PUBLIC_IP` | Server provider's assigned static public IPv4 |
| `ADMIN_EGRESS_IP` | Your administrator connection's outgoing public IP |
| `PRODUCTION_EGRESS_IP` | Fixed outgoing public IPv4 actually used by production Tornado |
| `DEVELOPMENT_EGRESS_IP` | Fixed outgoing public IPv4 actually used by development Tornado |
| Disk/VG/LV names and chosen size | `lsblk`, `pvs`, `vgs`, `lvs`; section 3 |
| Data filesystem UUID | `findmnt -T /data` after mounting the new filesystem |
| PostgreSQL major | Installed version reported by `pg_lsclusters` |
| Database/Redis passwords and service keys | New independent generated secrets; never the SSH password |

An application's inbound/load-balancer IP may differ from its outgoing NAT IP. Check from each Tornado environment using `curl -4 https://api.ipify.org` and confirm stable egress with its provider/network administrator. A changing developer home IP needs a fixed VPN/NAT exit or an explicitly maintained `/32`; do not allow the whole Internet.

```text
Windows administrator -- SSH key, restricted admin IP --> Ubuntu

Production Tornado -- allowed production egress IP + signed POST --\
                                                                  Nginx :443
Development Tornado -- allowed development egress IP + signed POST-/
                                                                    |
                                                           Node 127.0.0.1:3100
                                                           PostgreSQL :5443
                                                           Redis :6379
                                                                    |
                                                          worker -> Dropbox
                                                                    |
                                                         /data/exports (ext4)

Authorized client browser -- HTTPS short-lived ticket --> Node validates ticket
                                                        -> Nginx serves ZIP
```

| Area | Location and purpose |
|---|---|
| OS | `/`, suggested 100 GiB when capacity permits |
| Data mount | `/data`, ext4 on a separate LV/filesystem |
| Export files | `/data/exports`, mandatory exact path |
| Export database | `/data/export-postgres`, independent from Shaman's live database |
| Code / Node | `/opt/export-service` / `/opt/node/bin/node` |
| Secrets | `/etc/export-service/export.env` |
| Nginx site | `/etc/nginx/sites-available/exports` |
| Processes | `export-api`, `export-worker`, `export-cleanup.timer` |

## 2. Initial Ubuntu access and packages

Use a supported Ubuntu LTS image. These instructions use Ubuntu's packaged PostgreSQL rather than assuming the discarded server's version 18. Connect initially as the provider's existing sudo user. Keep that session and provider console access available until a second SSH session works.

```bash
cat /etc/os-release
sudo apt update
sudo apt -y full-upgrade
sudo timedatectl set-timezone Asia/Kolkata
sudo hostnamectl set-hostname export-01
sudo apt install -y ca-certificates curl gnupg git jq unzip xz-utils \
  lvm2 util-linux acl htop iotop sysstat openssl python3 ripgrep \
  ufw fail2ban unattended-upgrades postgresql postgresql-client \
  redis-server nginx certbot python3-certbot-dns-cloudflare dnsutils
sudo adduser exportadmin
sudo usermod -aG sudo exportadmin
sudo adduser --system --group --home /opt/export-service --shell /usr/sbin/nologin exportsrv
sudo groupadd --system export-download
sudo groupadd --system export-config
sudo usermod -aG export-download,export-config exportsrv
sudo usermod -aG export-download www-data
sudo install -d -m 700 -o exportadmin -g exportadmin /home/exportadmin/.ssh
sudo install -m 600 -o exportadmin -g exportadmin /dev/null /home/exportadmin/.ssh/authorized_keys
sudoedit /home/exportadmin/.ssh/authorized_keys
```

The last editor takes your Windows **public** SSH key, one complete line. Never copy a private key to Ubuntu. These creation commands are for a fresh machine; on a retry inspect existing accounts/groups rather than recreating or clearing `authorized_keys`.

Windows PowerShell, using your actual key filename:

```powershell
Get-Content "$env:USERPROFILE\.ssh\id_ed25519.pub"
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" exportadmin@NEW_PUBLIC_IP
```

If you have no key, create one with `ssh-keygen -t ed25519`, choosing a passphrase. After the new login works, edit `/etc/ssh/sshd_config.d/00-export-server.conf`:

```conf
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no
X11Forwarding no
MaxAuthTries 3
AllowUsers exportadmin
```

Include any other deliberately retained administrator username in `AllowUsers` before reloading. Ubuntu/cloud images can contain earlier SSH settings; verify the effective configuration, including any `Match` rules for your login, rather than assuming the filename wins.

```bash
sudo sshd -t
sudo sshd -T | rg '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication|allowusers) '
sudo systemctl reload ssh
```

If `rg` is absent, use `grep -E` for this one check, or install `ripgrep`. Open another key-based login successfully before closing the bootstrap connection. Reboot if the upgrade requires it, reconnect, then continue.

## 3. Create storage before installing the application

Inspect first; these commands do not change disks:

```bash
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS
findmnt -T /
findmnt -T /data
sudo pvs
sudo vgs -o vg_name,vg_size,vg_free
sudo lvs -o lv_name,vg_name,lv_size,lv_path
df -h /
free -h
```

Choose **one** suitable layout below. Formatting destroys data on its target. Do not run a formatting command against an existing root/data disk. Device names and capacity must be checked on this replacement machine.

### Option A: storage allocation during Ubuntu installation

In manual/custom storage, create an LVM volume group on the intended disk, a roughly 100 GiB root LV if capacity permits, and a `data-lv` using the remaining chosen capacity. Format both ext4 and mount them at `/` and `/data`. A small unallocated VG reserve is useful for later expansion. The old 4 TB / 3.4 TB example is only a sizing example; the new server's actual disk determines capacity.

If `/data` is already a separate ext4 mount after installation, skip LV creation and formatting below and proceed to verification.

### Option B: Ubuntu already installed with free space in its VG

Use only if `vgs` shows enough **unallocated VG space** and `data-lv` does not exist. Free space *inside the root filesystem* is not unallocated VG space. Replace both example arguments with verified values:

```bash
sudo lvcreate -n data-lv -L CHOSEN_SIZE_GiBG VERIFIED_VG_NAME
sudo lvs -o lv_path,lv_size
sudo wipefs -n /dev/VERIFIED_VG_NAME/data-lv
```

Confirm the path refers to the newly created, unused LV. Then:

```bash
sudo mkfs.ext4 -L export-data /dev/VERIFIED_VG_NAME/data-lv
sudo mkdir -p /data
sudo blkid /dev/VERIFIED_VG_NAME/data-lv
sudoedit /etc/fstab
```

### Option C: Ubuntu root consumes its disk, but a second empty disk exists

Use a verified **additional empty disk**, not the OS disk. In this example, `/dev/EMPTY_DATA_DISK` is deliberately invalid until replaced. `wipefs -n` is inspection only; inspect `lsblk` and confirm the disk has no needed partitions/filesystems before proceeding.

```bash
sudo wipefs -n /dev/EMPTY_DATA_DISK
sudo pvcreate /dev/EMPTY_DATA_DISK
sudo vgcreate exports-vg /dev/EMPTY_DATA_DISK
sudo lvcreate -n data-lv -L CHOSEN_SIZE_GiBG exports-vg
sudo mkfs.ext4 -L export-data /dev/exports-vg/data-lv
sudo mkdir -p /data
sudo blkid /dev/exports-vg/data-lv
sudoedit /etc/fstab
```

If you have neither free VG space nor a separate empty disk, attach/expand storage or repartition during a fresh OS installation. Do not attempt to shrink a mounted root filesystem using these commands.

### Mount and verify (all options)

For options B/C add one `/etc/fstab` line, using the UUID printed by `blkid`; do not duplicate a line created by the installer:

```fstab
UUID=ACTUAL_NEW_DATA_UUID /data ext4 defaults 0 2
```

```bash
sudo mount /data
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
df -h / /data
sudo install -d -o exportsrv -g export-download -m 2750 /data/exports
sudo install -d -o exportsrv -g export-download -m 0750 /var/log/export-service
```

If `/data` was already mounted, just verify it rather than mounting again. Expected target is exactly `/data`, type `ext4`, with its own verified UUID. The service refuses another filesystem, a missing mount, a changed UUID, or a symlinked export root. `RequiresMountsFor` in systemd prevents falling back to writing large exports into `/` during boot.

Inside systemd, `ProtectSystem=strict` with `ReadWritePaths=/data/exports` can report the export root as a separate bind-mount target. The updated storage check independently verifies the `/data` mount, then accepts either `/data` or `/data/exports` for the export root only when its UUID and ext4 type match. If an older deployed `src/storage.js` passes manually but raises `export_mount_unavailable` under systemd, deploy the updated file; keep filesystem sandboxing enabled.

Capacity planning: simultaneous downloaded sources and ZIP parts need roughly **2 × source bytes**, plus metadata, PostgreSQL/WAL, retained jobs, and a reserve. The supplied 200 GiB reserve and 1.5 TiB source ceiling are sized for large storage; lower them for a smaller machine. For example, a 1 TiB data volume cannot safely accept a 1.5 TiB export. Successful checks use currently available space, not only nominal disk size.

## 4. Install Node 24 and transfer from Windows

Ubuntu: install the current Node 24 LTS build for the actual CPU architecture, checking the archive checksum from Node's HTTPS distribution. Run this block in a Bash shell:

```bash
(
  set -euo pipefail
  EXPORT_NODE_TMP=$(mktemp -d)
  cd "$EXPORT_NODE_TMP"
  curl -fsS https://nodejs.org/dist/index.json -o node-index.json
  EXPORT_NODE_VERSION=$(python3 -c 'import json; print(next(x["version"] for x in json.load(open("node-index.json")) if x["version"].startswith("v24.") and x["lts"]))')
  case "$(uname -m)" in
    x86_64) EXPORT_NODE_ARCH=x64 ;;
    aarch64) EXPORT_NODE_ARCH=arm64 ;;
    *) echo 'Unsupported architecture for this installation example'; exit 1 ;;
  esac
  EXPORT_NODE_ARCHIVE="node-${EXPORT_NODE_VERSION}-linux-${EXPORT_NODE_ARCH}.tar.xz"
  curl -fsS "https://nodejs.org/dist/${EXPORT_NODE_VERSION}/${EXPORT_NODE_ARCHIVE}" -o "$EXPORT_NODE_ARCHIVE"
  curl -fsS "https://nodejs.org/dist/${EXPORT_NODE_VERSION}/SHASUMS256.txt" -o SHASUMS256.txt
  awk -v name="$EXPORT_NODE_ARCHIVE" '$2 == name {print}' SHASUMS256.txt > selected.sha256
  test -s selected.sha256
  sha256sum -c selected.sha256
  sudo install -d -m 0755 /opt/node-versions
  sudo tar -xJf "$EXPORT_NODE_ARCHIVE" -C /opt/node-versions
  sudo ln -sfn "/opt/node-versions/node-${EXPORT_NODE_VERSION}-linux-${EXPORT_NODE_ARCH}" /opt/node
)
/opt/node/bin/node --version
```

Expected `v24.x`. The app requires `>=24 <25`; do not substitute the distribution's arbitrary `nodejs` major. The download is verified against the publisher's checksum; it is not a separately authenticated release-signature check.

Windows PowerShell, from your repository:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
tar --exclude=export-service/node_modules --exclude=export-service/.env --exclude=export-service/.git -czf "$env:TEMP\shaman-export-service.tar.gz" export-service
tar -tzf "$env:TEMP\shaman-export-service.tar.gz"
scp -i "$env:USERPROFILE\.ssh\id_ed25519" "$env:TEMP\shaman-export-service.tar.gz" exportadmin@NEW_PUBLIC_IP:/home/exportadmin/
```

Review the archive listing for accidental credentials before transferring. Linux: inspect, then extract to a fresh destination:

```bash
tar -tzf "$HOME/shaman-export-service.tar.gz"
sudo tar -xzf "$HOME/shaman-export-service.tar.gz" -C /opt --no-same-owner
sudo chown -R root:root /opt/export-service
sudo chmod -R go-w /opt/export-service
sudo chmod 0755 /opt/export-service
cd /opt/export-service
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm ci --ignore-scripts
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm audit --omit=dev
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
```

The archive includes this guide, source, package lock, systemd units, and the Nginx template. It does **not** deploy Tornado's changes; section 11 covers that separate application deployment. `npm test` does not apply the migration. Review audit findings before rollout; do not run a blind dependency upgrade against deployed code.

## 5. PostgreSQL: dedicated local cluster, role and empty database

```bash
pg_lsclusters
sudo ss -lntp
ls /usr/lib/postgresql
```

Identify the installed major (e.g. `16` on a suitable Ubuntu package). Set it to the **observed** value in the current shell:

```bash
EXPORT_PG_MAJOR=REPLACE_WITH_INSTALLED_MAJOR
```

On this fresh server, ensure no `export` cluster already exists and nothing uses port 5443. Then:

```bash
sudo pg_createcluster "$EXPORT_PG_MAJOR" export --port 5443 --datadir /data/export-postgres
sudoedit "/etc/postgresql/$EXPORT_PG_MAJOR/export/postgresql.conf"
```

Set the active values (avoid conflicting duplicates):

```conf
listen_addresses = '127.0.0.1'
port = 5443
password_encryption = scram-sha-256
```

Edit `/etc/postgresql/MAJOR/export/pg_hba.conf`, replacing `MAJOR`. Keep the administrator's `local ... postgres ... peer` entry. Ensure the first matching TCP rule for this role/database is:

```conf
host    exports    exportsrv    127.0.0.1/32    scram-sha-256
```

Create a mount dependency and start the cluster:

```bash
sudo install -d -m 0755 "/etc/systemd/system/postgresql@${EXPORT_PG_MAJOR}-export.service.d"
printf '[Unit]\nRequiresMountsFor=/data/export-postgres\n' | sudo tee "/etc/systemd/system/postgresql@${EXPORT_PG_MAJOR}-export.service.d/export-mount.conf" >/dev/null
sudo systemctl daemon-reload
sudo pg_ctlcluster "$EXPORT_PG_MAJOR" export start
pg_lsclusters
sudo -u postgres psql -p 5443 -d postgres
```

Inside `psql`, on the fresh cluster only:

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

Use a unique long password. Generating a hex password avoids URL escaping issues. These statements create a role and empty database only, not the export tables. Leave Ubuntu's unrelated `main` cluster alone; the application explicitly uses **5443**, never 5433. OS `exportsrv` and database `exportsrv` are separate identities.

```bash
sudo -u postgres psql -p 5443 -d postgres -c 'SHOW listen_addresses; SHOW port; SHOW password_encryption; SHOW data_directory;'
psql -h 127.0.0.1 -p 5443 -U exportsrv -d exports -W -c 'SELECT 1;'
```

Expected loopback, 5443, SCRAM, `/data/export-postgres`, and a successful password-based `SELECT 1`. Default cluster boot startup should be `auto` in its `start.conf`; verify it before the reboot acceptance check.

## 6. Redis: local authenticated queue and replay protection

Generate a separate Redis password, then edit `/etc/redis/redis.conf`. Set existing directives rather than adding conflicting copies:

```bash
openssl rand -hex 32
sudoedit /etc/redis/redis.conf
```

```conf
bind 127.0.0.1
protected-mode yes
port 6379
requirepass REPLACE_WITH_REDIS_HEX_PASSWORD
maxmemory 2gb
maxmemory-policy noeviction
appendonly yes
appendfsync everysec
```

`maxmemory 2gb` caps Redis's managed dataset memory at roughly 2 GiB; it does not reserve 2 GiB of RAM and is not a ZIP/data-storage allowance. Actual process memory includes overhead and can exceed that figure. `noeviction` preserves existing queue/replay keys and rejects memory-growing writes when full, so monitor memory and job failures. Without `maxmemory`, Redis usually has no configured dataset limit; leaving it unbounded is a poor default here. Size it to actual RAM: API and worker each have a 2 GiB systemd limit, in addition to PostgreSQL, Redis and the OS. Those limits are caps, not reservations.

```bash
sudo systemctl enable redis-server
sudo systemctl restart redis-server
redis-cli --askpass PING
redis-cli --askpass CONFIG GET maxmemory maxmemory-policy appendonly
```

Expected password prompt and `PONG`, approximately `2147483648`, `noeviction`, and `yes`. `--askpass` always asks even when no password is configured; the earlier `AUTH ... without any password configured` message was caused by that flag. After configuring `requirepass`, use `--askpass` so the password does not appear in the command line. Redis stores queue, rate-limit, nonce, and heartbeat data; large export records/files belong in PostgreSQL/on disk.

## 7. Secrets, Dropbox OAuth and capacity configuration

```bash
sudo install -d -o root -g export-config -m 0750 /etc/export-service
sudo install -o root -g export-config -m 0640 /opt/export-service/.env.example /etc/export-service/export.env
openssl rand -hex 32
openssl rand -hex 32
openssl rand -hex 32
findmnt -T /data/exports -o SOURCE,TARGET,FSTYPE,UUID
sudoedit /etc/export-service/export.env
```

The three random outputs are independent values for `INTERNAL_TOKEN`, `HMAC_SECRET`, and `TICKET_SECRET`. Store them securely. Keep all other settings from `.env.example`, replacing at least:

```dotenv
DATABASE_URL=postgresql://exportsrv:REPLACE_DB_HEX_PASSWORD@127.0.0.1:5443/exports
REDIS_URL=redis://default:REPLACE_REDIS_HEX_PASSWORD@127.0.0.1:6379/2
INTERNAL_TOKEN=REPLACE_NEW_TOKEN
HMAC_SECRET=REPLACE_NEW_HMAC_KEY
TICKET_SECRET=REPLACE_NEW_TICKET_KEY
PUBLIC_URL=https://exports.edugorilla.org
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=REPLACE_ACTUAL_NEW_UUID
DROPBOX_APP_KEY=REPLACE_APP_KEY
DROPBOX_APP_SECRET=REPLACE_APP_SECRET
DROPBOX_REFRESH_TOKEN=REPLACE_OFFLINE_REFRESH_TOKEN
```

`HOST=127.0.0.1`, `PORT=3100`, `MAX_EXPORT_WORKERS=1` remain as supplied. Optional `_PREVIOUS` keys stay empty until intentional secret rotation. Never copy the environment file into a public directory or commit it. Values here are plain environment values, not JavaScript assignments; avoid inline comments in secrets.

| Setting | Default meaning / reason |
|---|---|
| `DROPBOX_CONCURRENCY=3` | Bounded simultaneous source downloads |
| `MAX_PART_BYTES=53687091200` | 50 GiB ceiling for each complete ZIP part |
| `DISK_RESERVE_BYTES=214748364800` | Leave 200 GiB available; choose a realistic value for the new disk |
| `MAX_JOB_SOURCE_BYTES=1649267441664` | Source ceiling 1.5 TiB; lower for smaller volumes |
| `EXPORT_TTL_HOURS=72` | Export retention; cleanup revokes and removes expired artifacts |
| `TICKET_TTL_SECONDS=120` | Fresh link valid for 120 seconds; configured maximum 300 |
| `MAX_MANIFEST_FILES=1000000` | Bound total source entries per job |
| `MAX_BODY_BYTES=1048576` | One API request ≤1 MiB; also enforced by Nginx |
| `MAX_ARTIFACT_CHUNK_BYTES=131072` | Structured artifact chunks ≤128 KiB before encoding |
| `LOG_LEVEL=info` | Operational logging with credential/URL redaction |

Dropbox setup:

1. Open the [Dropbox App Console](https://www.dropbox.com/developers/apps), create/select a scoped application. Choose Full Dropbox only if your existing source files are outside an app folder; app-folder access cannot read arbitrary existing content.
2. Enable the read scopes required for source metadata/content (`files.metadata.read`, `files.content.read`) and authorize the account that owns/can access the required source content. Copy the app key and secret from its settings.
3. Complete the [OAuth authorization-code flow](https://developers.dropbox.com/oauth-guide) with `token_access_type=offline` and the configured redirect URI. Exchange the resulting code at `https://api.dropboxapi.com/oauth2/token` with `grant_type=authorization_code`, the same redirect URI, and app credentials, using a trusted local tool. Store the returned **refresh_token**; do not put the OAuth exchange or secrets in logs/screenshots.
4. Put the three values above into the protected environment file. The SDK obtains and refreshes access tokens automatically.

The current implementation requires app key, app secret and refresh token. `DROPBOX_ACCESS_TOKEN` alone is **not supported by this code**. Client links are generated by **our server**, not Dropbox shared links: Dropbox is the source, `/data/exports` holds the completed export, and Nginx delivers the resulting ZIP.

## 8. Application schema gate: do not execute migrations

Run this read-only check:

```bash
sudo -u postgres psql -p 5443 -d exports -c "SELECT to_regclass('public.export_jobs') AS jobs, to_regclass('public.export_files') AS files, to_regclass('public.export_parts') AS parts, to_regclass('public.export_chunks') AS chunks;"
```

All four entries will be null in a fresh database. **Do not start the production API/worker or announce working exports while they are absent.** Ask your database administrator for the separately approved schema provisioning/restoration; that action remains outside this guide because you deferred migrations. The included SQL is the schema reference, not a command to execute here. Restoring an old backup also requires checking compatibility, ownership and whether historical jobs/parts should be retained; old artifact rows do not make missing files available.

Existing table names alone are insufficient: columns, indexes and constraints must match the service's schema contract, including the single-active-export constraint. Confirm the service role can read/write those tables. A green `/ready` checks connectivity, storage and worker heartbeat; it does not prove the schema exists. The signed status request in section 11 exercises actual job tables.

Continue DNS/TLS/Nginx preparation while schema provisioning is pending. Continue application startup only after this gate is satisfied.

## 9. Cloudflare DNS, firewall and trusted TLS

Cloudflare dashboard → `edugorilla.org` → DNS → add/update:

| Type | Name | Content | Proxy | TTL |
|---|---|---|---|---|
| A | `exports` | `NEW_PUBLIC_IP` | **DNS only** (grey cloud) | Auto |

Remove any stale A/AAAA records for this hostname that direct clients to the discarded server. Do not publish an AAAA record unless IPv6 routing, firewall and the intended Nginx listener have also been configured. No `:443` goes into a DNS record. The origin is `https://exports.edugorilla.org`.

[DNS-only records resolve directly to the origin](https://developers.cloudflare.com/dns/proxy-status/), which lets Nginx match the actual production/development source IP. Cloudflare is providing DNS here; its proxy/WAF/edge certificate settings do not secure this direct connection. Do not toggle orange-cloud proxying without redesigning trusted real-IP handling and large-download delivery.

### Network rules

Both the provider firewall/security group and Ubuntu firewall should implement:

| Port | Inbound source | Reason |
|---|---|---|
| Actual SSH port (normally 22) | Approved administrator `/32` or management VPN | Administration only |
| 80 | Public | Optional HTTP → HTTPS redirect |
| 443 | Public | Client downloads; Nginx restricts internal routes separately |
| 3100, 5443, 6379 | No external inbound access | Loopback-only application/database/Redis |

**Do not limit all of port 443 to production/development IPs**: that would prevent client browsers from downloading. Only `/internal/` accepts requests from those two environments; the signed download endpoint is public and credential-protected. The static IP of your Windows administrator is a separate rule from development's outgoing IP.

Before enabling UFW, verify the actual SSH port and allow your current administrator's source. For a confirmed standard-port setup:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from ADMIN_EGRESS_IP/32 to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status numbered
```

Use the correct port/source if different; retain provider console access and prove another SSH login works. Review and remove any earlier broad rules that expose private service ports. Outgoing DNS/HTTPS, time synchronization and package access are needed.

Create `/etc/fail2ban/jail.d/export-sshd.local` with the actual SSH port:

```ini
[sshd]
enabled = true
backend = systemd
port = 22
maxretry = 5
findtime = 10m
bantime = 1h
```

```bash
sudoedit /etc/fail2ban/jail.d/export-sshd.local
sudo systemctl enable --now fail2ban
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd
sudo dpkg-reconfigure -plow unattended-upgrades
```

Select automatic security updates as appropriate for your operational reboot policy.

### Obtain the certificate using Cloudflare DNS validation

Create a restricted Cloudflare API token with **Zone → DNS → Edit**, limited to **edugorilla.org**; follow the [Certbot plugin documentation](https://certbot-dns-cloudflare.readthedocs.io/en/stable/). This token is separate from the service/Dropbox secrets. Protect its file:

```bash
sudo install -d -m 0700 /root/.secrets/certbot
sudo install -m 0600 /dev/null /root/.secrets/certbot/cloudflare.ini
sudoedit /root/.secrets/certbot/cloudflare.ini
```

File content:

```ini
dns_cloudflare_api_token = REPLACE_RESTRICTED_CLOUDFLARE_TOKEN
```

```bash
sudo certbot certonly --dns-cloudflare \
  --dns-cloudflare-credentials /root/.secrets/certbot/cloudflare.ini \
  --dns-cloudflare-propagation-seconds 60 \
  --cert-name exports.edugorilla.org -d exports.edugorilla.org
sudo certbot certificates
```

Supply your certificate-administration email and accept the terms when prompted. DNS validation needs Cloudflare API access, not an open HTTP challenge endpoint. Obtain the certificate **before** enabling the supplied HTTPS Nginx configuration.

## 10. Nginx configuration and renewal

```bash
sudo install -m 0644 /opt/export-service/nginx/exports-public-443.conf /etc/nginx/sites-available/exports
sudoedit /etc/nginx/sites-available/exports
```

For the current unrestricted-IP setup, leave all three location-level IP rule lines commented. Keep `limit_except POST { deny all; }` active: it restricts HTTP methods, not the source IP of POST requests. Later, inside `location /internal/`, uncomment and replace **both** allow lines and uncomment the separate `deny all` after them:

```nginx
allow PRODUCTION_EGRESS_IP/32;
allow DEVELOPMENT_EGRESS_IP/32;
deny all;
```

The shipped template currently leaves IP filtering disabled, as requested. When enabling it later, use literal valid IPs in the active configuration. If both environments share one fixed NAT address, a single allow line suffices. [Nginx evaluates the IP rules in order](https://nginx.org/en/docs/http/ngx_http_access_module.html); these restrictions use the connection source, not an untrusted `X-Forwarded-For` header. All private routes require the Node token/signature under either policy; network reachability alone cannot create an export.

```bash
sudo ln -s /etc/nginx/sites-available/exports /etc/nginx/sites-enabled/exports
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl restart nginx
```

On a retry, inspect an existing symlink instead of recreating it. Inspect `sudo nginx -T` for duplicate sites/server names; do not enable both the generic template and the old port-445 template. Restart here so Nginx workers pick up their new `export-download` group membership. Subsequent config edits can use `nginx -t` followed by reload.

Public `/health`, `/ready`, `/internal/` from unapproved sources, and arbitrary filesystem URLs are unavailable. `GET`/`HEAD` ticket downloads are proxied to Node for authorization. Node's `X-Accel-Redirect` hands only the authorized file to Nginx's **internal** alias, which supports Range/resume without moving ZIP bytes through Node. Direct requests to `/__protected_exports/` return 404. Ticket-bearing paths have access/error URI logging suppressed in the supplied site.

Install a renewal deploy hook:

```bash
sudo install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null <<'SH'
#!/bin/sh
set -e
/usr/sbin/nginx -t
/usr/bin/systemctl reload nginx
SH
sudo chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo systemctl enable --now certbot.timer
sudo certbot renew --dry-run
sudo /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
dig +short A exports.edugorilla.org
curl -I https://exports.edugorilla.org/
```

Expected DNS is the new IP and HTTPS root returns 404 with a valid certificate. A 404 on `/` is intentional. Dry-run verifies renewal; the explicit hook call checks Nginx reload even if the dry-run does not invoke deploy hooks.

## 11. Start the service and connect both Tornado environments

After section 8's schema gate is satisfied, validate configuration/mount without printing secrets:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node --env-file=/etc/export-service/export.env --input-type=module -e "import {loadConfig} from './src/config.js'; import {verifyMount} from './src/storage.js'; const c=loadConfig(); await verifyMount(c); console.log('Configuration and mount OK');"
sudo install -m 0644 systemd/export-api.service systemd/export-worker.service systemd/export-cleanup.service systemd/export-cleanup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now export-api export-worker export-cleanup.timer
sudo systemctl status export-api export-worker export-cleanup.timer --no-pager
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
sudo ss -lntp
```

`/ready` may initially wait for the worker heartbeat; retry after startup. Expected external web listeners 80/443; Node, export PostgreSQL and Redis must bind loopback. Use `journalctl -u export-api -u export-worker -n 100 --no-pager` for failures. Do not paste secret files or ticket URLs into troubleshooting logs.

### Deploy the Tornado integration separately

The Windows `export-service` archive contains the Node service only. Deploy the Shaman integration through your normal application release process: export handler in `handlers/wl_admin.py`, `handlers/services/content_export.py`, `/wl_admin/content_export` route in `app.py`, and the matching WL admin template/JavaScript changes. Review only the export changes rather than copying unrelated locally modified files wholesale. The [full source bundle](../docs/wl-admin-export-full-source.md) and [integration guide](../docs/tornado-wl-admin-export-integration.md) in the repository explain the exact integration; those sibling docs are not included when copying only this folder. Restart the appropriate Tornado processes after deployment and environment changes.

Configure **both production and development Tornado** in their protected environment, not browser JavaScript:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org
EXPORT_INTERNAL_TOKEN=REPLACE_SAME_AS_NODE_INTERNAL_TOKEN
EXPORT_HMAC_SECRET=REPLACE_SAME_AS_NODE_HMAC_SECRET
```

Keep `TICKET_SECRET`, Dropbox secrets, PostgreSQL and Redis credentials exclusively on the export server. Do not enable permissive browser CORS or give clients the internal credentials. Tornado must derive client ID, requester ID, role and dataset permissions from the authenticated server-side context; never accept an arbitrary browser-supplied tenant as authority.

The current service trusts both allowed backends holding these keys. IP allowlisting is **not production/development data isolation**. Use development only with approved staging clients and restricted staff access; for independent development trust/data isolation use a separate staging deployment and credentials. Merely placing different environment variables on two backends does not add per-environment tenant enforcement to this service.

### Signed, read-only communication test

Run this on each Tornado machine, from its actual network path, using a permitted staging client's real IDs. It uses HTTPS certificate verification. Its nonce/rate-limit bookkeeping is normal service behavior, but it does not create an export or run a migration.

```bash
python3 - <<'PY'
import getpass, hashlib, hmac, json, os, uuid
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

base = os.environ.get('EXPORT_SERVICE_INTERNAL_URL', 'https://exports.edugorilla.org').rstrip('/')
token = os.environ.get('EXPORT_INTERNAL_TOKEN') or getpass.getpass('Node INTERNAL_TOKEN: ')
secret = os.environ.get('EXPORT_HMAC_SECRET') or getpass.getpass('Node HMAC_SECRET: ')
client = int(getpass.getpass('Approved staging client ID: '))
requester = int(getpass.getpass('Staging admin user ID: '))
role = int(getpass.getpass('Admin access level (0-5): '))
if client < 0 or requester < 1 or role not in range(6):
    raise SystemExit('Invalid identity')
raw = json.dumps({'client_id': client, 'requester_id': requester,
                  'requester_access_level': role}, separators=(',', ':')).encode()
timestamp = datetime.now(timezone.utc).isoformat(timespec='milliseconds')
nonce = str(uuid.uuid4())
signature = hmac.new(secret.encode(), timestamp.encode() + b'.' + nonce.encode() + b'.' + raw,
                     hashlib.sha256).hexdigest()
request = Request(base + '/internal/exports/status', data=raw, method='POST', headers={
    'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token,
    'X-Request-Id': str(uuid.uuid4()), 'X-Internal-Export-Timestamp': timestamp,
    'X-Internal-Export-Nonce': nonce, 'X-Internal-Export-Signature': signature})
try:
    with urlopen(request, timeout=45) as response:
        result = json.load(response)
        print('Signed status HTTP', response.status)
        print('Active jobs:', len(result.get('active_jobs', [])))
        print('Previous exports:', len(result.get('previous_exports', [])))
except HTTPError as error:
    raise SystemExit('Status HTTP %s; check IP rules, authentication and schema' % error.code)
except URLError:
    raise SystemExit('Network/TLS failure; check DNS, firewall and certificate')
PY
```

Expected HTTP 200. No token → 401 from an allowed source; wrong signature → 401; reused signed nonce → 409. From a third, unapproved source, even a correctly signed request must return **403 from Nginx**. If testing via a different container/NAT path, it is that connection's outgoing IP that matters. Keep UTC clock synchronization enabled to stay within the five-minute signature window.

## 12. Flow, components, and who can do what

1. A logged-in WL admin selects an enabled export dataset in Shaman. Tornado validates role/client/feature access and selects only that client's source records.
2. Tornado sends a signed `POST /internal/exports/create` with stable request UUID and trusted identity. Node durably reserves one active job for that client in PostgreSQL.
3. Tornado sends bounded manifest/artifact chunks to `/:job/chunks`, with contiguous sequence numbers; `/:job/finalize` checks the received count and queues processing. Retries retain the transfer UUID but generate a fresh timestamp/nonce/signature.
4. The worker reconciles durable jobs with Redis/BullMQ, verifies mounted storage and free space, downloads source content through Dropbox, and creates independent ZIP64 parts. Large files are segmented; README/metadata explain reconstruction. Structured datasets are streamed as NDJSON fragments.
5. Tornado polls `/internal/exports/status` and renders the requesting client's status/history.
6. On a download click, Tornado sends `POST /internal/exports/:job/download-ticket`, containing the trusted client context and `part_id`. Node checks tenant ownership, completed/available part, expiry and actual file before issuing a signed ticket.
7. Tornado returns `https://exports.edugorilla.org/api/v1/download/TICKET` to that admin's browser. Node checks the ticket and database/storage again; Nginx sends the ZIP. The internal token/HMAC never reach the browser.
8. The cleanup timer runs periodically, revokes expired artifacts in the database and removes only validated job directories; history remains available.

| Component | Why this approach |
|---|---|
| Tornado integration | Existing application remains the source of login, tenant and feature authorization |
| `config.js`, `auth.js`, `app.js` | Validated settings, raw-body HMAC, replay protection, narrow internal API and signed download authority |
| `repositories.js`, `db.js` | Durable ownership/state, retry receipts and single-active-client constraint |
| `queue.js`, `worker.js` | Bounded work outside HTTP requests; database reconciliation repairs queue handoff gaps |
| `dropbox.js` | Refresh-token authentication, source metadata checks, bounded streaming and retries |
| `storage.js`, `paths.js` | Correct filesystem UUID, no symlink escape, safe file access and free-space checks |
| `packaging.js` | ZIP64 parts within the configured limit without loading entire exports into RAM |
| Nginx | TLS, source-IP restrictions and efficient authorized file/Range delivery |
| systemd units | Unprivileged processes, restart/boot handling, mount ordering and memory limits |
| `cleanup.js` and timer | Expiry enforcement with job locking and validated deletion targets |
| `log.js` | Operational events without exposing credentials or bearer URLs |
| `scripts/reassemble.py` | User-side reconstruction for files/structured artifacts split across ZIP parts |

### Access rules

| Actor / operation | Authority |
|---|---|
| Linux administrator | Key-based SSH from approved admin source; sudo maintenance |
| `exportsrv` process | Read root-owned code/secrets; write only designated data/log areas under systemd policy |
| Nginx `www-data` | Read export files through `export-download`; no service-secret access or export writes |
| Production/development Tornado | Allowed source IP **and** Bearer token **and** valid HMAC/timestamp/nonce |
| WL admin create/status/ticket | Tornado login, approved role/feature and trusted tenant context; Node enforces job tenant ownership |
| Client browser download | Valid short-lived ticket for one client/job/part; no internal API credentials |
| Other Internet sources | No internal operations, no direct file directory listing, no public health/status routes |

Directories under `/data/exports` are owned by `exportsrv:export-download`, typically mode 2750, and files 0640 under the service's umask. Code stays root-owned; secrets are root:`export-config` 0640. Do not fix permissions with `chmod 777`, or add `www-data` to `export-config`.

**Specific-client access has two distinct checks:** tenant A cannot ask the backend for tenant B's part; the ticket itself is signed for one tenant/job/part. However, the ticket is a **bearer link**: anyone receiving a copied valid link can download that same part until expiry. It is neither single-use nor bound to browser login/IP. If your requirement is that a copied link must be unusable by another person, that requires an additional authenticated download/session design; the current code does not provide it. Do not describe the existing links as unshareable.

A ticket expiring after 120 seconds does not interrupt an already-authorized download stream. A new request or Range resume after expiry needs a fresh ticket; the admin can click the part again. Export retention (72 hours by default) is separate from link lifetime. Do not cache, email permanently, or log ticket URLs.

## 13. Verify a real export before rollout

- Check `/data` UUID/type/target, filesystem permissions and capacity under the service account.
- Verify DB password authentication, Redis password/memory policy, schema contract, local `/ready`, and only intended listener addresses.
- Verify signed status from **both** backend environments; an unapproved network gets 403 and an allowed network without credentials gets 401.
- Create a small approved staging-client export through the real WL admin dashboard. Check manifest transfer, worker progression, Dropbox access and the final part.
- Download that ZIP and independently inspect its contents. Also test a structured dataset and a multi-part export on controlled staging data when relevant.
- With a fresh ticket, verify HEAD and Range (`206`) through **Nginx**, not the Node loopback port:

```bash
read -r -s -p 'Fresh download URL: ' EXPORT_TEST_URL
printf '\n'
curl --head --silent --show-error "$EXPORT_TEST_URL"
curl --silent --show-error --range 0-1023 --dump-header - --output /dev/null "$EXPORT_TEST_URL"
unset EXPORT_TEST_URL
```

- Tenant B requesting tenant A's part must fail. Anonymous/unauthorized dashboard access must fail. Invalid/expired ticket requests must fail; direct `/__protected_exports/...` must be 404.
- Confirm duplicate create/transfer retries do not produce duplicate active jobs; a second active export for the same client is rejected.
- On staging, verify cleanup expiry and disk recovery; do not shorten production TTL or manually run destructive cleanup just to test it.
- Reboot during a planned window, then recheck the mounted UUID, PostgreSQL export cluster, Redis, Nginx, services/timer, `/ready` and signed status. This proves boot ordering, not just the initial interactive startup.

Incomplete Tornado manifest transfers are not automatically resumed after its process restarts. Their reservation expires after 30 minutes and cleanup releases it; worker reconciliation resumes durable queued processing. Test restart behavior against approved staging jobs, and avoid restarting Tornado during manifest submission.

## 14. Routine operations and troubleshooting

```bash
sudo systemctl status export-api export-worker export-cleanup.timer --no-pager
sudo journalctl -u export-api -u export-worker -u export-cleanup.service -n 100 --no-pager
sudo systemctl list-timers export-cleanup.timer certbot.timer
findmnt -T /data/exports -o TARGET,FSTYPE,UUID
df -h / /data
pg_lsclusters
redis-cli --askpass INFO memory
sudo nginx -t
```

| Symptom | Check |
|---|---|
| DNS/HTTPS unreachable | New A record, provider/UFW rules, certificate, Nginx listeners; no stale AAAA |
| Internal 403 | Actual outgoing IP and active Nginx `/internal/` allow rules |
| Internal 401/409 | Matching keys, raw-body signature, fresh nonce, UTC clock; 409 may also be an active-job conflict |
| Internal 503 | Logs, schema/role permissions, DB/Redis/mount; `/ready` alone is not a schema test |
| Nginx 502 | Node API process/listener and startup failure |
| Disk check rejects | Verified UUID/ext4 mount, available bytes, realistic source/reserve limits, retained exports |
| Dropbox fails | Account/app scope/source permissions, refresh token, source metadata and rate limits |
| Ticket 403 / part 404 | Expired/invalid ticket, wrong tenant/part, retention expiry or missing file |
| Download stalls after resume | Fresh ticket needed; confirm Range against Nginx and client limits |
| Redis rejects writes | Memory cap reached; inspect retained jobs, capacity and memory policy without evicting replay/queue data |

Back up the export database and protected configuration through your normal encrypted backup process. A PostgreSQL backup of historical metadata is not an artifact backup; exports are intentionally temporary. Monitor free space, database/WAL growth, Redis memory, worker heartbeat, failed jobs and certificate renewal. Keep security updates enabled and schedule reboots.

For code updates: stop new submissions, let active manifest transfers/jobs finish, stop the API/worker/timer, back up configuration/database, deploy a reviewed version and locked dependencies, then validate and restart. Do not overwrite live processing code mid-export or apply schema changes automatically.

## 15. Can production/development use the IP without a domain?

**Yes, both can.** This implementation accepts an HTTPS IP origin, but production must use a trusted certificate valid for that IP and automated renewal; [Let's Encrypt now issues short-lived IP certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability). Development can also use verified HTTPS to the IP; an SSH tunnel supports local API diagnostics, while the existing Tornado client still requires HTTPS. The domain is the simpler deployment covered above.

## Completion boundary

This guide and template are local deliverables. Linux storage provisioning, package installation, certificate issuance, real source IP rules, schema compatibility, live Nginx syntax, Dropbox access and end-to-end exports must be verified on the replacement machine using the checks above. No migration or remote-server operation has been executed as part of writing this guide.
