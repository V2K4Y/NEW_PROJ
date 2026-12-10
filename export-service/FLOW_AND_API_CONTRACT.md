# Export flow, UI behavior and API contract

**Historical flow:** the implementation now uses a complete local manifest and one streaming upload. Follow [SINGLE_REQUEST_DEPLOYMENT.md](SINGLE_REQUEST_DEPLOYMENT.md) for current behavior and deployment. The chunk routes documented below remain for compatibility; the dashboard no longer polls on a timer.

This describes the current implementation in `static/js/wl_admin/homepage.js`, `handlers/wl_admin.py`, `handlers/services/content_export.py` and `export-service/src/`. Example IDs, names and file paths below are illustrative. Defaults can be overridden by the installed environment file.

## What the client sees

```text
Client data exports                            [↻ Refresh]

Dataset: [Select dataset... ▼]                  [Export: disabled]
Choose a dataset before creating an export.

After choosing Test Series:
Dataset: [Test Series ▼]                        [Export]

After clicking Export:
Test Series: Manifest building
[progress bar]
Preparing export data on Tornado; waiting for manifest finalization.
Last checked: 7:06:40 PM                         [↻ small spinner during refresh]

After completion:
Previous exports
Test Series | [Download part 1 (size)] | Completed | expiry
```

Opening the page loads permissions and status; it does not create an export. Previously, the browser selected Users because it was the first dropdown option. The dropdown now requires an explicit selection. Choosing a dataset also does not submit anything: clicking Export submits exactly that dataset. A Test Series export never implicitly includes a Users export.

An existing valid selection survives status refreshes. An active job disables creation for all datasets belonging to that client. The small refresh icon spins only while fetching status. Polling runs every 10 seconds while an active job exists, pauses when the page is hidden, and stops when there are no active jobs. Only one status request may be in flight. Download progress in the panel is export preparation progress, not the client's browser download progress.

## End-to-end sequence

```mermaid
sequenceDiagram
    actor Client
    participant UI as Dashboard
    participant T as Tornado (Windows dev / production)
    participant S as Node API (Ubuntu)
    participant DB as Export PostgreSQL
    participant Q as Redis / BullMQ
    participant W as Node worker
    participant D as Dropbox
    participant N as Nginx / disk
    Client->>UI: Choose one dataset, click Export
    UI->>T: POST create_export + dataset_key
    T->>T: Validate login, client, role, feature permissions
    T->>S: Signed POST /internal/exports/create, files=[]
    S->>DB: Reserve job: manifest_building
    S-->>T: created + job ID
    T-->>UI: Return reservation promptly
    T->>T: Background source query in read-only snapshot
    loop Bounded chunks, sequence 0..N-1
        T->>S: Signed POST /JOB/chunks
        S->>DB: Persist descriptors or record bytes + receipt
        S-->>T: Acknowledge chunk
    end
    T->>S: Signed POST /JOB/finalize, chunk_count=N
    S->>DB: Set queued
    S->>Q: Enqueue job ID
    Q->>W: Deliver job
    W->>DB: Set downloading, update file counters
    opt Media dataset
        W->>D: Resolve and stream source files
    end
    W->>N: Write local source files / record fragments
    W->>DB: Set packaging
    W->>N: Create independently extractable ZIP parts
    W->>DB: Set completed or completed_with_warnings
    UI->>T: GET get_status every 10s while active
    T->>S: Signed POST /internal/exports/status
    S-->>UI: Via Tornado: status, counts, parts
    Client->>UI: Click Download part
    UI->>T: POST get_download_url + export_id + part_id
    T->>S: Signed POST /JOB/download-ticket
    S-->>T: Short-lived signed ticket
    T-->>UI: HTTPS download URL
    UI->>N: GET /api/v1/download/TICKET
    N->>S: Validate ticket / tenant / part / expiry / file
    S-->>N: X-Accel-Redirect to internal file location
    N-->>Client: ZIP bytes, HEAD / Range supported
```

The source database belongs to Tornado. The Ubuntu PostgreSQL database stores export jobs and transfer data, not a replica of the source application database. For testing, use `exports_test`, role `exportsrv_test`, PostgreSQL port 5443 and Redis database 3; keep development Tornado connected to its development source database.

## Why reservation precedes the manifest

The initial request records a durable job ID and takes the client lock before querying potentially large source data. This prevents concurrent tabs from starting different exports, gives the browser a quick response, and permits bounded transfers instead of one giant HTTP request. The worker cannot process an unfinished manifest: only finalization queues the job.

`files: []` on create means "manifest not supplied yet", not "the dataset is empty". The source query may still be waiting for a database connection or reading its first record. Successful queries with zero records still call finalize with `chunk_count: 0`, and the worker creates a README ZIP. Zero files is therefore not a reason to stop polling or change status automatically.

There is a reliability limit: Tornado's transfer runs in an in-process `IOLoop.spawn_callback`, not a durable transfer queue. Restarting Tornado can abandon it. A caught transfer error attempts abort; an interrupted process cannot do that. The reservation expires 30 minutes after creation or its latest accepted chunk, and cleanup later marks it expired. For automatic recovery across Tornado restarts, a durable source-side dispatcher with persisted transfer state would be a further implementation change; it is not implemented today.

## Dataset-specific source and artifacts

| Selected key | What Tornado reads | What is transferred to Node | Dropbox needed for this job? |
|---|---|---|---|
| `users` | Tenant user table: ID, name, email, phone, access level, creation date; excludes access levels 0 and 9 | UTF-8 NDJSON bytes in Base64 chunks | No |
| `test_series` | Client-owned tests and test metadata, including questions/answers/configuration | UTF-8 NDJSON bytes in Base64 chunks | No |
| `video_courses` | Client-owned courses and video records | File descriptors with Dropbox path/ID and size | Yes |
| `live_classes` | Client-owned courses and recordings with stored Dropbox references | Recording file descriptors | Yes |
| `e_library` | Client-owned ebook courses/files | Ebook file descriptors | Yes |

Users is available without a media feature flag. Other datasets require their feature permissions; Test Series also checks cached test availability. Permissions are checked server-side, and the UI additionally filters its dropdown using dashboard feature flags. Availability checks do not guarantee that the final source query will contain records.

Structured fragments may split a JSON record or a UTF-8 character. Concatenate fragments in numerical order as binary bytes before parsing NDJSON. `scripts/reassemble.py` and the archive README explain reconstruction. For these datasets, `file_count` counts stored artifact fragments, not user rows or test rows. Media `file_count` counts manifest source entries.

## Browser → Tornado calls

All routes below are relative to the logged-in dashboard origin, including Windows development. The browser uses its existing login cookie and jQuery's `X-Requested-With: XMLHttpRequest` header. If an Origin header is supplied on POST, it must match Tornado's request origin. The browser never receives the internal token, HMAC key, Dropbox credentials, or authority to choose a client ID.

| Trigger | Method and path | Body |
|---|---|---|
| Panel initialization | GET `/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features` | None |
| Page open / refresh / active polling | GET `/wl_admin/content_export?action=get_status` | None |
| Click Export after selection | POST `/wl_admin/content_export` | Form body shown below |
| Click a completed part | POST `/wl_admin/content_export` | Form body shown below |

Create request, `Content-Type: application/x-www-form-urlencoded`:

```text
action=create_export&dataset_key=test_series
```

Download-link request, same content type:

```text
action=get_download_url&export_id=11111111-1111-4111-8111-111111111111&part_id=22222222-2222-4222-8222-222222222222
```

Tornado responses use the application's wrapper: inspect `response.status` and `response.result.data`, not just HTTP 200. Create data includes `created`, `job`, and `message`. Status data includes `can_create_export`, `disabled_reason`, `allowed_datasets`, `active_jobs`, and `previous_exports`; each job includes status, counts, byte totals, progress, dates and parts. Download-link data is `{ "url": "https://exports.edugorilla.org/api/v1/download/<ticket>" }`.

## Tornado → Node calls and full example bodies

Base URL: `https://exports.edugorilla.org`. All internal operations below use POST and `Content-Type: application/json`. These illustrative bodies use one trusted identity:

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1
}
```

Tornado derives this identity from the authenticated handler and tenant context. It never copies a client ID from the browser. Every internal request carries:

```text
Authorization: Bearer <INTERNAL_TOKEN>
X-Request-Id: <UUID>
X-Internal-Export-Timestamp: <current UTC ISO timestamp>
X-Internal-Export-Nonce: <fresh UUID>
X-Internal-Export-Signature: <hex HMAC-SHA256>
Content-Type: application/json
```

Signature input is the exact UTF-8 bytes of `timestamp + "." + nonce + "."`, followed by the exact JSON request bytes, using `HMAC_SECRET`. Do not reformat JSON after signing. Create, chunks, finalize and abort share the transfer request UUID; retries use fresh nonce/timestamp/signature. Status and ticket requests receive independent request UUIDs. The existing `ExportClient.call()` implements signing and bounded retries; callers should use it rather than hand-roll headers.

### 1. Reserve: `/internal/exports/create`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1,
  "request_id": "33333333-3333-4333-8333-333333333333",
  "requested_at": "2026-10-10T12:00:00+00:00",
  "dataset_key": "test_series",
  "dataset_label": "Test Series",
  "files": []
}
```

`request_id` must match `X-Request-Id`. Successful new reservation returns `created: true` and a `manifest_building` job. An existing active export returns `created: false` with that job; Tornado does not start a second transfer. Same-request retries reuse the reservation with identity/dataset checks.

### 2a. Media chunks: `/internal/exports/<job_id>/chunks`

Use this body for Video Courses, Live Class Recordings or E-Library, not Users/Test Series. The example assumes a job reserved for `video_courses`.

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1,
  "sequence": 0,
  "files": [
    {
      "source_file_id": "video_courses:10:20:Chapter 1",
      "course_id": 10,
      "course_name": "Example Course",
      "folder_path": ["Video Courses", "Example Course", "Chapter 1"],
      "file_name": "Lesson 1.mp4",
      "dropbox_file_path": "/example/course/lesson-1.mp4",
      "dropbox_file_id": "id:ExampleFile123",
      "file_size": 1048576,
      "metadata": {"content_type": "video", "recording_available": false}
    }
  ]
}
```

Tornado batches 50 descriptors; Node accepts at most 100 per chunk. `file_size` is bytes, converted from stored MiB metadata by Tornado. Sequence starts at 0 and increases only after acknowledgment. Path/ID example values must be replaced by real source metadata.

### 2b. Structured chunks: same `/internal/exports/<job_id>/chunks`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1,
  "sequence": 0,
  "artifact_b64": "eyJpZCI6MX0K"
}
```

This example decodes to `{"id":1}` plus a newline. Real Users/Test Series chunks contain the fields described above, up to 131072 decoded bytes per chunk. Base64 transfers bytes safely inside JSON; it is not encryption. Do not combine `files` and `artifact_b64` in a chunk. Node stores structured bytes in the export database until the worker writes artifact fragments.

### 3. Finalize: `/internal/exports/<job_id>/finalize`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1,
  "chunk_count": 1
}
```

For one chunk (sequence 0), count is 1. For no records, count is 0. Node checks every expected receipt, commits `queued` in PostgreSQL, then enqueues the job ID in Redis. Worker reconciliation repairs a failed queue handoff. Receiving the create response alone never queues the job.

### 4. Poll status: `/internal/exports/status`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1
}
```

Node returns only that client's active jobs and up to 20 historical jobs. Tornado adds `allowed_datasets` before returning the wrapped result to the browser. This reads status; it neither starts nor advances a job.

### 5. Abort failed transfer: `/internal/exports/<job_id>/abort`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1
}
```

Tornado invokes this on a caught manifest error with the original transfer request UUID. It changes an open manifest to `failed` with `transfer_failed`. There is no browser cancellation button/API implemented by this panel.

### 6. Mint download ticket: `/internal/exports/<job_id>/download-ticket`

```json
{
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Client Admin",
  "requester_access_level": 1,
  "part_id": "22222222-2222-4222-8222-222222222222"
}
```

Node verifies tenant ownership, completed status, ready part, retention expiry, mounted storage, actual file and size. It returns `ticket` and `expires_in` (default 120 seconds). Tornado constructs the public link. The browser navigates to it with GET; HEAD and Range requests are supported through Nginx. No request body or internal bearer token is sent to the public download endpoint.

## Status transitions and progress

```mermaid
stateDiagram-v2
    [*] --> manifest_building: Reservation
    manifest_building --> queued: Source finished + all chunks finalized
    manifest_building --> failed: Transfer abort
    queued --> downloading: Worker obtains job lock
    downloading --> packaging: Available sources written locally
    packaging --> completed: ZIP parts ready
    packaging --> completed_with_warnings: ZIP ready, some sources unavailable
    downloading --> failed: Unrecoverable / retries exhausted
    packaging --> failed: Unrecoverable / retries exhausted
    manifest_building --> expired: TTL + cleanup
    queued --> expired: TTL + cleanup
    downloading --> expired: TTL + cleanup after lock release
    packaging --> expired: TTL + cleanup after lock release
    completed --> expired: Retention cleanup
    completed_with_warnings --> expired: Retention cleanup
```

Retries can repeat downloading/packaging work; stages are not a strictly monotonic clock. Completed progress is 100%, packaging is 90%, and earlier progress is `floor(80 * (downloaded_count + failed_count) / max(1, file_count))`. This is a count-based estimate. Failed source entries advance this estimate too. `downloaded_bytes` counts successfully finished source files/fragments, not live network bytes for an in-progress file and not bytes downloaded by the client.

During manifest building, count and bytes grow as chunks arrive, but status remains unchanged until finalize. If count remains zero, use the Tornado trace to distinguish pool wait, source query wait, an empty finished query, or an interrupted transfer. See [LOGGING_AND_TRACE.md](LOGGING_AND_TRACE.md). Passing `/ready` alone does not prove the full pipeline works: use the acceptance test and a real Tornado export.

## Constraints and edge cases

| Case | Current control / behavior |
|---|---|
| Double click, two tabs, two datasets | Immediate UI disable plus database client lock and one-active-job constraint. One active export per client across all datasets. |
| Wrong client or forged browser IDs | Identity derived by Tornado; Node checks tenant ownership. Different-client jobs/parts are unavailable. Transfer writes also require the original requester and request UUID. |
| Disallowed dataset / role | Tornado feature checks plus role validation; Node permits validated requester access levels 0–5. |
| Replayed or changed private request | Bearer + HMAC, timestamp within five minutes, Redis nonce replay protection. Identical chunk retries use stored raw-body digest; changed bytes at the same sequence conflict. |
| Missing or out-of-order chunks | Contiguous sequence required; finalize count must match stored receipts. Conflicts reject with 409. |
| Oversized transfer | 1 MiB HTTP body maximum; structured chunk at most 128 KiB decoded; 1,000,000 manifest entries/fragments; 1.5 TiB declared total source bytes. Actual downloaded sizes also checked. |
| Request burst | Node shared limit 6000 authenticated internal requests/minute. Public downloads have Nginx request/connection limits. |
| Browser closes or network drops | Reservation/worker continue independently. Status recovers job visibility. A create retry checks the active job before starting more work. |
| Tornado crashes during manifest | In-memory callback is lost; reservation TTL and cleanup release it. Automatic source transfer resume is not implemented. |
| Empty source | Finalize zero chunks; worker creates README ZIP and completes. No indefinite manifest waiting merely because the dataset is empty. |
| Source changes while building | Tornado uses a read-only repeatable-read transaction. Media worker checks Dropbox identity/revision and size; unavailable/changed sources can become warnings. |
| Some / all media unavailable | Some failures produce `completed_with_warnings` with available files; all listed sources unavailable fails. This differs from a genuinely empty dataset. |
| Disk full / wrong mount | Required ext4 UUID and real paths checked; free-space reserve default 200 GiB and capacity preflight; filesystem/write failures trigger failure/retry. Estimate cannot guarantee capacity under unrelated disk use. |
| Concurrent processing | One global export worker lock, per-job locks, Dropbox concurrency 3. Other clients can reserve/queue while one is processed. |
| Queue write fails after database commit | Queued job remains durable in PostgreSQL; worker reconciliation runs about every 30 seconds. |
| Worker errors | BullMQ up to four attempts with exponential backoff beginning at 10 seconds; exhausted retries mark failure. |
| Huge file / name collision | ZIP64; each part limited to 50 GiB by default. Oversized media split into numbered segments; UUID-based names and metadata mapping avoid collisions. Ordinary files kept together. |
| Path traversal / symlinks | Validated paths/IDs, storage realpath checks, Nginx internal alias and symlink restrictions. Public direct protected paths cannot serve files. |
| Retention | Manifest lease 30 minutes refreshed by accepted chunks; queued job TTL 72 hours by default; successful completion resets retention to 72 hours. Cleanup normally runs every 15 minutes and obtains job locks. |
| Ticket theft / sharing | Ticket binds client/job/part and expiry cryptographically, but is a bearer credential: whoever holds a valid URL can use it. It is neither single-use nor tied to a browser session/IP. |
| Expired link / resume | Mint a fresh link through authenticated Tornado. A stream already authorized may continue past ticket expiry; new requests need a valid ticket. |
| IP allowlist | Apply future production/development IP rules only to `/internal/`. Public signed download links must remain accessible to client IPs. Currently private API networking is unrestricted but authentication remains mandatory. |
| Confidential logs | Correlate opaque request/job IDs and safe stages/codes; suppress ticket-bearing access logs. Do not log raw bodies, source data, credentials or download URLs. |

The current auth boundary for a download is authenticated ticket issuance followed by possession of that ticket. Requiring the same logged-in client on every download GET would require another design; do not describe the current bearer URL as session-bound access.

## Ubuntu database visibility

`export_jobs`: aggregate stage, `file_count`, `downloaded_count`, `failed_count`, `total_bytes`, `downloaded_bytes`, timestamps and error code. `export_files`: individual source/fragment outcomes. `export_parts`: ZIP generation status and part sizes. `export_chunks`: transfer receipt sequences/digests. None of these tracks the client's browser download percentage.

Run as `exportadmin` with sudo, against the isolated test database:

```bash
sudo -u postgres psql -p 5443 -d exports_test
```

Inside psql, substitute the actual job UUID:

```sql
SELECT id, dataset_key, status, chunk_count, file_count,
       downloaded_count, failed_count, total_bytes, downloaded_bytes,
       updated_at, expires_at, error_code
FROM export_jobs
WHERE id = '11111111-1111-4111-8111-111111111111';
\watch 2
```

Ctrl+C stops watching; `\q` exits psql. Use [TESTING.md](TESTING.md) for worker/file/part queries and isolated end-to-end checks.

## Applying the explicit dataset-selection fix

The UI fix is in `static/js/wl_admin/homepage.js` in the Tornado project. It does not change the Node service, database schema or Ubuntu units. For Windows development, serve the updated project and hard-refresh the dashboard (Ctrl+F5); restart Tornado if needed to reload cached assets. For production, deploy this JavaScript through the normal Tornado/static-asset deployment path and invalidate any asset cache. Copying only `/opt/export-service` to Ubuntu does not update the dashboard JavaScript.

Verify: initial dropdown shows Select dataset; Export is disabled; selecting Users does not issue a POST; clicking Export sends only `dataset_key=users`; selecting Test Series sends only `dataset_key=test_series`; a status refresh preserves a chosen dataset; an active job prevents another creation. This change does not delete or alter any existing export.
