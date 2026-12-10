# Tornado and WL Admin Export Integration Runbook

**Historical planning document:** for the current implemented code and replacement server, use [the test runbook](../export-service/TESTING.md), [fresh-server guide](../export-service/FRESH_SERVER_SETUP.md) and [full source bundle](wl-admin-export-full-source.md). The demo starting point and proposed API/ticket details below describe an earlier plan; current tickets default to 120 seconds, and download responses use `url`.

> Scope: production changes required in the existing Tornado WL Admin dashboard and its browser JavaScript to use the separate In-House Export Server documented in inhouse-export-server-setup.md. This is an implementation plan and contract. It does not change Tornado code, the Tornado database schema, or the Export Server source code.

## 1. Decision and Target Architecture

Use the existing authenticated WL Admin route as the only browser-facing export boundary:

~~~text
Browser
  -> existing authenticated Tornado route: /wl_admin/content_export
  -> Tornado obtains trusted client/user context and source metadata
  -> private signed call: In-House Export Server
  -> Tornado returns safe status/ticket result
  -> browser downloads short-lived ticket from Export Server Nginx
~~~

The browser must never receive or submit Dropbox paths, Dropbox file IDs, Dropbox tokens, Export Server internal secrets, tenant IDs as authority, or storage paths. Tornado is responsible for all source metadata and tenant checks. The Export Server owns job persistence, long-running work, storage, package parts, and expiry.

The canonical Export Server manifest is documented in docs/inhouse-export-server-setup.md. The Tornado payload must use its top-level envelope and a flat files array. Do not use a dictionary keyed by course_name and file_name as the authoritative file manifest.

## 2. Repository Starting Point

The current implementation is a useful UI/API skeleton, but it is deliberately nonproduction.

| Concern | Existing location | Current behavior | Required production replacement |
|---|---|---|---|
| Tornado route | app.py line 175 | /wl_admin/content_export maps to WLAdminContentExport | Keep the route. Do not add browser-facing Export Server routes. |
| Handler | handlers/wl_admin.py around line 17517 | In-memory DEMO_ACTIVE_JOBS, IOLoop timers, no DB/Dropbox/remote call | Replace demo branches with authorized manifest creation and signed Export Server calls. |
| Authorization decorator | handlers/wl_admin.py on handler methods | userAccessByRole | Keep it and add an explicit export privilege check. |
| Tenant/user context | handlers/base.py prepare | self.eg_hosttable_prefix, self.current_user, self.current_user_name, self.access_level | Use only these server-derived values in all DB and remote requests. |
| Role configuration | handlers/base.py USER_LEVEL_5 | WLAdminContentExport currently appears in user-level permission mapping | Confirm/limit the roles intentionally allowed to export. |
| Dashboard panel | template/wl_admin/homepage.html around line 425 | Five separate dataset buttons and history placeholder | Change to one allowed-dataset selector, one primary export button, status, parts, and history. |
| Dashboard JS | static/js/wl_admin/homepage.js around line 1553 | POST create_export, GET get_status, 10-second demo polling | Keep same-origin Tornado calls, replace demo assumptions, add capability selector/status/download behavior. |
| Feature API | handlers/api.py GenericHandler | Existing get_website_features_status + get_admin_features | Use only to display permitted datasets; enforce the same rules in Tornado export action. |

Do not treat a current successful demo as proof of production readiness. Its state disappears on Tornado restart, is not shared by multiple Tornado processes, does not construct a source manifest, and cannot issue a real download.

## 3. Existing Authentication and Tenant Context

BaseHandler.prepare performs the foundational work before the handler method runs:

1. It derives self.eg_hosttable_prefix from the Host header using whitelabel_clientlist.
2. It rejects a host that is not a known white-label client.
3. It validates the login session against the tenant-scoped eg_<client>_login_session table.
4. It sets self.current_user, self.current_user_name, and self.access_level.
5. userAccessByRole checks that the user is logged in and that the class/method is permitted by USER_ROLES.

Therefore production code must never accept client_id, requester_id, requester_name, access_level, course ownership, or Dropbox information from request arguments. It must derive:

~~~python
client_id = int(self.eg_hosttable_prefix)
requester_id = int(self.current_user)
requester_name = self.current_user_name
requester_access_level = int(self.access_level)
dataset_key = self.get_body_argument('dataset_key')
~~~

The only browser-controlled export input is dataset_key, plus a future explicit optional course filter if that filter is validated against the same client in Tornado.

## 4. Explicit Export Authorization Policy

userAccessByRole is necessary but should not be the only decision for an operation that can export hundreds of GB of client content. Its role mapping is broad and changes over time.

Before production, the product owner must choose an explicit allow-list. Recommended V1 policy:

~~~text
Allowed: client owner/super-admin roles that already have full content-management and data-export responsibility.
Denied: student role 9, assistant/educator/live-only roles, and any role not explicitly approved.
~~~

Implement one named policy near WLAdminContentExport, for example EXPORT_ALLOWED_ACCESS_LEVELS, based on the agreed business role IDs. Check it in both get and post before any metadata query or remote call. Keep userAccessByRole as the first guard and preserve its USER_ROLES entry for the class/method.

The exact permitted access level values must be approved against the existing USER_ROLES business meanings. Do not infer that every level numerically below a threshold is safe. Record every create/download-ticket request in Tornado logs with request_id, client_id, requester_id, access_level, dataset_key, and result, but never log manifest paths, Dropbox IDs, tokens, signatures, or full request bodies.

## 5. Browser API Surface

Keep one Tornado path and use actions. This preserves the established WL Admin style and prevents direct browser access to the Export Server.

| HTTP | Tornado URL/action | Browser body/query | Tornado operation | Success response |
|---|---|---|---|---|
| GET | /wl_admin/content_export?action=get_status | none | Signed status lookup against Export Server for the current client only | active_job, previous_exports, parts, can_create_export |
| POST | /wl_admin/content_export action=create_export | dataset_key | Validate authorization/features; build trusted manifest; submit it to Export Server | export_id, status=QUEUED, request_id |
| POST | /wl_admin/content_export action=get_download_url | export_id, part_id | Reauthorize current client/admin; request a 15-minute part ticket from Export Server | download_url, expires_in_seconds |
| POST | /wl_admin/content_export action=cancel_export | export_id | Optional V1.5 only; request cancellation only for active export owned by client | cancelled status |

Do not add a direct Angular-to-Export-Server create/status endpoint. Top-level navigation to the short-lived download URL is allowed after Tornado has authorized it. It avoids CORS and keeps Node/Nginx responsible for Range requests rather than proxying hundreds of GB through Tornado.

## 6. Feature Discovery and Dataset Selector

Existing WL Admin JavaScript already retrieves:

~~~text
GET /api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features
~~~

from static/js/wl_admin/common.js. It caches the response in the website_features_status cookie for 600 seconds. The endpoint currently supplies/derives flags including ft_allow_video_course, ft_allow_live_classes, ft_allow_live_class_recording, ft_allow_e_library, and ft_allow_test_series.

Use this response only to build the dashboard selector:

| Dataset key | Display condition |
|---|---|
| users | Always show for an export-authorized client admin. |
| video_courses | ft_allow_video_course is true. |
| live_classes | ft_allow_live_classes and ft_allow_live_class_recording are true. |
| e_library | ft_allow_e_library is true. |
| test_series | ft_allow_test_series is true. |

The Tornado create_export action must repeat this check server-side. A stale/modified browser cookie must not enable an export. Add no feature flag to the Export Server; Tornado sends only source files that it was authorized to discover.

Replace the current five individual buttons with:

~~~html
<label for="wl_export_dataset">Export dataset</label>
<select id="wl_export_dataset" class="form-control form-control-sm">
  <option value="">Choose content to export</option>
</select>
<button id="wl_export_create" type="button" class="btn btn-primary btn-sm">
  Create export
</button>
~~~

The selector is visible only when there is no active export. While a job is active, hide or disable the selector/button and show the active status card. This is presentation only; duplicate prevention belongs to Tornado and the Export Server.

## 7. Frontend Flow

On dashboard load:

1. Wait for the existing website_feature_loaded event from static/js/wl_admin/common.js, or request the feature endpoint if the event has already fired.
2. Filter the selector using the flags above.
3. Call GET /wl_admin/content_export?action=get_status.
4. If an active job exists, render its server-supplied status/progress; hide creation controls; begin bounded polling.
5. If no active job exists, show controls; render prior exports and their unexpired parts.
6. Never assume a local progress state is authoritative.

Create flow:

1. Read one dataset_key from the select element.
2. Disable the create button immediately and show Creating export request.
3. POST only action=create_export and dataset_key to Tornado.
4. On 202/accepted success, render returned export_id/status and poll.
5. On 409/conflict response surfaced by Tornado, reload status and show the existing active export instead of creating another.
6. On network failure, re-enable only after a status refresh. The request may have reached Tornado/Export Server even though the browser missed the response.

Polling:

~~~text
Active QUEUED/PREPARING/DOWNLOADING/PACKAGING: every 10 seconds.
Transient status failure: retry after 20, then 40, then maximum 60 seconds.
Document hidden: stop regular polling; refresh immediately on visibilitychange.
READY/READY_WITH_WARNINGS/FAILED/CANCELLED/EXPIRED: stop polling.
Single in-flight request: retain the existing wlAdminExportRequestInFlight guard.
~~~

Use server states exactly, converting only the label for display. Progress should include completed_files, total_files, downloaded_bytes, total_bytes, current phase, failed_files, and warnings. Do not fabricate percentage from timers.

Download flow:

1. The user clicks a part-specific Download button.
2. JavaScript POSTs action=get_download_url, export_id, and part_id to Tornado.
3. Tornado rechecks the current session/client and asks the Export Server for a ticket.
4. Tornado returns only a short-lived URL.
5. JavaScript assigns window.location to that URL. It must not fetch the ZIP using AJAX.
6. The browser uses Nginx HTTP Range support automatically for interruption/resume where supported.

The history table must display dataset label, requested time, status, expiry, size, number of parts, warning count, and a separate download button for every READY part. Never display Dropbox links, local storage paths, or internal job error details.

## 8. Tornado Handler Design

Keep class WLAdminContentExport in handlers/wl_admin.py and preserve the route in app.py. Remove DEMO_ACTIVE_JOBS, DEMO_EXPORT_HISTORY, startDemoProgressFlow, updateDemoJobStatus, and all IOLoop timers only when the real remote implementation is ready in the same deploy.

The handler should have narrow helpers, not one enormous post method:

~~~text
assert_export_permission()
get_allowed_export_datasets()
build_export_manifest(dataset_key)
sign_internal_request(method, path, raw_body, request_id)
call_export_server(method, path, body)
get()
post()
~~~

Responsibilities by action:

### get_status

- Execute userAccessByRole and explicit export permission.
- Derive client_id from self.eg_hosttable_prefix.
- Signed GET or POST to Export Server internal status endpoint with current client_id.
- Return only status rows whose client_id is the derived client ID.
- If Export Server is unavailable, return a safe 503-style application response; do not claim no exports exist.

### create_export

- Execute both authorization checks.
- Parse dataset_key using get_body_argument; validate against a constant allow-list.
- Re-evaluate enabled feature flags server-side.
- Run only dataset-specific tenant-filtered queries.
- Reject a missing Dropbox path/ID or unknown size when that source is required. For optional live recordings, omit nonrecorded schedule rows instead of creating a fake file.
- Build the canonical files array.
- Generate a request_id once before the outbound request. Reuse it for any immediate retry of that same outbound request.
- Sign raw JSON with the dedicated internal HMAC secret, timestamp, nonce, and separate bearer token.
- Use aiohttp ClientTimeout with a short connect timeout and a bounded total request timeout; this call submits metadata only, never 712 GB.
- Handle remote result:
  - 201/202: return queued job.
  - 200 with same request_id: return existing idempotent job.
  - 409 active export: return current job metadata, then frontend refreshes.
  - 400: log safe reason; return validation error.
  - 401/403: log critical internal-auth failure; return generic service error.
  - 5xx/timeout: return retryable service-unavailable response; do not rebuild/submit a second manifest with a new request_id.

### get_download_url

- Do not trust export_id or part_id by themselves.
- Send client_id/requester_id/export_id/part_id in the signed internal request.
- The Export Server must check job.client_id, job status, part ownership, and expires_at.
- Return the temporary URL exactly as supplied. Do not cache it in localStorage or Tornado database.
- Log ticket issuance without logging the ticket itself.

## 9. Manifest Builder Requirements

Build the files array entirely from the already-authorized source data. Every object requires:

~~~json
{
  "source_file_id": "stable-source-content-id",
  "course_id": 88,
  "course_name": "Course display name",
  "folder_path": ["Dataset", "Course", "Module"],
  "file_name": "original display filename.ext",
  "dropbox_file_path": "/trusted/dropbox/path",
  "dropbox_file_id": "id:trusted-id",
  "file_size": 2147483648,
  "metadata": {}
}
~~~

Rules:

- source_file_id must be stable and unique inside the request. Use the relevant existing content/schedule/video/ebook/test material ID, not file_name.
- course_id is required when the source belongs to a course. Do not merge equal display names.
- folder_path is an array of trusted display components, not a slash-concatenated path.
- file_name is the original requested output name. The Export Server resolves collisions safely within its local relative path.
- file_size must be the source’s actual known size. Do not convert unavailable size to zero; either obtain metadata, classify the item as a warning, or block the export according to product policy.
- metadata may include content type, module/class ID/name, study material type, and recording_available. It must not contain credentials.
- Export users as a CSV/XLSX-related logical data file in the manifest only after Tornado creates it or sends a data payload by the separately agreed path. Do not make the Export Server query Tornado data.
- Live classes: query the existing course/schedule relationship under client filtering and include only rows with recording identifiers/path and a recording-available state.
- Test series: distinguish metadata/content files from test database content. The Export Server downloads only Dropbox-addressable files supplied by Tornado; Tornado must decide whether a separate structured test export is permitted.

For every query, tenant filtering must be an explicit predicate using self.eg_hosttable_prefix or an existing origin_wl_id/client ownership relationship. Apply the tenant criterion to the root course and all joins that can otherwise cross tenant ownership. Use bound values for input values. Never use a browser-provided course ID without verifying it belongs to the current client.

## 10. Internal Export Server Calls

Tornado communicates only with the Export Server private internal API. Use configuration, not literal URLs/secrets:

~~~dotenv
INHOUSE_EXPORT_SERVER_URL=https://exports.example.com
INHOUSE_EXPORT_INTERNAL_BEARER_TOKEN=<rotation-capable-secret>
INHOUSE_EXPORT_HMAC_SECRET=<rotation-capable-secret>
INHOUSE_EXPORT_CONNECT_TIMEOUT_SECONDS=5
INHOUSE_EXPORT_TOTAL_TIMEOUT_SECONDS=20
~~~

Store these in the existing deployment secret mechanism/environment, never in handlers/wl_admin.py, a template, JavaScript, or a database feature value.

Required outbound headers:

~~~text
Content-Type: application/json
Authorization: Bearer <internal bearer token>
X-Request-Id: <request id>
X-Internal-Export-Timestamp: <UTC ISO timestamp>
X-Internal-Export-Nonce: <UUIDv4>
X-Internal-Export-Signature: hex(HMAC-SHA256(secret, timestamp + "." + nonce + "." + raw JSON))
~~~

The Export Server accepts a timestamp window of five minutes and stores the nonce in Redis with SET key value EX 300 NX. On HMAC key rotation, both systems accept current and previous keys for a short overlap. Rotate bearer and HMAC keys separately.

The status request must be similarly authenticated. It should return a deliberately small response and pagination for history, for example 20 entries. Never return manifest JSON to the browser.

## 11. Production Response Contract

Tornado should normalize remote errors but preserve a structured result for the frontend:

~~~json
{
  "status": true,
  "result": {
    "data": {
      "active_job": {
        "id": "uuid",
        "dataset_key": "video_courses",
        "dataset_label": "Video Courses",
        "status": "DOWNLOADING",
        "total_files": 2603,
        "completed_files": 912,
        "failed_files": 2,
        "total_bytes": 764504178688,
        "downloaded_bytes": 234504178688,
        "progress_percent": 30,
        "progress_text": "Downloading 912 of 2603 files"
      },
      "previous_exports": [],
      "can_create_export": false,
      "disabled_reason": "An export is currently in progress for this institution."
    }
  }
}
~~~

For READY entries, include only ready parts:

~~~json
{
  "part_id": "uuid",
  "part_number": 1,
  "file_name": "video-courses-part-001.zip",
  "bytes": 53687091200,
  "expires_at": "2026-10-03T12:00:00Z",
  "can_download": true
}
~~~

Do not return a download URL in status. Tickets should be issued only after an explicit click, and expire quickly.

## 12. Duplicate, Idempotency, and Multi-Tab Handling

There are three independent layers:

1. Frontend disables the selector/button immediately after click. This is user feedback only.
2. Tornado sends a request_id and retries an uncertain outbound request with the same ID.
3. Export Server PostgreSQL enforces request_id uniqueness and one active export per client as the authoritative protection.

If two tabs submit different datasets simultaneously, the Export Server must return the active job conflict. Tornado returns that job summary; the frontend refreshes status and does not display it as an unexplained error.

Tornado should not store export jobs in a new local table under the stated constraint. It queries the Export Server for all status/history. This means the Export Server must be available before a new export can be created, and its PostgreSQL database is the source of truth.

## 13. Error Handling and Audit Events

Classify errors:

| Class | Browser message | Tornado log detail | Retry behavior |
|---|---|---|---|
| Invalid dataset/feature disabled | This export is not available. | client/user/dataset | No |
| Not authorized | You do not have permission. | client/user/access level | No |
| Manifest source missing | Some content is unavailable. | source IDs, safe count | Product policy: warning or block |
| Internal auth rejected | Export service unavailable. | request_id, HTTP code; no secret | No automatic broad retry |
| Export Server timeout | Service temporarily unavailable. | request_id, timeout class | Refresh status, then retry only same request_id |
| Job failed after queue | Export failed; contact support. | export_id/status/error code | User creates new request only after failure analysis |
| Ticket expired | Download link expired; request a new one. | export_id/part ID | Get new ticket |

Audit events must include EXPORT_REQUESTED, EXPORT_SUBMITTED, EXPORT_STATUS_READ, EXPORT_TICKET_ISSUED, EXPORT_CANCEL_REQUESTED, and EXPORT_REJECTED. Use existing application logging/audit facilities where available; do not put secrets or raw Dropbox paths in audit logs.

## 14. Frontend Implementation Checklist

1. Replace individual .js-content-export buttons in template/wl_admin/homepage.html with one select and one button.
2. Keep the existing status/history region; add a parts table and explicit Download buttons.
3. Register initWLAdminContentExports from the existing homepage JavaScript initialization.
4. Wait for website_feature_loaded, then populate the select from cached/fetched allowed features.
5. Always call get_status after page load, create result, a conflict, visibility restoration, and a transient error.
6. Poll only active state and only one request at a time.
7. Render values with jQuery text(), not HTML insertion, for all server-provided labels/messages.
8. Set aria-live=polite on status text; ensure disabled buttons explain why.
9. Use window.location for a one-time download ticket; never AJAX-download a 50 GB part.
10. Clear polling on page teardown/unload and when job reaches terminal state.
11. Do not cache tickets, export IDs alone as authorization, or full history in localStorage.
12. Test desktop/mobile CoreUI layout and no-JavaScript fallback message.

## 15. Tornado Implementation Checklist

1. Retain app.py route /wl_admin/content_export.
2. Retain BaseHandler inheritance and userAccessByRole.
3. Confirm WLAdminContentExport in the intended USER_ROLES mappings; add explicit export allow-list.
4. Add deployment configuration for Export Server URL/timeouts/bearer/HMAC secrets.
5. Implement server-side feature determination.
6. Replace demo state/timers with remote status/create/ticket calls.
7. Implement per-dataset manifest builders using only existing tenant-filtered queries.
8. Validate all manifest values and cap number/files/total metadata size before outbound request.
9. Construct a stable request_id and nonce; sign raw JSON exactly once per request/retry.
10. Use one shared aiohttp session/client lifecycle rather than creating an unbounded session per request if the application already has a suitable lifecycle location.
11. Enforce timeout, certificate validation, and hostname verification. Do not set ssl=False.
12. Normalize remote errors and prevent traceback/secret disclosure.
13. Add structured audit logs and operational metrics.
14. Deploy first with a small pilot client/dataset and a strict maximum manifest size.
15. Remove demo-only code only after real status/create/download smoke tests pass.

## 16. Tests Before Production

### Authentication and authorization

- Unauthenticated request to every action redirects/rejects as current userAccessByRole behavior requires.
- Role outside approved export allow-list receives forbidden response.
- Client A cannot create, read status, or obtain a ticket for Client B export ID.
- Browser-provided client_id/requester_id is ignored or rejected.
- Feature-disabled dataset is unavailable both in selector and Tornado POST.

### Manifest integrity

- Duplicate course names, duplicate filenames, nested folder names, special characters, and 0-byte legitimate files.
- Missing Dropbox ID/path and unknown size follow approved warning/block policy.
- Live class schedule without a recording is omitted.
- A course ID from another tenant never appears in the manifest.
- Build a known 10-file manifest and compare counts, paths, IDs, and total bytes.

### Remote API behavior

- Valid HMAC/bearer/nonce request succeeds.
- Replayed nonce is rejected.
- Stale timestamp is rejected.
- Invalid signature is rejected without secret logging.
- Tornado timeout after remote acceptance: retry with same request_id; only one remote job exists.
- Concurrent browser tabs: one active client job, second receives conflict/current status.

### Frontend and download

- Create controls disable during active job and reappear only for terminal state.
- Page reload resumes real status, not local timer state.
- Polling stops for READY/FAILED/EXPIRED and while page is hidden.
- A ticket works only for its expected part/client and expires.
- Download works as browser navigation; interruption/resume produces HTTP 206 from Nginx.
- A 712 GB-sized test is staged only after small, 10-file, 100-file, and 5–10 GB tests pass.

## 17. Hosting and Network Decision

Yes, the In-House Export Server must run on a machine that is continuously reachable by the components that need it. A public IP can work, but it is not enough by itself and it is not the preferred exposure model.

Recommended production topology:

~~~text
Public Internet
  -> https://exports.example.com:443
     -> Nginx only exposes short-lived browser download route
Tornado private IP/VPN
  -> Nginx /internal/ allow-listed route
     -> Node API bound to 127.0.0.1
Node worker/API
  -> PostgreSQL and Redis bound to 127.0.0.1
Local export storage
  -> not publicly mapped
~~~

Best option: deploy the Export Server in a datacenter/private network or cloud VPC reachable from Tornado through a private address, VPN, site-to-site WireGuard/IPsec, or private peering. Its browser download Nginx endpoint can still be public on HTTPS, while its /internal API is limited to Tornado's private IP/CIDR.

A public-IP in-house server can be acceptable when all of the following are true:

- It has a stable public IP and DNS name.
- Only TCP 443 is public; SSH is restricted to administrator IPs/VPN.
- Nginx allows /internal only from Tornado's fixed public egress IP or VPN CIDR.
- Node port 3000, PostgreSQL 5432, Redis 6379, and /data/exports are never public.
- TLS is valid and renewed automatically.
- Tornado still sends bearer/HMAC/timestamp/nonce authentication; IP allow-list is defense in depth, not the sole security control.
- The server has reliable power, hardware monitoring, backups, 1 Gbps-class network egress, and capacity/RAID appropriate for multi-terabyte temporary data.
- The network provider permits and can sustain very large customer downloads without unsuitable data caps or shaping.

Do not expose the internal create/status/ticket endpoints to browsers merely because the host has a public IP. Do not put the Export Server behind a generic public URL without Nginx location rules. Do not proxy the 712 GB download through Tornado; use the short-lived Export Server Nginx ticket URL.

A cloud VM, DigitalOcean, AWS, or on-premises physical host uses the same application protocol. The decision changes operations:

| Hosting choice | Benefits | Costs/risks |
|---|---|---|
| On-premises/in-house | Existing storage may reduce recurring object-storage cost; direct control | You own redundant disks, power, Internet uptime, DDoS/network exposure, spares, monitoring, and off-site DB backups. |
| Cloud VM plus block storage | Easier provisioning, snapshots, network/DNS, replacement host | Storage/egress billing can be material for 712 GB exports; must price bandwidth and volumes before selecting. |
| Hybrid | Private worker/storage with public download gateway/VPN | More network and operational complexity. |

For V1, use a dedicated Ubuntu server with separate local export storage, a stable DNS name, private Tornado-to-Export-Server connectivity where possible, and Nginx public HTTPS only for short-lived authorized downloads.

## 18. Go-Live Order

1. Approve export role allow-list and each dataset’s ownership/query policy.
2. Finalize the canonical files manifest with Tornado and Export Server teams.
3. Provision and harden the Export Server using the companion runbook.
4. Configure private networking, DNS, TLS, source-IP allow-list, bearer/HMAC secrets, and rotation process.
5. Implement the remote status/create/ticket actions in WLAdminContentExport.
6. Replace dashboard dataset buttons with feature-driven selector/status/parts UI.
7. Unit-test tenant filters/manifest builders.
8. Run integration tests against a nonproduction Dropbox/client.
9. Test timeout/idempotency, worker restart, disk failure, expiry, and range download.
10. Pilot one small client and limit active jobs/concurrency.
11. Monitor logs, export duration, queue depth, Dropbox responses, disk, and network.
12. Expand dataset/client availability only after operational acceptance.

# Decisions / Assumptions

1. The current repository route and UI are a demo shell, not a production Export Server integration.
2. No Tornado database migration is required or proposed; Export Server state remains in its independent PostgreSQL database.
3. The browser sends only dataset_key and export/part identifiers. Tornado derives every trusted identity and source-metadata field.
4. The canonical manifest is a flat files array. The earlier nested dataset_data dictionary is rejected as the authoritative payload because it loses stable identity and hierarchy.
5. Existing get_admin_features is used for UI visibility but never substitutes for server-side authorization/feature validation.
6. Exact access levels permitted to export require business approval; the document deliberately does not guess the privilege policy.
7. A public IP can support this design, but the internal API is restricted and the Export Server must still be hosted as an always-on, secured, monitored machine.
