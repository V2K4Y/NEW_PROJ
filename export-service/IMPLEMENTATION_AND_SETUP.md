# Export service: implementation, remote setup, and verification

**Replacement server, 9 October 2026:** use [FRESH_SERVER_SETUP.md](FRESH_SERVER_SETUP.md) and [the public-443 Nginx configuration](nginx/exports-public-443.conf) for the current deployment. The old public IP, PostgreSQL version, filesystem UUID and public-port-445 topology below belong to the discarded server. Component explanations remain useful, but do not apply its old deployment commands to the replacement server.

Updated **8 October 2026**. This is the main handover guide for the files in this folder. After copying the folder, this guide lives at `/opt/export-service/IMPLEMENTATION_AND_SETUP.md` on Ubuntu. Commands identify whether they run on Windows, the export server, or the Tornado server.

The service receives authorized export requests from Tornado, prepares files on the in-house server, and gives the authenticated admin a short-lived download link for each ZIP part. Tornado remains responsible for user login, role checks, tenant selection, feature permissions, and reading the live application's database.

**Migration execution remains deferred.** Nothing in the normal API/worker startup applies migrations. This guide does not run or instruct you to execute a migration file. A compatible export database schema is nevertheless required before the application can work. An empty PostgreSQL database, a green `/health`, and a valid HTTPS certificate are not proof of a working export system.

Reading order: [flow](#2-how-one-export-proceeds), [design choices](#3-why-these-approaches-were-chosen), [component map](#4-file-by-file-component-map), [remote preparation](#6-remote-preparation-verify-before-copying-or-starting), [database gate](#13-required-database-schema-stop-before-application-startup-if-absent), [startup](#14-validate-configuration-and-start-apiworker), [Tornado communication test](#16-signed-communication-test-from-the-tornado-machine), [complete-export verification](#18-prove-one-complete-export-before-general-rollout), [troubleshooting](#20-troubleshooting-by-failure-layer).

## 1. Your deployment and the network path

| Item | Value for this deployment |
|---|---|
| Public IPv4 | `124.123.79.84` |
| Public export origin | `https://exports.edugorilla.org:445` |
| DNS provider | Cloudflare; export A record uses **DNS only** |
| Router HTTP mapping | Public TCP **81** -> export server private TCP **80** |
| Router HTTPS mapping | Public TCP **445** -> export server private TCP **443** |
| Other project | Keeps the existing public 80/443 mappings to its own server |
| Nginx listeners on the export server | Private 80/443; do not change these to 81/445 |
| Node API listener | `127.0.0.1:3100` |
| Export PostgreSQL | Version 18, cluster `export`, `127.0.0.1:5443`, database `exports` |
| PostgreSQL files | `/data/export-postgres` |
| Redis | `127.0.0.1:6379`, logical database 2 in the supplied URL |
| Application code / runtime | `/opt/export-service` / `/opt/node/bin/node` (Node 24) |
| Environment | `/etc/export-service/export.env` |
| Export storage | `/data/exports`, on the verified ext4 `/data` mount |
| Linux service account | Existing `exportsrv` |

```text
Authenticated WL Admin browser
  -> Tornado /wl_admin/content_export
     -> Tornado selects tenant, role, enabled dataset, and source rows
     -> HTTPS POST exports.edugorilla.org:445/internal/exports/...
        -> 124.123.79.84:445 -> router -> export server private :443
        -> Nginx source-IP restriction -> Node 127.0.0.1:3100
           -> PostgreSQL export records + BullMQ/Redis scheduling
           -> separate worker -> Dropbox -> /data/exports -> ZIP parts

Browser clicks one part's download button
  -> Tornado requests a signed part ticket from Node
  -> browser GET https://exports.edugorilla.org:445/api/v1/download/TICKET
  -> Node checks signature, tenant, part, expiry, mount, and file
  -> X-Accel-Redirect -> Nginx's internal file location -> ZIP bytes
```

Every public export URL needs **`:445`**. DNS cannot carry the port. A URL without it uses public 443 and reaches the first project's server. Cloudflare's ordinary HTTP proxy does not support 81/445, so this route gets DNS resolution but not Cloudflare proxy/WAF protection. Some client networks restrict nonstandard ports: include those networks in your rollout test. [Cloudflare supported ports](https://developers.cloudflare.com/fundamentals/reference/network-ports/).

## 2. How one export proceeds

1. The browser refreshes feature permissions and requests status through Tornado. It never submits a trusted tenant ID or calls the private Node API directly.
2. Tornado obtains tenant/user/role from `BaseHandler`, checks roles 0-5 and enabled datasets, and creates a UUID request ID. Feature rules come from the server, not the selector alone.
3. A signed `/create` request reserves a PostgreSQL job in `manifest_building`. A database constraint permits one active export per tenant. A duplicate create retry returns the same reservation; a different create while active returns the existing job.
4. The browser request returns after reservation. A Tornado background callback reads the source rows using a read-only repeatable-read transaction. Media metadata goes in batches of 50. Users/test data becomes ordered UTF-8 NDJSON byte fragments, at most 128 KiB decoded per transfer chunk.
5. Node commits each chunk and its SHA-256 receipt together. Retrying an identical sequence does not insert another copy; conflicting content is rejected. `/finalize` requires the expected chunk count and changes the job to `queued` before attempting Redis enqueue.
6. The worker verifies storage, obtains PostgreSQL locks, resolves exact Dropbox sizes/revisions, and checks space for source files plus archives and reserve. It downloads at most three files concurrently by default. A download goes to `.part`, is size-checked and fsynced, then atomically renamed.
7. The worker creates store-mode ZIP64 archives, each at most 50 GiB by default. Normal files stay together. A source larger than one archive's capacity becomes ordered media segments. Each archive has its own README and per-file metadata.
8. Completed parts are marked ready only after finalization and rename. The job becomes `completed` or `completed_with_warnings`; if every nonempty source is unavailable, it fails instead. Progress is an approximate file-count phase indicator, not an exact time estimate.
9. Tornado polls status; the browser polls every 10 seconds while active, pauses when hidden, and stops in terminal states. A fresh per-part ticket is issued only when a permitted admin clicks download.
10. The timer removes expired artifacts after checking mount, paths, expiry, and the same per-job lock as the worker. It revokes database availability before deleting files.

States:

```text
manifest_building -> queued -> downloading -> packaging -> completed
                                                      -> completed_with_warnings
Any applicable failure -> failed
Expired retention -> expired (cleanup revokes and removes artifacts)
```

Manifest reservations initially expire after 30 minutes; each accepted chunk refreshes that deadline. Finalization sets the processing retention window, and completion resets the default 72-hour availability window. A part ticket lasts 120 seconds by default. Tickets are not one-use links and are not permanent 72-hour URLs: a new request after ticket expiry needs a fresh ticket. The job/part must still be available in PostgreSQL for the ticket to work.

## 3. Why these approaches were chosen

| Decision | Reason and practical consequence |
|---|---|
| Separate API and worker processes | Large downloads/ZIP work do not run inside Tornado's browser request or the Node HTTP request. The API and worker can restart independently. |
| Separate export PostgreSQL | Durable job history, constraints, counters, and tenant ownership do not modify the live Shaman schema. Keeping it on `/data` avoids filling the 100 GB root volume with manifests/WAL. |
| BullMQ plus a PostgreSQL queued-state outbox | Redis provides scheduling, stalled-job handling and retries; PostgreSQL records jobs first. Worker reconciliation can restore schedulable jobs if queue handoff fails. |
| One global export worker, three source streams | Keeps disk reservation and resource use conservative on one machine. Current configuration rejects worker counts above one. |
| Bounded batches and streams | Files and datasets are not buffered as one huge in-memory object. Queue payloads contain an export ID, not videos or ZIP bytes. |
| Stable request UUID plus fresh nonce per retry | Stable IDs deduplicate work. Timestamp/nonces stop replay of a signed request. Reusing a complete signed HTTP request is rejected. |
| Bearer secret, independent HMAC secret, and source-IP restriction | Possession of one secret alone is insufficient for a valid internal request; the allowed network source adds another boundary. HMAC signs the exact raw request bytes. |
| Mount UUID and path verification | A missing `/data` mount cannot silently redirect multi-terabyte writes/deletions onto the root filesystem. UUID, `/data` target, ext4, and symlink checks are enforced. |
| ZIP64, store mode, independent parts | ZIP64 handles large sizes/counts. Store mode avoids spending CPU recompressing video/PDF content. Independent ZIPs are easier to download/extract than one split ZIP requiring all volumes to open. |
| Nginx file serving after Node authorization | Nginx handles the large byte transfer, Content-Length, HEAD, and Range/resume. The file alias remains inaccessible by a direct public URL. |
| Short-lived signed part tickets | The browser receives a credential bound to tenant/export/part, not Dropbox credentials or a public directory path. PostgreSQL expiry is checked again at download. |
| systemd instead of PM2/global npm processes | Runs the code as the dedicated account, loads the protected environment, restarts failures, requires mounted storage, limits resources, and sends logs to the journal. |

BullMQ needs `noeviction`; arbitrary key eviction can break queues. Redis AOF persistence complements the PostgreSQL recovery path. [BullMQ production guidance](https://docs.bullmq.io/guide/going-to-production). Nginx's protected serving mechanism is documented in [the internal location reference](https://nginx.org/en/docs/http/ngx_http_core_module.html#internal).

## 4. File-by-file component map

| File/component | Responsibility |
|---|---|
| `package.json` | Node 24 requirement, runtime dependencies, API/worker/cleanup/test scripts. `npm start` starts the API only, not the worker. |
| `package-lock.json` | Reproducible dependency resolution for `npm ci`; copy it with the release. |
| `.env.example` | Placeholder configuration reference. It is not automatically loaded by the application. |
| `.gitignore` | Excludes local secrets/dependencies from source control. |
| `src/config.js` | Validates origins, secrets, paths, worker limits, request bounds, and required credentials. Freezes the resulting configuration. |
| `src/server.js` | API entry point: loads configuration, creates clients/repositories, listens on loopback, and closes resources on shutdown. |
| `src/app.js` | Fastify routes, bounded raw JSON parsing, internal authentication hooks, status/create/chunks/finalize/tickets, local health/readiness, download authorization. |
| `src/auth.js` | Constant-time comparisons, HMAC validation, five-minute timestamp window, Redis nonce replay protection, role/identity validation, signed tickets and previous-key rotation. |
| `src/db.js` | PostgreSQL pool (maximum 10 connections) and BEGIN/COMMIT/ROLLBACK helper. Connection and query timeouts prevent indefinite database waits. |
| `src/repositories.js` | Tenant-filtered SQL, active-export reservation, chunk receipts, progress/history, part ownership, counters, expiry, bounded file pagination. |
| `src/queue.js` | `content-exports` BullMQ queue, stable job IDs, four job attempts with exponential backoff, queue reconciliation from PostgreSQL in pages of 500. |
| `src/worker.js` | Singleton/per-job PostgreSQL locks, bounded source tasks, storage checks, downloading, packaging, completion/error state, heartbeat/reconciliation every 30 seconds. |
| `src/dropbox.js` | Official SDK refresh-token authentication, metadata/revision checks, temporary source links, streamed Undici downloads, pacing (about five SDK calls/sec), Retry-After-aware retries. |
| `src/storage.js` | `findmnt` verification, exact integer disk-space/reserve checks, authorization of a local artifact path. |
| `src/paths.js` | Sanitized names, tenant/job-derived directories, traversal rejection, containment and symlink checks. |
| `src/packaging.js` | Sequential streaming ZIP64 entries, source segmentation, part-size cap, metadata/README entries, SHA-256, atomic archive publication. |
| `src/log.js` | Pino log level/redaction and sanitized errors. Node does not log signed URLs, request bodies, or full credential headers. |
| `src/cleanup.js` | Expiry revocation and mounted/contained artifact deletion in batches of 100, protected against racing an active worker. Releases structured artifact bytes/receipts while retaining history rows. |
| `migrations/001_initial.sql` | Authoritative schema reference for the four export tables and constraints. **Execution is deferred.** |
| `scripts/migrate.js` | Explicit schema execution helper. **Do not run it during this setup.** No startup process calls it. |
| `scripts/reassemble.py` | After extraction, joins ordered oversized-media segments and NDJSON fragments as bytes; rejects missing/duplicate segments and existing output. |
| `scripts/acceptance.js` | Opt-in synthetic staging export checking idempotency, tenant rejection, HEAD/Range and protected paths. Creates data; not a read-only diagnostic or an automatic production check. |
| `nginx/export-service.conf` | Generic standard-public-443 example. It is not the selected configuration for your router mappings. |
| `nginx/exports-port-445.conf` | Selected deployable template for this machine: private 80/443, public :445 redirect, protected alias, blocked internal API until the actual Tornado source is allowed. |
| `systemd/export-api.service` | Persistent API process, protected environment, mount dependency, journal logs, 2 GiB process memory ceiling. |
| `systemd/export-worker.service` | Persistent worker, graceful drain, mount dependency, singleton behavior, journal logs, 2 GiB process memory ceiling. |
| `systemd/export-cleanup.service` | One-shot expiry job, restricted paths/account, 512 MiB process ceiling. |
| `systemd/export-cleanup.timer` | Cleanup five minutes after boot, then every 15 minutes with up to 60 seconds of randomized delay. |
| `test/security.test.js` | Authentication, replay, identity, manifest/path validation tests. |
| `test/api.test.js` | Real Fastify route/auth/parser/ticket behavior with controlled dependencies. |
| `test/storage-streaming.test.js` | Mount/space checks, bounded downloads/pool, interrupted streams, retries and ZIP planning. |
| `test/packaging.test.js` | Real multipart ZIP64 generation independently inspected using Python 3. |
| `test/integration/repository.test.js` | Separate disposable-PostgreSQL integration checks. It applies schema in its test database; do not run while schema execution is deferred. |

Tornado integration lives in the Shaman checkout, outside this folder: `handlers/services/content_export.py` contains the source queries, signing client and bounded transfer; `handlers/wl_admin.py` contains the authenticated handler; `static/js/wl_admin/homepage.js` and `template/wl_admin/homepage.html` contain the admin interface. `app.py` retains `/wl_admin/content_export` as the browser boundary. These must be deployed on the **Tornado machine** as well as copying this service to Ubuntu.

## 5. What PostgreSQL, Redis and disk each hold

| Storage | Contents |
|---|---|
| `export_jobs` | Request/tenant/requester identity, dataset, state, counters, deadlines, attempts and sanitized error code. |
| `export_files` | Source identity/path/revision metadata, status/size, local path; bounded users/test artifact bytes. |
| `export_parts` | ZIP part IDs/numbers, local relative path, byte size, SHA-256 and expiry. |
| `export_chunks` | Sequence plus payload hash, making transfer retries idempotent. |
| Redis database 2 | BullMQ scheduling metadata, nonces, rate counters and worker heartbeat; not the media/ZIP contents. |
| `/data/exports` | Local source files, temporary `.part` files and finished ZIPs. Source files remain until expiry cleanup, so budget space for both copies. |

```text
/data/exports/
  CLIENT_ID/
    EXPORT_UUID/
      files/FILE_UUID
      parts/export-DATASET-EXPORT_UUID-part-00001.zip
      parts/export-DATASET-EXPORT_UUID-part-00002.zip
```

The data volume also contains PostgreSQL and its WAL. Default source cap 1.5 TiB does not reserve storage or promise capacity: live disk checks can reject earlier. Worker estimates approximately twice source size plus archive metadata and the 200 GiB reserve. The API/worker systemd RAM ceilings and Redis `maxmemory` are independent limits, not preallocated RAM.

## 6. Remote preparation: verify before copying or starting

Run on the **export Ubuntu server**:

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

Pass conditions: `/data` is the intended ext4 data volume, not `/`; Node reports `v24.*`; PostgreSQL `18/export` is online on 5443 with `/data/export-postgres`; only intended Nginx listeners are exposed. Keep existing users/LVs/clusters. Use the actual UUID from `findmnt`, not an unverified example.

Install missing prerequisites:

```bash
sudo apt update
sudo apt install -y ca-certificates curl xz-utils openssl python3 rsync util-linux \
  nginx certbot python3-certbot-dns-cloudflare dnsutils postgresql-client redis-server
```

If Node 24 is not already installed, use the official Node 24 release archive, verify its `SHASUMS256.txt`, install under `/opt/node-versions`, and point `/opt/node` at that version. Do not use an Ubuntu Node version outside major 24. Existing verified `/opt/node` is sufficient; no global npm packages or PM2 are required. [Official Node release directory](https://nodejs.org/download/release/latest-v24.x/).

Only if this runtime is absent, run as `exportadmin`:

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
)
```

The checksum must report OK. This does not install a different major or update existing service dependencies.

Create supporting groups without replacing the existing service user:

```bash
sudo groupadd --force --system export-download
sudo groupadd --force --system export-config
sudo usermod -aG export-download,export-config exportsrv
sudo usermod -aG export-download www-data
sudo install -d -o exportsrv -g export-download -m 2750 /data/exports
sudo install -d -o exportsrv -g export-download -m 2750 /var/log/export-service
sudo install -d -o root -g export-config -m 0750 /etc/export-service
sudo install -d -o root -g root -m 0755 /opt/export-service
```

Nginx needs read access to ZIPs, not configuration secrets or write access to exports. New source/ZIP files use mode 0640. After changing `www-data` group membership, restart Nginx at the activation checkpoint so its workers pick up that membership.

## 7. Copy the folder and install locked dependencies

On **Windows PowerShell**, replace `YOUR_WORKING_SSH_DESTINATION` with the SSH address/alias you already use:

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
scp $exportArchive exportadmin@YOUR_WORKING_SSH_DESTINATION:/home/exportadmin/
```

On the **export server**, initial installation:

```bash
tar -tzf "$HOME/shaman-export-service.tar.gz"
mkdir -p "$HOME/export-release"
tar -xzf "$HOME/shaman-export-service.tar.gz" -C "$HOME/export-release"
sudo rsync -av "$HOME/export-release/export-service/" /opt/export-service/
sudo chown -R root:root /opt/export-service
cd /opt/export-service
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm ci --omit=dev --ignore-scripts
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm audit --omit=dev --audit-level=high
python3 --version
env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
```

Expected: 18 unit tests pass; investigate audit failures rather than assuming an earlier zero-vulnerability result is still current. Deprecation/update notices alone do not cause the previous `spawn python ENOENT` failure. Current ZIP test uses `python3` on Linux; its optional `PYTHON` variable can select another Python 3 interpreter. No unit test executes a database migration.

The destination contains `package.json`, `src/`, `nginx/`, etc. directly under `/opt/export-service`, not a second nested `export-service` directory. The API does not automatically read a `.env` file from this directory; systemd loads `/etc/export-service/export.env` later.

For an update to already-running services, use the maintenance sequence in section 19 instead of replacing live code during active processing.

## 8. PostgreSQL and Redis checkpoint

Reuse PostgreSQL 18 `export`, port **5443**. Inspect:

```bash
sudo -u postgres psql -p 5443 -d postgres -c '\du exportsrv' -c '\l exports'
sudo -u postgres psql -p 5443 -d postgres \
  -c 'SHOW listen_addresses; SHOW port; SHOW password_encryption; SHOW data_directory;'
```

Expected: loopback listener, 5443, SCRAM-SHA-256, `/data/export-postgres`. The OS account and PostgreSQL role both named `exportsrv` are different identities. `DATABASE_URL` uses the PostgreSQL role password, not the SSH password. If the role/database is missing, have the database administrator provision the dedicated role/database before continuing; keep the live Shaman database separate.

For an empty dedicated database, the administrator can connect with `sudo -u postgres psql -p 5443 -d postgres` and use **only the relevant statements for missing objects**:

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

Enter the unique password at `\password`, not in a logged command. This provisions a role and empty database only; it creates no export application tables and does not resolve the schema gate in section 13. Do not rerun CREATE for objects that already exist.

The existing cluster should have this systemd mount drop-in at `/etc/systemd/system/postgresql@18-export.service.d/export-mount.conf`:

```ini
[Unit]
RequiresMountsFor=/data/export-postgres
```

Reload systemd after creating/updating the drop-in. Keep the HBA administrative peer entry; the first matching TCP rule for this service should require SCRAM:

```conf
host    exports    exportsrv    127.0.0.1/32    scram-sha-256
```

A port/listener change needs a planned cluster restart; an HBA-only change can be reloaded. Do not recreate or move the running cluster during this checkpoint.

Redis settings in `/etc/redis/redis.conf`:

```conf
bind 127.0.0.1 ::1
protected-mode yes
appendonly yes
appendfsync everysec
maxmemory-policy noeviction
requirepass YOUR_PRIVATE_REDIS_PASSWORD
# Example only: choose a budget from actual available server RAM.
maxmemory 2gb
```

Update active directives, avoiding conflicting duplicates. `maxmemory 2gb` limits Redis's accounted RAM; it is not the maximum ZIP size, and actual process memory can exceed it. Choose a budget leaving space for PostgreSQL, both Node processes and Ubuntu. At the limit, `noeviction` rejects memory-growing operations instead of discarding queue keys. Redis's configured budget and process limits are independent.

```bash
sudo systemctl restart redis-server
sudo systemctl enable redis-server
redis-cli --askpass PING
redis-cli --askpass CONFIG GET maxmemory-policy
redis-cli --askpass CONFIG GET maxmemory
```

Enter the Redis password privately. Expected: PONG and noeviction. `--askpass` prompts because you requested it; before configuring a password, plain `redis-cli PING` is the appropriate check. Do not expose PostgreSQL/Redis publicly.

## 9. Configure the protected environment

On the **export server**, copy only if the environment does not already exist:

```bash
if [ ! -f /etc/export-service/export.env ]; then
  sudo install -o root -g export-config -m 0640 \
    /opt/export-service/.env.example /etc/export-service/export.env
fi
sudoedit /etc/export-service/export.env
```

Set the following, using your private values and verified mount UUID:

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3100
DATABASE_URL=postgresql://exportsrv:YOUR_DB_PASSWORD@127.0.0.1:5443/exports
REDIS_URL=redis://default:YOUR_REDIS_PASSWORD@127.0.0.1:6379/2
INTERNAL_TOKEN=YOUR_FIRST_INDEPENDENT_RANDOM_SECRET
HMAC_SECRET=YOUR_SECOND_INDEPENDENT_RANDOM_SECRET
TICKET_SECRET=YOUR_THIRD_INDEPENDENT_RANDOM_SECRET
PUBLIC_URL=https://exports.edugorilla.org:445
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=YOUR_VERIFIED_DATA_UUID
DROPBOX_APP_KEY=YOUR_APP_KEY
DROPBOX_APP_SECRET=YOUR_APP_SECRET
DROPBOX_REFRESH_TOKEN=YOUR_REFRESH_TOKEN
```

Generate three independent secrets with three separate `openssl rand -hex 32` calls in your private terminal; store the results directly in this protected file. All three must differ and each must be at least 32 characters. URL-encode password characters reserved by URLs; long hex passwords avoid that issue. Do not run a shell `source` against unreviewed environment values; systemd reads the file directly.

Environment inventory (retain these defaults initially unless capacity requires a reviewed change):

| Setting | Default/example | Meaning |
|---|---|---|
| `NODE_ENV`, `HOST`, `PORT` | production / loopback / 3100 | API execution and private listener. |
| `DATABASE_URL` | PostgreSQL 5443 `exports` | Dedicated database credentials. |
| `REDIS_URL` | Local Redis database 2 | Queue/replay/heartbeat store; includes Redis password. |
| `INTERNAL_TOKEN` | Independent secret | Internal bearer authority; shared with Tornado. |
| `HMAC_SECRET` | Second independent secret | Internal request signing; shared with Tornado. |
| `TICKET_SECRET` | Third independent secret | Part tickets; stays only on the export server. |
| `*_PREVIOUS` | Blank | Previous bearer/HMAC/ticket keys during a deliberate rotation overlap. |
| `PUBLIC_URL` | HTTPS hostname **with :445** | Browser-facing link origin; no path/query/credentials. |
| `EXPORT_ROOT` | `/data/exports` | Fixed root; current source rejects other roots. |
| `EXPORT_MOUNT_UUID` | Actual UUID | Must match the ext4 filesystem mounted at `/data`. |
| `MAX_EXPORT_WORKERS` | 1 | One global worker; values above one are rejected. |
| `DROPBOX_CONCURRENCY` | 3 | Concurrent source tasks; permitted range 1-8. |
| `MAX_PART_BYTES` | 53687091200 | 50 GiB total archive part cap. |
| `DISK_RESERVE_BYTES` | 214748364800 | Keep 200 GiB free beyond the operation's space needs. |
| `EXPORT_TTL_HOURS` | 72 | Processing/finished-artifact retention windows. |
| `TICKET_TTL_SECONDS` | 120 | New download-ticket lifetime; maximum configured value 300. |
| `MAX_MANIFEST_FILES` | 1000000 | Source-file/artifact count cap and transfer sequence bound. |
| `MAX_JOB_SOURCE_BYTES` | 1649267441664 | 1.5 TiB total source cap, subject to disk preflight. |
| `MAX_BODY_BYTES` | 1048576 | Maximum internal HTTP request body, 1 MiB. |
| `MAX_ARTIFACT_CHUNK_BYTES` | 131072 | Decoded users/test transfer fragment bound, 128 KiB. |
| `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REFRESH_TOKEN` | Private OAuth values | Background Dropbox authorization with automatic access-token renewal. |
| `LOG_LEVEL` | info | Journal log detail level. |

Check permissions without printing credentials:

```bash
sudo chown root:export-config /etc/export-service/export.env
sudo chmod 0640 /etc/export-service/export.env
sudo -u exportsrv test -r /etc/export-service/export.env && echo 'Service can read configuration'
sudo -u www-data test ! -r /etc/export-service/export.env && echo 'Nginx cannot read credentials'
sudo -u exportsrv test -w /data/exports && echo 'Service can write exports'
sudo -u www-data test -r /data/exports && echo 'Nginx can read export directory'
sudo -u www-data test ! -w /data/exports && echo 'Nginx cannot write exports'
```

## 10. Dropbox credentials: account, app and source access

The current code requires all three OAuth values above; `DROPBOX_ACCESS_TOKEN` alone is not implemented. Find app key/secret in [Dropbox App Console](https://www.dropbox.com/developers/apps). Enable `files.metadata.read` and `files.content.read` and authorize the account containing the live Shaman files. An App Folder app cannot automatically see another app's folder; use an app/access type that sees the existing file IDs. Team-space accounts may require namespace/user-selection handling beyond the current adapter; verify the actual live namespace before rollout.

To obtain an offline refresh token, open this URL with your app key:

```text
https://www.dropbox.com/oauth2/authorize?client_id=YOUR_APP_KEY&response_type=code&token_access_type=offline
```

Approve access, then exchange the displayed one-time code in your private terminal:

```bash
curl --silent --show-error --fail-with-body \
  --user 'YOUR_APP_KEY' \
  --data 'grant_type=authorization_code' \
  --data-urlencode 'code=YOUR_ONE_TIME_AUTHORIZATION_CODE' \
  https://api.dropbox.com/oauth2/token
```

Curl prompts for the **app secret**, not your account password. Store the returned `refresh_token` in the protected environment. Do not substitute the returned access token for it. The SDK obtains renewable short-lived access tokens from the refresh credentials. Never send this JSON/credentials to the browser or shared diagnostics. [Dropbox OAuth guidance](https://docs.dropboxapi.com/dropbox-api/docs/oauth).

## 11. Cloudflare and HTTPS for the selected ports

Configure Cloudflare's `edugorilla.org` zone:

| Record field | Value |
|---|---|
| Type / Name | A / exports |
| IPv4 | 124.123.79.84 |
| Proxy / TTL | DNS only (gray) / Auto |

Keep the other project's public 80/443 mappings. Public 445 forwards to this server's private 443. Do not put a port into the DNS address. Do not add unverified IPv6 or change the zone-wide SSL mode.

Certificate issuance uses DNS-01, because public port 80 reaches the first project. Create a Cloudflare **Edit zone DNS** API token restricted to `edugorilla.org`. This is a different token from Dropbox and Node signing secrets. On Ubuntu:

```bash
sudo install -d -o root -g root -m 0700 /root/.secrets/certbot
sudoedit /root/.secrets/certbot/cloudflare.ini
```

File content:

```ini
dns_cloudflare_api_token = YOUR_PRIVATE_CLOUDFLARE_API_TOKEN
```

Then:

```bash
sudo chown root:root /root/.secrets/certbot/cloudflare.ini
sudo chmod 0600 /root/.secrets/certbot/cloudflare.ini
sudo certbot certonly --dns-cloudflare \
  --dns-cloudflare-credentials /root/.secrets/certbot/cloudflare.ini \
  --dns-cloudflare-propagation-seconds 60 \
  -d exports.edugorilla.org
```

Use the actual certificate paths Certbot reports. A hostname certificate works on HTTPS port 445 too. DNS validation does not need inbound 80/81. [Certbot Cloudflare DNS plugin](https://certbot-dns-cloudflare.readthedocs.io/en/stable/).

## 12. Deploy Nginx from this folder

The selected file ships with this folder: [nginx/exports-port-445.conf](nginx/exports-port-445.conf). Use it instead of the generic standard-port example.

```bash
sudo ls -l /etc/nginx/sites-enabled
sudo install -o root -g root -m 0644 \
  /opt/export-service/nginx/exports-port-445.conf \
  /etc/nginx/sites-available/exports-port-445
sudoedit /etc/nginx/sites-available/exports-port-445
```

In `/internal/`, uncomment and replace the placeholder with the **actual fixed Tornado source IP**:

```nginx
allow YOUR_ACTUAL_TORNADO_OUTGOING_IP/32;
deny all;
```

This is the source Nginx sees from Tornado, not the admin's browser IP. If unknown, keep the commented placeholder and `deny all`; TLS can be tested but application submissions remain blocked. If Certbot used a different certificate directory, update both TLS file paths. Preserve private `listen 443 ssl` and the `internal` protected alias. Do not expose `/data/exports` as an ordinary public directory.

Remove only the earlier export example symlinks if present, enable this site, and check:

```bash
if [ -L /etc/nginx/sites-enabled/export-bootstrap ]; then sudo unlink /etc/nginx/sites-enabled/export-bootstrap; fi
if [ -L /etc/nginx/sites-enabled/export-service ]; then sudo unlink /etc/nginx/sites-enabled/export-service; fi
if [ ! -e /etc/nginx/sites-enabled/exports-port-445 ]; then
  sudo ln -s /etc/nginx/sites-available/exports-port-445 /etc/nginx/sites-enabled/exports-port-445
fi
sudo nginx -t
```

Inspect any other export-site names for duplicate hostname or rate-limit-zone definitions. After `nginx -t` succeeds:

```bash
sudo systemctl enable --now nginx
sudo systemctl restart nginx
curl -I --resolve exports.edugorilla.org:443:127.0.0.1 https://exports.edugorilla.org/
```

The local result is valid TLS and **404 by design**. From an outside internet connection:

```bash
curl -I https://exports.edugorilla.org:445/
curl -I http://exports.edugorilla.org:81/
curl -I https://exports.edugorilla.org:445/__protected_exports/probe.zip
```

Expected: HTTPS root 404; HTTP 81 redirects with 301 to HTTPS **:445**; direct protected path 404. Windows uses `curl.exe`. Do not bypass certificate validation with `-k`. The template omits HSTS because upgrading HTTP :81 can select HTTPS :81 rather than :445; use direct HTTPS :445 links.

Set up renewal:

```bash
sudo install -d -o root -g root -m 0755 /etc/letsencrypt/renewal-hooks/deploy
sudoedit /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
```

Hook content:

```sh
#!/bin/sh
/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx
```

```bash
sudo chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
sudo systemctl enable --now certbot.timer
sudo certbot renew --dry-run
```

## 13. Required database schema: stop before application startup if absent

Read-only inspection on the **export server**:

```bash
sudo -u postgres psql -p 5443 -d exports -c "SELECT to_regclass('public.export_jobs') AS jobs, to_regclass('public.export_files') AS files, to_regclass('public.export_parts') AS parts, to_regclass('public.export_chunks') AS chunks;"
sudo -u postgres psql -p 5443 -d exports -c '\d export_jobs' -c '\d export_files' -c '\d export_parts' -c '\d export_chunks'
```

All four tables must exist and match [the supplied schema reference](migrations/001_initial.sql), including unique request IDs, the one-active-tenant partial index, tenant-bound foreign keys, chunk receipts, status checks and counters. The service database role needs SELECT/INSERT/UPDATE/DELETE privileges on these tables. Table names alone are not sufficient verification.

If the database/tables are missing or incompatible, the schema must be provisioned through a separately resolved database change before proceeding. **Do not run `npm run migrate`, `scripts/migrate.js`, the SQL migration file, or `npm run test:integration` here.** This guide preserves the instruction to defer schema execution. DNS/TLS and unit tests can still be completed.

## 14. Validate configuration and start API/worker

After the schema checkpoint passes, use systemd to validate configuration with the real protected environment without displaying it:

```bash
sudo systemd-run --unit=export-config-check --wait --pipe --collect \
  --property=User=exportsrv --property=Group=export-download \
  --property=EnvironmentFile=/etc/export-service/export.env \
  --working-directory=/opt/export-service \
  /opt/node/bin/node --input-type=module -e \
  'import { loadConfig } from "./src/config.js"; loadConfig(); console.log("Configuration valid");'
```

This validates formatting/required values, not live Dropbox credentials or every database permission. Review any `YOUR_*` values too; startup primarily rejects empty/`REPLACE` placeholders and malformed configuration.

Install and start the actual services:

```bash
sudo cp /opt/export-service/systemd/export-api.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-worker.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/export-api.service /etc/systemd/system/export-worker.service
sudo systemctl enable --now export-api.service export-worker.service
sudo systemctl status export-api export-worker --no-pager
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
sudo journalctl -u export-api -u export-worker --since '10 minutes ago' --no-pager
sudo ss -lntp
```

Both local endpoints should return `{"ok":true}`. `/health` means the API answers; `/ready` additionally checks database connectivity, Redis, mount, and a worker heartbeat newer than 90 seconds. Initial worker startup can briefly precede heartbeat availability. Neither endpoint proves all tables/permissions, source queries, Dropbox access or a complete export. They are deliberately unavailable through public Nginx.

Systemd loads environment values; an interactive `npm start` does not automatically do so. The API is not the worker: starting only one leaves exports unscheduled/unprocessed. Keep worker count one. Service logs go to `journalctl`, not an assumed log file in `/var/log/export-service`.

## 15. Configure and deploy Tornado

Set these through the **Tornado server's existing protected environment mechanism**:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org:445
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org:445
EXPORT_INTERNAL_TOKEN=THE_SAME_VALUE_AS_NODE_INTERNAL_TOKEN
EXPORT_HMAC_SECRET=THE_SAME_VALUE_AS_NODE_HMAC_SECRET
```

`TICKET_SECRET` and Dropbox credentials stay on the export server. HTTPS certificate verification stays enabled. Do not connect Tornado directly to public Node 3100 or allow all internal sources in Nginx.

Deploy the matching Shaman changes: `handlers/services/content_export.py`, the `WLAdminContentExport` class in `handlers/wl_admin.py`, the export UI in `static/js/wl_admin/homepage.js` and `template/wl_admin/homepage.html`, with the existing `app.py` route `/wl_admin/content_export`. Copying only this Node folder is not sufficient. Use the application's normal deployment/reload process and refresh browser assets.

Check the live source tables/columns and role/feature policy before enabling users. Node has no live Shaman database credentials and trusts only the signed context Tornado derives server-side. Media queries restrict tenant-owned sources; cross-tenant shared libraries are not automatically included.

The repository's older Tornado/asyncpg/aiohttp requirements were not verified on the deployed server. The client includes an aiohttp-2.x timeout compatibility path, but actual cursor behavior, SQL columns and production runtime compatibility still require staging validation. Do not silently upgrade the whole Tornado environment as part of this deployment.

If Tornado is inside the office and NAT loopback is unavailable, use a managed private route: resolve this TLS hostname to the export server's private IP **on Tornado**, set its internal URL to `https://exports.edugorilla.org` (private 443), and retain the public URL with **:445** for browsers. The Nginx allow rule must then match Tornado's private source. Public Cloudflare DNS remains the public IP.

## 16. Signed communication test from the Tornado machine

First test network/TLS from the **Tornado machine**:

```bash
curl -I https://exports.edugorilla.org:445/
```

Expected: valid HTTPS and root 404. This only checks routing/TLS.

Then run this standard-library Python 3 check from the **Tornado machine**, using a real approved staging tenant/admin identity. It asks privately for the two secrets if they are not already available in the current process environment. A shell does not automatically inherit a running Tornado service's environment.

```bash
python3 - <<'PY'
import getpass
import hashlib
import hmac
import json
import os
import uuid
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

base = os.environ.get('EXPORT_SERVICE_INTERNAL_URL', 'https://exports.edugorilla.org:445').rstrip('/')
token = os.environ.get('EXPORT_INTERNAL_TOKEN') or getpass.getpass('Matching Node INTERNAL_TOKEN: ')
secret = os.environ.get('EXPORT_HMAC_SECRET') or getpass.getpass('Matching Node HMAC_SECRET: ')
# getpass uses the terminal; stdin is the script supplied by this heredoc.
client_id = int(getpass.getpass('Approved staging client ID: '))
requester_id = int(getpass.getpass('Approved staging admin user ID: '))
role = int(getpass.getpass('That admin access level (0-5): '))
if client_id < 0 or requester_id < 1 or role not in range(6):
    raise SystemExit('Invalid staging identity')
raw = json.dumps({'client_id': client_id, 'requester_id': requester_id,
                  'requester_access_level': role}, separators=(',', ':')).encode('utf-8')
timestamp = datetime.now(timezone.utc).isoformat(timespec='milliseconds')
nonce = str(uuid.uuid4())
digest = hmac.new(secret.encode('utf-8'), timestamp.encode() + b'.' + nonce.encode() + b'.' + raw,
                  hashlib.sha256).hexdigest()
request = Request(base + '/internal/exports/status', data=raw, method='POST', headers={
    'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token,
    'X-Request-Id': str(uuid.uuid4()), 'X-Internal-Export-Timestamp': timestamp,
    'X-Internal-Export-Nonce': nonce, 'X-Internal-Export-Signature': digest})
try:
    with urlopen(request, timeout=45) as response:
        result = json.load(response)
        print('Signed status request: HTTP', response.status)
        print('Active jobs:', len(result.get('active_jobs', [])))
        print('Previous exports:', len(result.get('previous_exports', [])))
except HTTPError as error:
    raise SystemExit('Signed status request failed: HTTP %s; consult section 20' % error.code)
except URLError:
    raise SystemExit('Network/TLS connection failed; consult section 20')
PY
```

This calls the real private status endpoint without creating an export. It verifies the allowed source IP, HTTPS path, bearer/HMAC agreement, clock window, Redis nonce/rate handling, JSON parsing and readable job/part tables. It does not prove writes, Dropbox, packaging or the deployed browser/Tornado handler. It does not print secrets, history bodies, signed ticket URLs or run schema changes. Run it in an interactive SSH terminal; if no terminal is available, supply credentials through the existing protected environment mechanism.

A successful request returns **HTTP 200**. All signed internal calls require:

| Header | Contract |
|---|---|
| `Authorization` | `Bearer ` plus the internal token. |
| `X-Request-Id` | UUID; the original stable request UUID for create/chunks/finalize/abort of one transfer. |
| `X-Internal-Export-Timestamp` | UTC ISO timestamp, within five minutes of server time. |
| `X-Internal-Export-Nonce` | Fresh UUID for every HTTP attempt, even retries. |
| `X-Internal-Export-Signature` | Hex HMAC-SHA256 of `timestamp + '.' + nonce + '.' + rawBodyBytes`. |
| `Content-Type` | `application/json`. |

Sign exactly the bytes sent. Changing JSON spacing after signing changes the digest. The timestamp is UTC even though the machine display timezone is Asia/Kolkata; synchronized clocks are required.

## 17. Internal API and browser endpoints

All `/internal/exports/...` endpoints are **POST**, source-restricted and bearer/HMAC-authenticated. Every body contains `client_id`, `requester_id`, and `requester_access_level` from trusted Tornado context.

| Path | Additional body / effect |
|---|---|
| `/internal/exports/create` | `request_id` matching header, `requester_name`, `requested_at`, `dataset_key`, `files: []`; reserves a job. `created:false` means another active export exists. |
| `/internal/exports/status` | Context only; active jobs plus up to 20 previous exports and per-part availability. |
| `/internal/exports/JOB_UUID/chunks` | Original transfer request ID; next zero-based `sequence`; media `files` (Node maximum 100, Tornado sends 50) or `artifact_b64`, not both. |
| `/internal/exports/JOB_UUID/finalize` | Original transfer request ID; `chunk_count`; durably queues the completed manifest. |
| `/internal/exports/JOB_UUID/abort` | Original transfer request ID; marks an unfinished transfer failed. |
| `/internal/exports/JOB_UUID/download-ticket` | `part_id`; validates availability/tenant and returns a signed ticket plus expiry seconds. |
| `/api/v1/download/TICKET` | Public GET/HEAD with ticket in path; Node authorizes and Nginx serves bytes. |
| `/health`, `/ready` | GET to local Node only; public Nginx closes these routes. |

Browser requests go to **Tornado**, not those private routes: GET `/wl_admin/content_export?action=get_status`; POST the same route with `action=create_export` and `dataset_key`; POST with `action=get_download_url`, `export_id`, and `part_id`. Existing cookie authentication, same-origin AJAX checks, role checks, and feature permissions remain required. Dataset keys are `users`, `video_courses`, `live_classes`, `e_library`, `test_series`.

## 18. Prove one complete export before general rollout

Use an approved staging tenant with a small known dataset. Tests required for a practical pass:

| Check | Expected evidence |
|---|---|
| Permissions | Only approved roles and enabled datasets can create an export. A different tenant cannot get this tenant's part. |
| Reservation | One active export per tenant; repeat submission does not create another active job. |
| Transfer | `manifest_building` progresses to queued; actual source row counts and schema match the intended dataset. |
| Worker | Job reaches downloading/packaging/completed; unexpected errors do not get hidden as success. |
| Sources | Test at least one small real Dropbox file as well as structured data; a synthetic users fixture alone does not prove Dropbox. |
| Download | Fresh URL starts `https://exports.edugorilla.org:445/api/v1/download/`; HTTPS is valid; HEAD 200 and Range 206 work. |
| Artifact | Extract all parts; verify IDs/names/counts/content against the tenant's known source. Direct protected paths return 404. |
| Limits | Test wrong signatures, expired ticket, insufficient-space handling, and a source requiring segmentation in isolated staging, without deleting real data or unmounting production storage. |
| Restart | In staging, interrupt a downloading job, restart the worker, and verify recovery with no mixed file revisions/duplicate jobs. |
| Cleanup | Enable retention only after confirming paths/UUID; use staging expiry to verify revocation and deletion. |

For a valid part URL, check HEAD and a small range from a trusted device. Keep the ticket out of shell history by reading it interactively:

```bash
read -r -s -p 'Fresh signed download URL: ' EXPORT_TEST_URL
printf '\n'
curl --head --silent --show-error "$EXPORT_TEST_URL"
curl --silent --show-error --range 0-1023 --dump-header - --output /dev/null "$EXPORT_TEST_URL"
unset EXPORT_TEST_URL
```

Expected Range response: 206 and `Content-Range: bytes 0-1023/TOTAL`. These requests put the URL in the local process arguments briefly; do not use a shared untrusted diagnostic host or publish its output. Use a fresh link if the 120-second ticket expires during checks.

Extract every ZIP into the same directory. For segmented media/structured data:

```bash
python3 /opt/export-service/scripts/reassemble.py /PATH/TO/EXTRACTED/EXPORT
```

NDJSON fragments may split a UTF-8 sequence or a JSON record; join bytes in numeric order before parsing. The reassembler is a consumer helper, not a daemon dependency.

`scripts/acceptance.js` is an optional **staging-only** synthetic export using tenant 9999001; it creates database/filesystem records. It can test signed scheduling, parts, HEAD and Range, but does not query live Tornado data or exercise Dropbox. Do not run it automatically in production. PostgreSQL integration tests remain deferred because they execute schema setup. Unit tests passed locally previously; live Ubuntu/Tornado/Dropbox/reboot/Range acceptance remains site-specific until actually performed.

## 19. Enable cleanup and operate the service

After the complete staging export and storage checks pass:

```bash
sudo cp /opt/export-service/systemd/export-cleanup.service /etc/systemd/system/
sudo cp /opt/export-service/systemd/export-cleanup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/export-cleanup.service /etc/systemd/system/export-cleanup.timer
sudo systemctl enable --now export-cleanup.timer
sudo systemctl list-timers --all | grep export-cleanup
```

The timer authorizes normal removal of expired generated artifacts. It retains job/file/part history rows, so monitor long-term database growth separately. An expired `manifest_building` reservation is cleared by cleanup, not by queue reconciliation. Do not manually run production cleanup to test connectivity.

Routine inspection:

```bash
sudo systemctl status export-api export-worker export-cleanup.timer --no-pager
sudo journalctl -u export-api -u export-worker --since '30 minutes ago' --no-pager
findmnt -T /data -o SOURCE,TARGET,FSTYPE,UUID
df -h / /data
sudo -u postgres psql -p 5443 -d exports -c "SELECT id,dataset_key,status,file_count,downloaded_count,failed_count,error_code,updated_at FROM export_jobs ORDER BY created_at DESC LIMIT 10;"
```

Before updating code: arrange a maintenance window, prevent new browser submissions through your normal rollout controls, allow active manifest transfers/jobs to finish, stop the cleanup timer/API/worker, preserve the prior release, and then copy/install the new locked release. Example after quiescing work:

```bash
sudo systemctl stop export-cleanup.timer
sudo systemctl stop export-api.service
sudo systemctl stop export-worker.service
```

The worker drains on stop, but systemd's five-minute stop limit can interrupt a long transfer; verify recovery after restarting. Do not stop Tornado during a manifest transfer and assume the Python callback resumes automatically. After updating, rerun unit/config checks, start API/worker, repeat signed status and a small export, then re-enable the cleanup timer if it was enabled before maintenance. Do not copy an old `.env.example` over real credentials or run a migration as part of `npm ci`/startup. Revert code using the preserved release if validation fails, keeping database and environment compatibility in mind.

Backup the independent PostgreSQL through the organization's database backup procedure. Protect service/Cloudflare/Dropbox secrets separately. Generated export artifacts are temporary copies; there is no implemented replication/HA for this single export server. Do not treat the export volume as the only backup of source data.

## 20. Troubleshooting by failure layer

| Symptom | Meaning / next check |
|---|---|
| DNS answer wrong or absent | Check Cloudflare exports A record, authoritative zone, gray-cloud setting and DNS TTL. No port belongs in the A value. |
| Normal hostname reaches first project | Missing `:445`; public 443 remains assigned to that project. |
| Local TLS works, public :445 times out | Router mapping, private destination IP, Ubuntu/ISP/client firewall. Test outside the office. |
| Public works, office/Tornado route fails | NAT loopback; use a verified private route/split DNS as described in section 15. |
| Certificate issuance fails | Cloudflare token zone/permission, credentials file mode/path, propagation, outbound connectivity; DNS-01 does not rely on public port 81. |
| `nginx -t` fails | Missing certificate paths, active placeholder allow line, duplicate sites/zones, or unsupported/mistyped directive. Fix before reload. |
| Root HTTPS returns 404 | Expected Nginx behavior, not a readiness failure. |
| Internal request returns Nginx 403 | Tornado source address not allowed, still-commented allow line, or wrong HTTP method. Verify the actual TCP source/routing; do not solve it with allow-all. |
| Internal request returns 401 | Bearer mismatch or HMAC/raw-body/timestamp/nonce/request-ID problem. Check shared values and clock synchronization without printing secrets. |
| Internal request returns 409 | Replayed nonce, chunk conflict/order, active transfer or request-ID ownership conflict; inspect the sanitized error and preserve correct idempotency IDs. |
| Internal request returns 413 | Body/file-count/source-size/artifact-size cap. Do not raise the internal body bound to send full files; use the bounded protocol. |
| 502 from Nginx | Node API stopped/unavailable on loopback 3100; check systemd and journal. |
| 503 / `worker_unavailable` on ready | Worker heartbeat missing/stale, DB/Redis/mount failure, or startup failure. Health alone cannot diagnose this. |
| `relation ... does not exist` / DB permission denied | Missing/incompatible export schema or role grants. Keep schema execution deferred and resolve separately. |
| `Missing ...` / `Weak ...` / independent-secret error | Environment not loaded, placeholder, invalid field, or repeated/short signing secrets. Use the protected file and config check. |
| `export_mount_unavailable` / symlink error | Wrong UUID, absent `/data`, different filesystem/target, or unsafe path. Restore the intended mount; never bypass the check or recreate the volume. |
| `insufficient_disk` | Sources + ZIPs + metadata + reserve + PostgreSQL compete for the data volume. Check free space and retention, not just source cap. |
| Redis AUTH failure | Match `requirepass` and `REDIS_URL`. Asking for a password is a CLI option, not proof one exists. |
| Redis OOM | Memory-growing queue/nonce operations rejected under noeviction. Inspect RAM/retained jobs; choose a safe budget instead of an eviction policy. |
| `dropbox_auth_failed` | Wrong/revoked refresh credentials, scopes, account or namespace. A valid startup config does not prove remote OAuth. |
| `dropbox_file_missing` / changed | Source missing or revision changed. Partial availability can yield warnings; all unavailable sources fail. |
| Job stays `manifest_building` | Tornado callback interrupted, source query failed, chunk limits/network issue. Node cannot reconstruct an incomplete Tornado source transfer. Cleanup clears it after expiry. |
| Job stays queued | Worker inactive, Redis problem, recovery failure, or singleton lock conflict; check worker journal. |
| `worker_already_running` | Another worker holds the PostgreSQL singleton session lock; inspect the actual process/service, do not start a second manual worker. |
| Ticket 403 after delay | Short ticket expired; obtain a fresh link through authenticated Tornado. |
| `part_unavailable` / direct path 404 | Wrong tenant/part, expired/revoked job, unavailable file, or intentional protected-location denial. |
| Range not 206 / bad ZIP transfer | Request must go through Nginx with a fresh ticket. Verify its internal alias, bytes, filesystem permissions and absence of intermediate cache/proxy. |
| Unit reports CHDIR/EXEC/GROUP/environment failure | Verify absolute code/runtime paths, `export-download` group, directory permissions and env group membership. |
| `spawn python ENOENT` in old ZIP test | Deploy the corrected test, which selects `python3` on Linux, or set `PYTHON` to the real Python 3 executable. |

## 21. Known recovery boundaries and final acceptance record

Node recovery re-enqueues PostgreSQL jobs already in queued/downloading/packaging and reuses size/revision-checked ready sources. Packaging is rebuilt safely; `.part` files are not downloadable finished artifacts. Retries are bounded. PostgreSQL locks prevent accidental concurrent workers/job-cleanup races on this deployment.

An unfinished Tornado background manifest transfer is **not** automatically reconstructed after Tornado restarts. It can be aborted by the source error path or expire into cleanup; after it is cleared, the admin creates a new export. Do not describe the system as fully resumable across every failure. External authentication/rate limits, disk capacity and exact source schema remain operational dependencies.

Record each real verification with date, server/runtime version, staging tenant, export ID and pass/fail: DNS, TLS renewal, Node config, PostgreSQL schema/permissions, Redis, mount/space, signed status from Tornado, real structured-data export, real Dropbox export, ticket/HEAD/Range, cross-tenant rejection, restart recovery and expiry cleanup. Do not record credentials or ticket URLs.

A working deployment requires **all layers**, not just copied source: compatible database schema, mounted storage, protected credentials, private Redis/PostgreSQL, reachable valid HTTPS :445, real Tornado source allow rule, running API and worker, deployed Tornado/UI integration, and a complete verified staging export. No migration has been executed in preparing this guide.
