# Test the export service from server startup to client download

Use this runbook after correcting `DATABASE_URL` to `exports_test`, applying the migration to that test database, and installing the updated mount check. Linux commands run as `exportadmin` with sudo unless stated otherwise. This document does not execute a migration, delete jobs, or connect to Shaman's production database.

The order is: verify isolation → local dependencies → HTTPS → synthetic export → development Tornado → real test content → authorization/expiry checks.

## 1. Verify isolation before creating any jobs

The single deployed instance must use:

- PostgreSQL: role `exportsrv_test`, database `exports_test`, host `127.0.0.1`, port `5443`.
- Redis: unused test logical database `3`; production export queue was planned for database `2`.
- Internal token, HMAC and ticket secrets: test-specific values.
- Tornado: development deployment with development source database and approved test client records.
- Dropbox: approved test account/content and permissions. An isolated export database does not isolate the source account by itself.

Do not configure production Tornado to use this test instance. Generated artifacts still share `/data/exports`; Redis database 3 shares the Redis process/memory. This is one instance switched into testing, not two independently running environments.

Verify the effective database using the protected environment without printing passwords:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node --env-file=/etc/export-service/export.env --input-type=module <<'JS'
import { createDb } from './src/db.js';
const url = new URL(process.env.DATABASE_URL);
const redis = new URL(process.env.REDIS_URL);
if (url.hostname !== '127.0.0.1' || url.port !== '5443' ||
    url.pathname !== '/exports_test' || url.username !== 'exportsrv_test' || redis.pathname !== '/3') {
  throw new Error('Stop: environment does not target the expected test resources');
}
const db = createDb({databaseUrl: process.env.DATABASE_URL});
try {
  console.log((await db.query('SELECT current_database() AS database, current_user AS role')).rows[0]);
  const tables = await db.query("SELECT to_regclass('public.export_jobs') AS jobs, to_regclass('public.export_files') AS files, to_regclass('public.export_parts') AS parts, to_regclass('public.export_chunks') AS chunks");
  if (Object.values(tables.rows[0]).some(value => !value)) throw new Error('Missing test schema');
  await db.query('SELECT id FROM export_jobs LIMIT 1');
  console.log('Test target, schema and job-table read OK');
} finally { await db.end(); }
JS
```

Expected `database: exports_test`, `role: exportsrv_test`, and the success message. The role must also have table-write permissions; the synthetic export below tests those. Stop if this check fails.

## 2. Check service health, recovery and transferred code

```bash
sudo systemctl status export-api export-worker export-cleanup.timer --no-pager
curl --fail http://127.0.0.1:3100/health
curl --fail http://127.0.0.1:3100/ready
sudo journalctl -u export-worker --since '2 minutes ago' --no-pager -o cat
findmnt -T /data/exports -o TARGET,FSTYPE,UUID
df -h /data
sudo env PATH=/opt/node/bin:/usr/bin:/bin /opt/node/bin/npm test
```

Run the npm command from `/opt/export-service`. Expect API/worker running, timer waiting, both probes successful, and no recurring `recovery_failed` or restart messages. Unit tests do not create database tables or live jobs. A green readiness probe alone does not prove recovery/schema success: the current heartbeat is written before reconciliation finishes.

`DISK_RESERVE_BYTES` must fit actual available storage. The default 200 GiB reserve rejects even a tiny fixture on a volume with less than that available. Choose a reserve appropriate to the machine; do not remove mount checks to make a test pass.

If queue failure details show `EPERM` on `mkdir` despite correct ownership, verify that `src/paths.js` uses `fs.mkdir(..., { mode: 0o750 })`. Older code explicitly requested `0o2750`, which conflicts with the systemd unit's `RestrictSUIDSGID=true`. Inherit the existing setgid parent directory instead; keep the restriction enabled. A failed fixture remains in history, and a new acceptance invocation creates a fresh job after the underlying issue is fixed.

## 3. Check public HTTPS and private API authentication

Run from Windows PowerShell, replacing the server IP:

```powershell
Resolve-DnsName exports.edugorilla.org
Test-NetConnection NEW_SERVER_PUBLIC_IP -Port 443
curl.exe -I https://exports.edugorilla.org/
curl.exe -i -X POST -H "Content-Type: application/json" --data "{}" https://exports.edugorilla.org/internal/exports/status
curl.exe -i https://exports.edugorilla.org/api/v1/download/not-valid-ticket
curl.exe -i https://exports.edugorilla.org/__protected_exports/test.zip
```

| Test | Expected |
|---|---|
| DNS | New server's public IPv4; no stale address |
| TCP 443 | `TcpTestSucceeded: True` |
| HTTPS root | Valid certificate and HTTP 404 |
| Internal POST without credentials | HTTP 401 with current unrestricted-IP Nginx setup |
| Invalid download ticket | HTTP 403 |
| Direct protected-file URL | HTTP 404 |

Do not use `-k` or turn off certificate verification. When IP filtering is enabled later, an unapproved source should get 403 before Node authentication; test the unauthenticated 401 from an approved source then. Public downloads remain independent of backend IP restrictions.

## 4. Run the included synthetic acceptance test

This creates roughly 640 KiB of fake structured data for reserved synthetic client `9999001`, in the test database and export storage. It does not read the Tornado source database or download Dropbox files. Test client `9999002` is used only for a rejected cross-tenant ticket request. Ensure these synthetic IDs are acceptable for your test instance; do not run on production.

The wrapper checks the test target before importing the script. It sends the private API requests through public HTTPS/Nginx rather than bypassing Nginx via loopback:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download env \
  EXPORT_STAGING_ACCEPTANCE=yes \
  EXPORT_ACCEPTANCE_INTERNAL_URL=https://exports.edugorilla.org \
  /opt/node/bin/node --env-file=/etc/export-service/export.env --input-type=module <<'JS'
const db = new URL(process.env.DATABASE_URL);
const redis = new URL(process.env.REDIS_URL);
if (db.hostname !== '127.0.0.1' || db.port !== '5443' ||
    db.pathname !== '/exports_test' || db.username !== 'exportsrv_test' || redis.pathname !== '/3') {
  throw new Error('Refusing acceptance outside the expected test environment');
}
await import('./scripts/acceptance.js');
JS
```

Successful output begins `Acceptance passed for export ...` and reports:

- Durable create and duplicate-request idempotency.
- Rejection of a second concurrent export for the same client.
- Ten structured chunks, including a duplicate-chunk retry.
- Finalization, worker processing and completed ZIP packaging.
- Cross-tenant ticket rejection.
- A valid ticket with successful public HEAD and Range/206 requests.
- Direct protected-file access returning 404.

This test issues real test API requests and leaves its job/files for normal expiry cleanup. It does not test Dropbox authentication, browser login, Tornado source selection, a complete ZIP download, ticket expiry or every dataset. Its processing wait is about two minutes; if it fails, inspect the job/logs before rerunning. An incomplete transfer can remain active until its reservation expires; do not delete records/files ad hoc to clear it.

If the HEAD assertion reports `Accept-Ranges: bytes, bytes`, remove the explicit `add_header Accept-Ranges bytes always;` directive from the active Nginx protected-file location, validate and reload Nginx. Its static-file range filter already supplies that header. Keep the acceptance assertion and actual Range/206 test intact; duplicate headers are a configuration issue, not a packaging failure.

Inspect the resulting synthetic job and parts:

```bash
sudo -u postgres psql -p 5443 -d exports_test -c "SELECT id,client_id,status,file_count,downloaded_count,failed_count,error_code FROM export_jobs WHERE client_id=9999001 ORDER BY created_at DESC LIMIT 3;"
sudo -u postgres psql -p 5443 -d exports_test -c "SELECT p.relative_path,p.status,p.size_bytes FROM export_parts p JOIN export_jobs j ON j.id=p.export_id WHERE j.client_id=9999001 ORDER BY j.created_at DESC,p.part_number;"
```

Expected latest job `completed`, ten files ready, zero failed, and ready parts. Copy one returned relative path into the following command to test the ZIP on disk; replace the placeholder, do not guess the path:

```bash
sudo -u exportsrv -g export-download python3 -m zipfile -t /data/exports/RETURNED_RELATIVE_PATH
```

Do not share ticket URLs or credential-bearing browser/network exports in troubleshooting messages.

## 5. Connect development Tornado and test the dashboard

Deploy the existing export integration through your normal development release: `handlers/services/content_export.py`, the export handler in `handlers/wl_admin.py`, its route in `app.py`, and matching WL admin homepage template/JavaScript changes. Review those export changes rather than replacing unrelated modified files wholesale.

Set in the development Tornado process's protected environment:

```dotenv
EXPORT_SERVICE_INTERNAL_URL=https://exports.edugorilla.org
EXPORT_SERVICE_PUBLIC_URL=https://exports.edugorilla.org
EXPORT_INTERNAL_TOKEN=SAME_TEST_VALUE_AS_NODE_INTERNAL_TOKEN
EXPORT_HMAC_SECRET=SAME_TEST_VALUE_AS_NODE_HMAC_SECRET
```

Restart the actual development Tornado service through your existing deployment procedure. Do not invent a systemd service name. Verify the process receives these settings and uses the development source database. Keep the ticket secret and Dropbox/database/Redis credentials on the export server.

In the current Shaman source, `settings.py` loads `.env` from the project directory, so a development checkout can receive those four settings there. Already-exported process variables can take precedence; update the actual service/container environment too if it defines them. Do not change `DATABASE_URL` on the export server back to a source application database: Tornado reads the application data and hands it to the independent export service.

After logging in on the development client hostname, open `/wl_admin/content_export?action=get_status` on that same origin. Expect the application's JSON `status: true` and export data under `result.data`, including `allowed_datasets`, `active_jobs` and `previous_exports`. A 404 points to missing routing/deployment; `status: false` points to authentication, authorization, missing settings or backend communication. Do not use `exports.edugorilla.org` for this Tornado route.

If the panel is hidden, check the development feature response's `allowed_urls` includes `/wl_admin/content_export`, the role mapping permits the handler, and the template/JS are deployed. The UI intentionally hides the panel when its feature/permission response does not allow the route.

Use two approved development tenants, A and B, each with distinct seeded test data. The synthetic test IDs above are not real Tornado login accounts.

### Windows development checkout

For development running in `D:\VKY\Projects\shaman`, add the four `EXPORT_*` settings above to that checkout's `.env`, using the existing Python environment that runs Shaman. Its source application connection settings are `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASS`; keep those pointed at the approved development source database. Do not replace them with the export-server database URL. `app.py` initializes application resources at startup, so confirm the source target before launching it.

From Windows PowerShell in the project directory, the following checks the real Python `ExportClient` against the synthetic test client's status. It reads only export status (apart from authentication nonce/rate-limit bookkeeping), loads `.env` without importing application settings, and does not start Tornado or select source records:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
@'
import asyncio
import importlib.util
from dotenv import load_dotenv

load_dotenv('.env')
spec = importlib.util.spec_from_file_location('export_connection_check', 'handlers/services/content_export.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
client = module.ExportClient()
print('Internal origin:', client.base)
print('Public origin:', client.public)
if client.base != 'https://exports.edugorilla.org' or client.public != client.base:
    raise SystemExit('Unexpected export origins; check effective environment')

async def check():
    result = await client.call('/internal/exports/status', {
        'client_id': 9999001, 'requester_id': 1, 'requester_access_level': 5
    })
    print('Tornado ExportClient communication OK')
    print('Active jobs:', len(result.get('active_jobs', [])))
    print('Previous exports:', len(result.get('previous_exports', [])))

asyncio.get_event_loop().run_until_complete(check())
'@ | python -
```

Use your existing development interpreter if its command differs from `python`. Expected success confirms Windows DNS/TLS, matching backend credentials and Python client compatibility. It does not test the authenticated Tornado browser handler; continue with the dashboard below.

Restart Tornado using your usual development command. The checked-in `app.py` accepts `python app.py --port 8001` and binds `127.0.0.1`. Use the development white-label hostname already associated with your approved test tenant; arbitrary `localhost` may fail tenant resolution. For example, if you normally access a local tenant as `http://YOUR_DEV_CLIENT_HOST:8001`, keep that hostname and port for the dashboard/status route. If no local client hostname exists, configure that mapping to `127.0.0.1` in Windows hosts and the corresponding development application's tenant configuration before browser testing.

1. Log in as an approved WL admin for test tenant A. Open its export panel.
2. Browser Network tools should show `GET /wl_admin/content_export?action=get_status`, with successful application response and allowed datasets. A successful HTTP status alone is insufficient if the application's response body reports failure.
3. Start a small Users export. Browser sends `POST /wl_admin/content_export` with `action=create_export` and `dataset_key=users`; normal UI AJAX supplies `X-Requested-With: XMLHttpRequest`.
4. Observe progress until completed. Starting a second active export for A must not create a duplicate concurrent job.
5. Click the completed part's Download button. Browser sends `action=get_download_url` with export/part IDs to Tornado and then navigates to the export server's HTTPS ticket URL.
6. Open the ZIP, read its README, and compare exported records with the seeded development rows. Structured artifacts may be NDJSON fragments: extract all parts into one directory and use the supplied reconstruction tool if required.
7. Log in as tenant B in another browser profile. Its history must not show A's jobs. A download-ticket request with A's job/part IDs made through B's authenticated Tornado context must fail.
8. Log out, then test the dashboard action. Unauthenticated users and roles outside the approved export roles must not gain export access.

The Node endpoint relies on Tornado for authenticated identity/feature selection; direct signed requests are privileged backend operations, not a substitute for dashboard authorization tests.

The current Users query excludes access levels 0 and 9. Compare its output with that source filter instead of expecting every row in the tenant users table, and seed eligible fake rows when testing it.

On Windows, after extracting ZIP parts into an empty test directory, reconstruction can be run with installed Python:

```powershell
python "D:\VKY\Projects\shaman\export-service\scripts\reassemble.py" "C:\export-testing\extracted"
```

The script refuses an existing reconstruction output. Run it once in a fresh extraction directory and inspect the resulting NDJSON before claiming record accuracy. Use the archive README to understand content-specific reconstruction.

## 6. Exercise Dropbox using real test content

After the synthetic fixture and Users export pass:

1. In development, create a test E-Library/video/live-recording dataset referencing a small Dropbox file readable by the configured app/account, using the application's normal content workflow. Turn on the relevant feature for that test tenant.
2. Export that dataset through the dashboard. Verify the selected tenant's paths/records, successful source download, ZIP content and downloaded bytes/checksum against the original test file.
3. Test another tenant's distinct source file; neither tenant's export should contain the other's content.
4. On disposable test content, exercise a missing/changed source and confirm a controlled warning/failure. Never remove production Dropbox files for this test.

An all-sources-unavailable export should fail. A mixed export with available and unavailable source files can complete with warnings. Confirm the dashboard's final state and content, not only that a worker process exists.

For multi-part behavior without uploading 50 GiB, this single test instance can temporarily use `MAX_PART_BYTES=20971520` (20 MiB). Stop new test submissions and let active jobs finish; edit the protected environment, restart API/worker, then export a disposable file larger than the usable part capacity (for example 30 MiB). Check multiple ZIP parts, segmented-file reconstruction and final checksum. Restore the original setting and restart after the test. Keep the production instance disconnected during this test.

## 7. Expiry and recovery checks

- With an approved test export, request a fresh link; immediately verify HEAD and Range return 200/206. Wait longer than the configured ticket TTL (default 120 seconds); a new request to that old link should return 403. Click Download again and verify the fresh link succeeds.
- A copied, still-valid link can download the same part: links are bearer credentials, not single-use or bound to browser identity. Cross-tenant issuance remains forbidden.
- Download streams already authorized can continue after ticket expiry. A new Range request after expiry requires a fresh ticket.
- Let a disposable export pass its retention window and verify the timer marks artifacts expired and eventually removes their files. Do not shorten a live production TTL or run manual destructive cleanup to test it.
- Restart the worker during an approved small test job and inspect eventual completion/recovery. Avoid restarting Tornado while a manifest is still being transferred; incomplete transfers are not automatically resumed and expire after 30 minutes.
- After a planned reboot, check the data UUID, export cluster, Redis, Nginx, API/worker/timer and another signed test export.

## 8. Pass criteria and useful diagnostics

The export panel's small refresh button spins only during its status request and displays the last successful check time. Automatic active-job polling remains every ten seconds. Export AJAX requests bypass Pace and jQuery global loaders, so they do not trigger the page-wide overlay. After deploying the updated homepage template/JavaScript, restart development Tornado and hard-refresh the browser.

Download progress lives in `export_jobs`: `status`, `file_count`, `downloaded_count`, `failed_count`, `total_bytes`, and `downloaded_bytes`. Individual source entries are in `export_files` (`pending`, `ready`, `failed`); ZIP output state/size is in `export_parts`. The current byte counter advances after each source entry completes, not on every network chunk, so a large file can be downloading while the database total remains unchanged.

```bash
sudo -u postgres psql -p 5443 -d exports_test -c "SELECT id,dataset_key,status,file_count,downloaded_count,failed_count,total_bytes,downloaded_bytes,round(downloaded_bytes::numeric/1073741824,3) AS downloaded_gib FROM export_jobs ORDER BY created_at DESC LIMIT 5;"
```

For a live view, open `sudo -u postgres psql -p 5443 -d exports_test`, execute the same SELECT, then enter `\watch 2`. Press Ctrl+C to stop watching and `\q` to exit. These are read-only checks against the test database.

Testing passes when isolation checks succeed, worker recovery has no recurring failures, the synthetic test succeeds through HTTPS, development Tornado creates a correct test export, Dropbox content downloads correctly, client ownership/expiry checks pass, and complete ZIP contents can be verified/reconstructed.

```bash
sudo journalctl -u export-api -u export-worker -u export-cleanup.service --since '10 minutes ago' --no-pager -o cat
sudo -u postgres psql -p 5443 -d exports_test -c "SELECT id,client_id,dataset_key,status,error_code FROM export_jobs ORDER BY created_at DESC LIMIT 10;"
sudo nginx -t
df -h /data
```

Report the stage, HTTP/application result, export UUID and sanitized error code. Never send environment files, signatures, token URLs or real customer records. No test data is automatically promoted to production: production needs a separately provisioned export database/credentials and a controlled switch after testing completes.
