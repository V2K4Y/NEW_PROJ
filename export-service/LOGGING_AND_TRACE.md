# Trace an export through Windows Tornado, Ubuntu and the browser

The current instrumentation logs stages, request/export IDs, counts and safe error classes/codes. It excludes request bodies, source record contents, Dropbox paths, credentials, raw exception text/tracebacks and signed download URLs. This is export-specific logging; unrelated legacy application logging is outside its scope.

A reservation stuck in `manifest_building` with `chunk_count=0`, `file_count=0` and unchanged `updated_at` has received no chunks/finalization. The Node worker does not process this state. Diagnose Tornado's background task before retrying or stopping browser polling.

## 1. Install the updated logs

On Windows, the local files are already updated:

- `handlers/services/content_export.py`: Tornado source/transfer stages and safe errors.
- `static/js/wl_admin/homepage.js`: opt-in browser tracing and a clearer preparation message.
- `export-service/src/app.js`, `log.js`, `worker.js`: Ubuntu API and worker events.

From Windows PowerShell, replace the server IP and include your normal SSH key option if required:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
ssh exportadmin@NEW_SERVER_PUBLIC_IP "mkdir -p /home/exportadmin/export-log-update"
scp export-service/src/app.js export-service/src/log.js export-service/src/worker.js exportadmin@NEW_SERVER_PUBLIC_IP:/home/exportadmin/export-log-update/
```

On Ubuntu as `exportadmin`, during a quiet test window:

```bash
sudo systemctl stop export-api export-worker
sudo install -o root -g root -m 0644 /home/exportadmin/export-log-update/app.js /home/exportadmin/export-log-update/log.js /home/exportadmin/export-log-update/worker.js /opt/export-service/src/
sudo systemctl start export-api export-worker
curl --fail http://127.0.0.1:3100/ready
```

Keep the already-fixed `storage.js` and `paths.js` in place. No migration, dependency installation or systemd security change is involved. `LOG_LEVEL=info` shows milestones and errors. Temporarily set `LOG_LEVEL=debug` in the Ubuntu environment and restart API/worker to include every status/chunk response if needed; restore info after diagnosis.

Restart your existing Windows development Tornado process so it loads the updated Python module. Its settings already configure console logging; the export logger is `shaman.export`. Use the same development Python environment/start command as usual. If INFO logs are suppressed by another logging setup, explicitly enable that logger at INFO (DEBUG for individual chunk acknowledgements) in your development logging configuration. Do not enable generic HTTP request/body logging for this task.

## 2. Watch three places

### Ubuntu journal

```bash
sudo journalctl -u export-api -u export-worker -f -o cat
```

To search recent history for one export:

```bash
sudo journalctl -u export-api -u export-worker --since '30 minutes ago' --no-pager -o cat | grep -F 'EXPORT_UUID'
```

Pino uses `exportId` and `requestId`; timestamps are epoch milliseconds. Expected milestone events are `export_reserved`, `api_operation`, `manifest_finalized`, `worker_attempt_started`, `source_processing_started`, `packaging_started`, and `export_completed`. A failure includes `worker_attempt_failed` with a sanitized code such as `EPERM`, `42P01` or `insufficient_disk`. The API logs its first chunk at INFO, later successful chunks/status at DEBUG, and all authenticated failed responses at INFO. Unauthenticated failures do not carry an authenticated request ID and are not included in that hook.

### Windows Tornado console

The terminal running Tornado prints `export_event` followed by JSON. Search for the export UUID or the event names below. Correlation keys are `export_id` and `request_id`; these identify the same job/transfer as the Ubuntu camelCase fields.

```text
reservation_received
manifest_scheduled
manifest_started              phase=pool_acquire
source_connection_acquired
source_query_started
first_source_unit_read        absent for an empty source
chunk_acknowledged            DEBUG; zero or more
source_query_finished         chunk_count=N
finalize_started
manifest_finalized
```

`http_response` records the internal operation and status without the URL/body/headers. Successful chunk/status responses are DEBUG; other responses are INFO. Transport retries show `http_retry`, attempt number and exception class.

If preparation fails:

```text
manifest_failed               phase, error_type, sqlstate, export_id
manifest_aborted              if Node accepted the abort
abort_failed                  if the abort also failed
```

SQLSTATE `42P01` indicates a missing source table; `42703` a missing source column; `42501` insufficient source privileges. These are codes from the Tornado source database when the phase is `source_query`, not necessarily the export database.

### Browser developer tools

On your logged-in development client page, open Console and run:

```javascript
sessionStorage.setItem('wlExportDebug', '1');
location.reload();
```

Enable Debug/Verbose messages, Preserve log, and hard-refresh if the old JavaScript is cached. Filter Console by `[WL export]`. Expected events:

```text
create_requested
create_received               exportId/status
status_requested
status_received               IDs/status/counts; no records/tickets
polling_started               intervalMs=10000
...status checks while active...
polling_stopped                when no active job remains
ticket_requested
ticket_received
```

Network tools show the normal status GETs, one create POST, and the later download-ticket POST followed by the ZIP request. The debugger can itself display credentials in a download URL; do not share HAR files, Copy-as-cURL commands or screenshots containing a ticket. Our console trace does not print that URL.

Disable tracing when done:

```javascript
sessionStorage.removeItem('wlExportDebug');
```

## 3. Locate the last completed stage

| Last event seen | What to check next |
|---|---|
| Browser `create_requested`, no `create_received` | Browser response/application error, Tornado handler/feature checks, backend connection |
| Node `export_reserved`, no Tornado `manifest_scheduled` | Tornado create response parsing or process interruption |
| `manifest_scheduled`, no `manifest_started` | Background callback dispatch or Tornado process restarted/stopped |
| `manifest_started`, no `source_connection_acquired` | Source DB pool acquisition/availability |
| `source_query_started`, no first unit/finish/error | Source query, transaction entry, locks, database responsiveness; an empty query should still finish |
| `manifest_failed`, then `abort_failed` | Source failure plus failed communication to Node; job may remain reserved until expiry |
| Tornado chunk attempts, no Node acknowledgement | Signed request HTTP status, network/TLS, API/storage failure |
| `manifest_finalized`, no worker attempt | Redis queue, worker/reconciliation logs |
| `worker_attempt_failed` | Safe error code; inspect permissions, storage, schema or source checks accordingly |
| `export_completed`, UI still active | Browser polling response, JavaScript cache or tenant context |

These logs cannot reconstruct an earlier silent failure. Restarting Tornado also does not resume an existing manifest task: reproduce with a fresh approved test export after the stale reservation has been released.

## 4. Check the stale test reservation safely

Read-only SQL, explicitly on the test database:

```bash
sudo -u postgres psql -p 5443 -d exports_test -c "SELECT now(),id,client_id,request_id,status,chunk_count,file_count,updated_at,expires_at,error_code FROM export_jobs WHERE id='2089d2ad-96fe-43a9-94f1-240d7251adfd';"
sudo systemctl status export-cleanup.timer --no-pager
sudo journalctl -u export-cleanup.service -n 30 --no-pager -o cat
```

The shown reservation was created at 19:06:40 IST on 9 October and its initial deadline was 19:36:40 IST. If it remains untouched past that deadline, normal cleanup should expire it on a subsequent successful timer run. Check the timer and cleanup logs rather than deleting database rows or generated directories manually. A successful source transfer refreshes its reservation when chunks are acknowledged.

Keep status polling active while the backend reports an active job. Zero chunks in preparation do not prove an empty dataset; a truly empty source must still finalize and produce its README ZIP. The browser now says it is waiting for manifest finalization instead of showing only `0/0 files ready`.

## 5. What to send for diagnosis

Send the last few `export_event` lines from Tornado, the corresponding Ubuntu events for the same export UUID, and the browser's stage/status messages. Include the source error class/SQLSTATE if present. No environment file, raw SQL record data, passwords, headers or ticket URLs are needed.
