# Continue setup on export-01 from your current checkpoint

This continuation starts after the OS upgrade, Asia/Kolkata timezone, `export-01` hostname, `exportadmin` sudo account, Windows SSH public key, and SSH configuration you reported. It reuses your existing non-login `exportsrv` user and its `/opt/export-service` home.

No server commands have been executed from this chat. No application migration has been run. Keep the export API, worker and cleanup timer disabled until the separate export schema step is explicitly authorized and completed.

Your existing storage stays:

```text
4 TB NVMe -> ubuntu-vg
  ubuntu-lv (100 GB) -> /             OS, code, Redis, system logs
  data-lv (3.4 TB)  -> /data
    /data/exports                    temporary sources and ZIP parts
    /data/export-postgres            independent export PostgreSQL cluster
```

Creating `/data/export-postgres` adds a directory on your current data filesystem; it does not create/change an LV, partition or filesystem. The separate database is placed here because Users/Test Series transfer chunks and PostgreSQL WAL can grow beyond the OS disk budget.

## 1. Confirm the new SSH login before continuing

Keep your current SSH session open. In a second Windows PowerShell window:

```powershell
ssh -o PreferredAuthentications=publickey -o PasswordAuthentication=no exportadmin@YOUR_SERVER_IP
```

Use the same host/address and private key you already configured. If the key has a non-default filename, add `-i "C:\PATH\TO\YOUR_PRIVATE_KEY" -o IdentitiesOnly=yes`.

In the new Linux session:

```bash
whoami
sudo -v
sudo sshd -T | awk '/^(port|permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication|allowusers) /'
```

Expected: `exportadmin`, sudo works, root login `no`, password/keyboard-interactive authentication `no`, public-key authentication `yes`, and both intended users allowed. Check the effective values: OpenSSH uses the first value for most directives, so an earlier snippet can affect your `50-export-server.conf`. See [Ubuntu's OpenSSH documentation](https://ubuntu.com/server/docs/how-to/security/openssh-server/).

If these differ, inspect existing snippets while retaining your working session/console; do not blindly disable an existing authentication path. You already ran `sshd -t`; repeat that validation before reloading after any correction.

Change the admin password you disclosed in chat. SSH password authentication being disabled does not remove the password used by sudo:

```bash
passwd
```

Do not share the replacement password, private SSH key or service tokens here.

## 2. Verify Ubuntu, mounted storage and the existing service user

Run on Linux:

```bash
cat /etc/os-release
hostnamectl
timedatectl status
id exportsrv
getent passwd exportsrv
lsblk -o NAME,SIZE,FSTYPE,UUID,MOUNTPOINTS
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
df -h / /data
```

`/data` must be the 3.4 TB data LV, mounted as ext4. It must not resolve to the 100 GB root LV. Earlier configuration specified UUID `3502f91a-34d7-41b3-b177-c013fadad13e`; verify the actual UUID and use that exact value in the export environment. Do not format, resize, recreate or move either existing LV.

Verify `/etc/fstab` already contains the intended `/data` UUID mount. Preserve unrelated entries. The service mount check requires the data volume to be mounted at `/data`, not a different mount point.

## 3. Install the missing application prerequisites

Your existing packages do not yet include the application stack. Install distribution-supported PostgreSQL and detect its installed major version below; this avoids assuming you installed Ubuntu 24.04 rather than another Ubuntu release.

```bash
sudo apt install -y xz-utils openssl python3 rsync util-linux \
  nginx certbot postgresql postgresql-client redis-server
```

Keep hostname `export-01` and timezone `Asia/Kolkata`. Do not recreate `exportadmin` or `exportsrv`.

Create the two purpose-specific groups, reusing the existing service user:

```bash
sudo groupadd --force --system export-download
sudo groupadd --force --system export-config
sudo usermod -aG export-download,export-config exportsrv
sudo usermod -aG export-download www-data
```

`export-download` allows Nginx read-only access to ZIPs. `export-config` allows only the service user to read credentials; do not add `www-data` to it. Preserve `exportsrv`'s existing primary group. The supplied systemd units explicitly use `Group=export-download` and supplementary membership provides configuration access.

Once the `/data` mount checks are correct:

```bash
sudo install -d -o exportsrv -g export-download -m 2750 /data/exports
sudo install -d -o exportsrv -g export-download -m 2750 /var/log/export-service
sudo install -d -o root -g export-config -m 0750 /etc/export-service
sudo install -d -o root -g root -m 0755 /opt/export-service
id exportsrv
ls -ld /data/exports /var/log/export-service /etc/export-service /opt/export-service
```

The code directory is root-owned; `exportsrv` writes only data/log locations. New export files inherit the download group with `0640` permissions; directories use `2750`. Nginx gets no write permission.

## 4. Install verified Node 24 LTS

The delivered project requires Node major 24. Install from the [official Node release archive](https://nodejs.org/download/release/latest-v24.x/), verifying the selected archive's checksum. Run this block as `exportadmin`:

```bash
(
  set -e
  mkdir -p "$HOME/export-bootstrap"
  cd "$HOME/export-bootstrap"
  curl --fail --show-error --location https://nodejs.org/dist/index.json -o node-index.json
  EXPORT_NODE_VERSION=$(python3 -c 'import json; print(next(x["version"] for x in json.load(open("node-index.json")) if x["version"].startswith("v24.") and x["lts"]))')
  case "$(uname -m)" in
    x86_64) EXPORT_NODE_ARCH=x64 ;;
    aarch64) EXPORT_NODE_ARCH=arm64 ;;
    *) echo 'Unsupported CPU architecture'; exit 1 ;;
  esac
  EXPORT_NODE_ARCHIVE="node-${EXPORT_NODE_VERSION}-linux-${EXPORT_NODE_ARCH}.tar.xz"
  curl --fail --show-error --location "https://nodejs.org/dist/${EXPORT_NODE_VERSION}/${EXPORT_NODE_ARCHIVE}" -o "$EXPORT_NODE_ARCHIVE"
  curl --fail --show-error --location "https://nodejs.org/dist/${EXPORT_NODE_VERSION}/SHASUMS256.txt" -o SHASUMS256.txt
  awk -v name="$EXPORT_NODE_ARCHIVE" '$2 == name {print}' SHASUMS256.txt > selected.sha256
  test -s selected.sha256
  sha256sum --check selected.sha256
  sudo install -d -o root -g root -m 0755 /opt/node-versions
  sudo tar -xJf "$EXPORT_NODE_ARCHIVE" -C /opt/node-versions
  sudo ln -sfn "/opt/node-versions/node-${EXPORT_NODE_VERSION}-linux-${EXPORT_NODE_ARCH}" /opt/node
  /opt/node/bin/node --version
  /opt/node/bin/npm --version
)
```

The checksum must say OK and Node must report `v24.*`. The scoped subshell stops on errors without changing your interactive shell settings. Service units use `/opt/node/bin/node`; no global npm packages or PM2 are needed.

## 5. Verify the existing PostgreSQL cluster and prepare its empty database

First inventory any existing clusters:

```bash
pg_lsclusters
ls -1 /usr/lib/postgresql
```

Your output confirms PostgreSQL 18 on Ubuntu 26.04, cluster `export`, port 5443. It is already online with the correct data directory. Reuse it. Configure its mount dependency if you have not already done so:

```bash
EXPORT_PG_MAJOR=18
sudo install -d "/etc/systemd/system/postgresql@${EXPORT_PG_MAJOR}-export.service.d"
sudoedit "/etc/systemd/system/postgresql@${EXPORT_PG_MAJOR}-export.service.d/export-mount.conf"
```

For your server, use `EXPORT_PG_MAJOR=18`. Keep the existing `18/export` cluster and `/data/export-postgres` directory.

Paste into the mount drop-in:

```ini
[Unit]
RequiresMountsFor=/data/export-postgres
```

Verify the export cluster's configuration:

```bash
sudoedit "/etc/postgresql/${EXPORT_PG_MAJOR}/export/postgresql.conf"
```

Set the existing active values (avoid leaving conflicting duplicate lines):

```conf
listen_addresses = '127.0.0.1'
port = 5443
password_encryption = 'scram-sha-256'
```

Edit its HBA file:

```bash
sudoedit "/etc/postgresql/${EXPORT_PG_MAJOR}/export/pg_hba.conf"
```

Keep the `local all postgres peer` administrative entry. Before any more-general matching host entry, place the export connection rule:

```conf
host    exports    exportsrv    127.0.0.1/32    scram-sha-256
```

PostgreSQL uses the first matching HBA record. Confirm no external network rule/listener is being added. See [PostgreSQL's HBA documentation](https://www.postgresql.org/docs/current/auth-pg-hba-conf.html).

Reload systemd after creating the mount drop-in, then inspect the existing database/role:

```bash
sudo systemctl daemon-reload
sudo -u postgres psql -p 5443 -d postgres -c "\du exportsrv" -c "\l exports"
```

If either is missing, connect interactively before running only the relevant CREATE statements below:

```bash
sudo -u postgres psql -p 5443 -d postgres
```

At the interactive psql prompt, create the service role and **empty** independent database:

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

Use a long unique password; enter it at `\password`, not as a logged shell command. If the role/database already exists, inspect it instead of rerunning CREATE. This creates no application export tables, and does not touch Tornado's database. **Do not run `scripts/migrate.js` or `001_initial.sql`.**

Validate the new cluster using administrative authentication:

```bash
pg_lsclusters
sudo -u postgres psql -p 5443 -d exports -c 'SHOW data_directory;'
sudo -u postgres psql -p 5443 -d exports -c 'SHOW listen_addresses;'
sudo -u postgres psql -p 5443 -d exports -c '\dt'
```

Expected: cluster `export`, port 5443, data directory `/data/export-postgres`, loopback listener, and no export application tables yet.

## 6. Configure private Redis

Edit the active settings in:

```bash
sudoedit /etc/redis/redis.conf
```

Use:

```conf
bind 127.0.0.1 ::1
protected-mode yes
appendonly yes
appendfsync everysec
maxmemory 2gb
maxmemory-policy noeviction
```

The 2 GiB example requires sufficient system RAM for PostgreSQL, API, worker and OS too. Adjust to the server's actual RAM budget; always keep `noeviction`.

Configure a unique long `requirepass` privately in the same file. You can generate one with `openssl rand -hex 32` in your private operator terminal; keep it out of this chat and shared logs. The service URL will be `redis://:<that-password>@127.0.0.1:6379/2`.

```bash
sudo systemctl restart redis-server
sudo systemctl enable redis-server
redis-cli --askpass PING
```

Enter the Redis password at the private prompt. Expected: PONG. Avoid passwords in command-line arguments.

## 7. Transfer the prepared service from Windows

These PowerShell commands run on your Windows machine. They include the migration source file for review but do not execute it. Replace the SSH target with the server address you already use:

```powershell
$exportRepo = 'D:\VKY\Projects\shaman'
$exportArchive = Join-Path $env:TEMP 'shaman-export-service.tar.gz'
tar.exe -czf $exportArchive `
  --exclude=export-service/node_modules `
  --exclude=export-service/.npm-cache `
  --exclude=export-service/.env `
  --exclude='*/__pycache__' `
  -C $exportRepo export-service
if ($LASTEXITCODE -ne 0) { throw 'Archive creation failed' }
scp $exportArchive exportadmin@YOUR_SERVER_IP:/home/exportadmin/
```

On Linux, stage as the admin account, inspect contents, then copy code into the root-owned application directory:

```bash
tar -tzf "$HOME/shaman-export-service.tar.gz"
mkdir -p "$HOME/export-release"
tar -xzf "$HOME/shaman-export-service.tar.gz" -C "$HOME/export-release"
sudo rsync -av "$HOME/export-release/export-service/" /opt/export-service/
sudo chown -R root:root /opt/export-service
cd /opt/export-service
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm ci --omit=dev --ignore-scripts
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm audit --omit=dev --audit-level=high
env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
```

The Linux destination must contain `package.json`, `package-lock.json`, `src/`, `scripts/`, `migrations/`, `systemd/`, and `nginx/` directly inside `/opt/export-service`, rather than an additional nested `export-service` folder. `npm test` performs no database migration; do not run `npm run migrate`, `npm run test:integration`, or the staging acceptance script at this checkpoint.

The ZIP64 test uses Python 3 to independently inspect generated archives. Current source selects `python3` on Linux and `python` on Windows, with an optional `PYTHON` executable override. If an older release fails with `Error: spawn python ENOENT`, confirm `python3 --version`, then apply this test-only correction and rerun:

```bash
sudo sed -i "s/execute('python',/execute(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),/" /opt/export-service/test/packaging.test.js
cd /opt/export-service
env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
```

An `ENOENT` at this subprocess step means the archive verifier's executable could not be found. It does not establish a ZIP generation defect. Dependency deprecation warnings and an npm update notice do not cause this failure; keep the locked dependencies while resolving the interpreter command.

## 8. Prepare the protected environment

Copy the sample only if a protected environment file has not already been configured:

```bash
sudo cp /opt/export-service/.env.example /etc/export-service/export.env
sudo chown root:export-config /etc/export-service/export.env
sudo chmod 0640 /etc/export-service/export.env
```

On initial setup only, generate three separate secrets directly into this protected file:

```bash
sudo python3 - <<'PY'
from pathlib import Path
import secrets
p = Path('/etc/export-service/export.env')
keys = {'INTERNAL_TOKEN', 'HMAC_SECRET', 'TICKET_SECRET'}
lines = p.read_text().splitlines()
for i, line in enumerate(lines):
    key, separator, value = line.partition('=')
    if separator and key in keys:
        if not value.startswith('REPLACE'):
            raise SystemExit('Refusing to overwrite configured signing secrets')
        lines[i] = key + '=' + secrets.token_hex(32)
p.write_text('\n'.join(lines) + '\n')
p.chmod(0o640)
PY
sudoedit /etc/export-service/export.env
```

Fill these privately:

```dotenv
DATABASE_URL=postgresql://exportsrv:YOUR_DB_PASSWORD@127.0.0.1:5443/exports
REDIS_URL=redis://:YOUR_REDIS_PASSWORD@127.0.0.1:6379/2
PUBLIC_URL=https://YOUR_EXPORT_DOMAIN
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=YOUR_VERIFIED_DATA_UUID
DROPBOX_APP_KEY=YOUR_DROPBOX_APP_KEY
DROPBOX_APP_SECRET=YOUR_DROPBOX_APP_SECRET
DROPBOX_REFRESH_TOKEN=YOUR_DROPBOX_REFRESH_TOKEN
```

URL-encode passwords if they contain URL-reserved characters; long hex passwords avoid that issue. The generated bearer/HMAC values will later be copied through your secret manager to Tornado's `EXPORT_INTERNAL_TOKEN` and `EXPORT_HMAC_SECRET`. The ticket secret stays only on this server.

Retain:

```dotenv
MAX_EXPORT_WORKERS=1
DROPBOX_CONCURRENCY=3
MAX_PART_BYTES=53687091200
DISK_RESERVE_BYTES=214748364800
```

Check permissions without printing contents:

```bash
sudo -u exportsrv test -r /etc/export-service/export.env && echo 'Service can read configuration'
sudo -u www-data test ! -r /etc/export-service/export.env && echo 'Nginx cannot read credentials'
sudo -u www-data test ! -w /data/exports && echo 'Nginx cannot write exports'
```

## 9. Next checkpoint: HTTPS, migration authorization and activation

For the confirmed hostname **exports.edugorilla.org** on **Cloudflare**, follow [the domain and activation continuation](export-domain-and-activation.md). It covers the DNS-only record, public-IP/router requirements, Nginx, Let's Encrypt, matching environment origins, and the read-only schema checkpoint. DNS/HTTPS setup does not execute a migration.

At this point the source and infrastructure can be ready, but exports cannot work without their database tables. Keep these service units/timer unstarted while the migration is deferred. Do not run the migration-based integration test either.

The next inputs are your export HTTPS domain and Tornado's fixed public egress IP or VPN address. The supplied [complete deployment guide](wl-admin-export-production-guide.md), sections 9 and 11–15, has the Dropbox OAuth, ACME certificate bootstrap, Nginx, systemd, Tornado environment and acceptance instructions. Use it once these values are known; retain hostname `export-01` and the existing accounts.

Final activation order after those site-specific values are configured:

1. Validate domain/DNS/NAT routing, TLS and the fixed-source restriction on `/internal/`.
2. Resolve the deferred schema step separately; no script creates tables on startup.
3. Install/enable API and worker units, verify their `/data` mount dependency and local readiness.
4. Configure Tornado's internal/public origins and shared bearer/HMAC values through the secret manager.
5. Run one approved staging tenant's real export, obtain a fresh per-part ticket through Tornado, and verify HEAD plus Range/206 through Nginx.
6. Enable normal expiry cleanup only after verifying its mounted UUID, paths and retention behavior.

UFW/fail2ban installation does not establish the final network policy. Review current SSH port, management IP and console access before changing firewall rules. The required final policy exposes public HTTPS downloads, restricts SSH management, and keeps 3100, 5443 and 6379 private. Do not enable/reset UFW blindly during this checkpoint.

Useful non-secret checkpoint outputs to share:

```bash
cat /etc/os-release
id exportsrv
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
df -h / /data
free -h
/opt/node/bin/node --version
pg_lsclusters
sudo ss -lntp
```

Do not share `/etc/export-service/export.env`, Redis passwords, database passwords, Dropbox tokens, private SSH keys or signed download tickets.
