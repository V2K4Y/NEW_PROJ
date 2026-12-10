# Single-request manifest upload

Latest Dropbox change: [DROPBOX_PATH_DOWNLOADS.md](DROPBOX_PATH_DOWNLOADS.md). New media manifests use stored paths without an added `/Apps/...` prefix and no longer require/send Dropbox IDs. The worker resolves metadata and download links by path.

Dropbox access-token-only authentication is also supported; see [DROPBOX_ACCESS_TOKEN.md](DROPBOX_ACCESS_TOKEN.md). That subsequent update changes three Node files and the protected environment, not the manifest wire format or schema.

The dashboard now starts local Tornado preparation, then submits the complete NDJSON file in one signed streaming POST `/internal/exports/create-upload`. Ubuntu verifies length/SHA-256, imports all records transactionally, commits a queued job, and hands it to the existing worker. PostgreSQL reconciliation repairs a lost queue handoff. No schema migration is required.

The new upload has no total manifest byte or entry count cap. `MAX_BODY_BYTES`, `MAX_MANIFEST_FILES` and chunk limits still apply to the legacy JSON/chunk routes, not this upload route. Per-media-record validation is bounded (1 MiB per descriptor); structured data is stored internally in 128 KiB fragments. Those fragments are not separate API calls. Source-data size, free-disk reserve, part size, authentication, role/tenant checks and retention still apply. The measurement CLI's optional limits are independent; production preparation does not use its default 1 GiB limit.

The wire format is NDJSON rather than multipart: metadata is carried in `X-Export-Manifest` as Base64URL JSON and signed using the existing timestamp/nonce/raw-byte HMAC. The envelope contains the complete file's SHA-256 and length. Node authenticates before reading the body, verifies the actual received file before import, and stores its digest as one `export_chunks` receipt for idempotency. A UUID reused with a different digest or identity conflicts. This needs no new dependencies. Keep Cloudflare DNS-only: a proxied Cloudflare request may impose its own upload limit/timeouts.

## Deploy on Ubuntu first

Transfer these files from this project to the matching paths under `/opt/export-service`:

- `src/upload.js`, `src/app.js`, `src/repositories.js`, `src/server.js`, `src/worker.js`.
- `scripts/job-status.js`, `scripts/reset-export-test.sql`.
- `nginx/exports-public-443.conf` and this guide.

Do not overwrite remote environment files or run migrations. Preserve deployed ownership and permissions. In the Ubuntu `exportadmin` shell:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node --check src/upload.js
sudo -u exportsrv -g export-download /opt/node/bin/node --check src/app.js
```

Back up your current Nginx site, then apply the included template while retaining any real production/development IP allow rules you previously added:

```bash
sudo cp /etc/nginx/sites-available/exports /etc/nginx/sites-available/exports.before-single-upload
sudoedit /etc/nginx/sites-available/exports
```

Inside the existing `/internal/` location, add/change:

```nginx
client_max_body_size 0;
client_body_timeout 1800s;
proxy_read_timeout 1800s;
proxy_send_timeout 1800s;
proxy_request_buffering off;
```

Keep `limit_except POST { deny all; }`, `proxy_pass`, TLS settings and public/internal file locations. Zero disables Nginx's body byte limit; proxy streaming avoids buffering the whole file in Nginx. The Node upload parser streams to a private `/data/exports/.uploads` file; the ordinary JSON parser keeps its body limit. Node's automatic whole-request timeout is disabled; Nginx applies inactivity timeouts, and Tornado's upload client has a 30-minute timeout. Retry uses the same request UUID and a fresh nonce/signature.

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl restart export-api export-worker
sudo systemctl status export-api export-worker --no-pager
```

If `nginx -t` fails, fix the configuration before reloading. Confirm the database environment still uses `exports_test` / `exportsrv_test`, port 5443 and Redis DB 3 during testing.

## Update Windows Tornado

Run the updated Tornado project with these files:

- `handlers/services/export_preparation.py` (new).
- Updated `handlers/wl_admin.py` export handler section only.
- `scripts/estimate_export_manifest.py` (shared local builder).
- `scripts/export_preparation_status.py`.
- Updated export section of `static/js/wl_admin/homepage.js`.

Do not deploy unrelated changes from the working tree. Default local preparation storage is your OS temp directory's `shaman-export-preparations` subdirectory. Optionally set `EXPORT_PREPARATION_ROOT` to a private writable absolute directory in Tornado's environment, restart Tornado, and pass the same root to the monitoring script. Keep manifests outside publicly served folders and under private Windows ACLs/Linux permissions. Use Python 3.8+ for the shared builder's AST support. Do not change your application's Python version without checking its legacy dependency compatibility.

Tornado uses its source `DB_*` pool, not the export tracking database. Preparation finishes locally before any Node create request. Initial browser response says Preparing, not Job requested. Manual GET status displays local preparation or the accepted Node job. A local file lock prevents concurrent preparations on one Tornado machine; multiple separate Tornado hosts need shared preparation locking/storage for prevention before Node acceptance. Node still enforces one active job per client.

The build (including pool acquisition) has a 30-minute timeout. An interrupted build is marked failed when Refresh detects its old process has exited; create a new export to rebuild a fresh snapshot. A completed spool interrupted during submission can be resubmitted on Refresh with the same UUID. Submission network/server failures retain the spool for retry; permanent HTTP rejections mark failure. Pending submissions older than 24 hours expire and their spools are removed when status is next checked. No background retry/cleanup scheduler is introduced; operators must manage unvisited stale preparations and disk usage. Successfully submitted manifests are removed; compact state files remain for correlation. An API crash can leave a temporary `.uploads` file; inspect/remove stale spools only while uploads are stopped.

The UI no longer polls on a timer. GET status returns all previous fields, approximate remaining seconds, and fresh download URLs for ready parts. The panel displays percentage and ETA, not file counts. ETA is a coarse file-completion-rate estimate with a 25% packaging allowance, not live byte throughput; queued/preparation shows no invented estimate and packaging shows Finishing. Large individual files/uneven file sizes can make this estimate inaccurate.

Download URLs last 120 seconds by default; ZIP artifacts remain 72 hours from successful completion. Clicking a valid button uses its attached URL directly. An expired button obtains fresh status via GET before navigating. Each multipart ZIP export has one button per part. URLs are bearer credentials; keep response/ticket URLs out of logs.

## Monitor

Windows PowerShell:

```powershell
python .\scripts\export_preparation_status.py --client-id 123
```

Replace 123 with the client ID. This reports local preparation state, current manifest file size, and the eventual Node job ID without source records or credentials. If Tornado loaded a custom root from `.env`, supply it explicitly with `--root` when running the monitor independently.

Ubuntu:

```bash
sudo journalctl -u export-api -u export-worker -f -o short-iso
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node --env-file=/etc/export-service/export.env scripts/job-status.js
```

Append a job UUID to `job-status.js` to inspect that job (including completed jobs). It reports job/byte/count totals, grouped file statuses, parts and attempt telemetry. It never prints credentials, source file names or download links.

## Operator-requested deletion of all test export table records

This is destructive and separate from deployment. It has not been run by the agent. Stop new Tornado submissions/preparations first (stop development Tornado), then stop API, worker and cleanup before running the reset. Saved local submission-pending spools can recreate jobs when Tornado resumes: remove the test client's local state/spool through the exact inspected paths if you intend a clean start.

```bash
sudo systemctl stop export-cleanup.timer export-cleanup.service export-api export-worker
sudo -u postgres psql -p 5443 -d exports_test -v ON_ERROR_STOP=1 \
  -f /opt/export-service/scripts/reset-export-test.sql
```

The SQL is guarded against every database except `exports_test`, truncates all four export tables, and uses no CASCADE. It deletes all clients' test records, not a single job. It does not delete ZIP files or reset Redis queue entries.

Clear only the isolated test export queue before restarting:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node \
  --env-file=/etc/export-service/export.env --input-type=module <<'JS'
import { createRedis, createQueue } from './src/queue.js';
const db = new URL(process.env.DATABASE_URL);
const r = new URL(process.env.REDIS_URL);
if (db.hostname !== '127.0.0.1' || db.port !== '5443' ||
    db.pathname !== '/exports_test' || db.username !== 'exportsrv_test' ||
    r.hostname !== '127.0.0.1' || r.pathname !== '/3') {
  throw new Error('Refusing queue reset outside the isolated test environment');
}
const redis = createRedis({redisUrl: process.env.REDIS_URL});
const queue = createQueue(redis);
try { await queue.obliterate({force: true}); console.log('Test export queue cleared'); }
finally { await queue.close(); await redis.quit(); }
JS
sudo systemctl start export-api export-worker export-cleanup.timer
```

No recursive filesystem deletion is provided. Old ZIPs remain on disk after truncation, and their tracking rows are gone, so normal database cleanup cannot discover them. Identify exact abandoned test job directories before removing any artifacts. Downloads cannot be authorized after their database rows are deleted.

## Verify before production

1. Run Node/Python tests; existing legacy acceptance remains useful but does not exercise the new upload path.
2. Export a development Video Courses dataset. Verify no new Ubuntu row appears while Tornado is building locally.
3. Verify one `/create-upload` call accepts the manifest and returns queued; no new `/chunks` or `/finalize` network calls originate from Tornado.
4. Refresh manually: counts stay in the response/monitor, client panel shows percentage/estimate.
5. Completed status contains a link; Download starts. Wait over 120 seconds and click again: GET status renews the URL.
6. Check wrong-client access, duplicate UUID/digest conflict, empty dataset, missing media warnings and interrupted upload/retry. Verify no partial job is queued after rejected upload.

Local automated tests use test doubles for PostgreSQL. Real PostgreSQL rollback/locking and the Windows Tornado-to-Ubuntu path must be verified in the isolated deployed environment; no remote operations or resets were performed by the agent.
