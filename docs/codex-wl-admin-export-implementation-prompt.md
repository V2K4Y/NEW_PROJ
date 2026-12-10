# Codex Prompt: WL Admin Export

Use this prompt to implement the production export system from the repository root.

Do not only write a plan. Inspect the repository, implement the frontend, Tornado integration, Node export service, database, queue, workers, Nginx, systemd, security, tests, and deployment documentation.

## Constraints

- Do not modify the Tornado database schema.
- Do not add an export_jobs table to Tornado.
- Do not give the Node service access to the Tornado database.
- Do not trust browser tenant or Dropbox values.
- Do not expose Dropbox credentials or /data/exports.
- Do not buffer large files in memory.
- Do not use unbounded parallel downloads.
- Do not create one huge ZIP.
- Preserve unrelated worktree changes.
- Follow existing BaseHandler, userAccessByRole, asyncpg, write_api_response, CoreUI, template, and jQuery conventions.
- Inspect current code before editing; the current export handler is a demo and must be replaced.

## Existing integration points

Inspect:

- app.py route /wl_admin/content_export
- handlers/wl_admin.py class WLAdminContentExport
- handlers/base.py BaseHandler.prepare, userAccessByRole, USER_ROLES
- template/wl_admin/homepage.html
- static/js/wl_admin/homepage.js
- static/js/wl_admin/common.js
- handlers/api.py GenericHandler get_admin_features

The browser must call only the existing Tornado route. The browser must never call the internal Node API directly.

## Frontend

Implement one dataset selector, one Create export button, active progress, previous exports, and per-part download buttons.

Use the existing feature response from:

~~~text
/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features
~~~

Gate datasets as follows:

~~~text
users: approved export role
video_courses: ft_allow_video_course
live_classes: ft_allow_live_classes and ft_allow_live_class_recording
e_library: ft_allow_e_library
test_series: ft_allow_test_series
~~~

Use these same-origin actions:

~~~text
GET  /wl_admin/content_export?action=get_status
POST /wl_admin/content_export action=create_export dataset_key=<dataset>
POST /wl_admin/content_export action=get_download_url export_id=<id> part_id=<id>
~~~

Poll active jobs every 10 seconds with one request in flight. Pause polling while the document is hidden. Refresh on visibilitychange. Stop polling for terminal states. Use window.location for downloads, never AJAX-download a large ZIP.

## Tornado

Keep WLAdminContentExport and @userAccessByRole. Derive trusted values only from:

~~~python
client_id = int(self.eg_hosttable_prefix)
requester_id = int(self.current_user)
requester_name = self.current_user_name
requester_access_level = int(self.access_level)
~~~

Add an explicit approved export-role allow-list. Validate the dataset and feature server-side. Build the manifest from existing tenant-filtered queries. Use bounded aiohttp timeouts and certificate validation. Never log tokens, signatures, complete request bodies, or sensitive Dropbox data.

Use this manifest:

~~~json
{
  "request_id": "stable-uuid",
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Institution Admin",
  "requester_access_level": 5,
  "requested_at": "2026-10-05T12:00:00Z",
  "dataset_key": "video_courses",
  "dataset_label": "Video Courses",
  "files": [
    {
      "source_file_id": "stable-content-id",
      "course_id": 88,
      "course_name": "Physics 2026",
      "folder_path": ["Video Courses", "Physics 2026", "Chapter 1"],
      "file_name": "Introduction.mp4",
      "dropbox_file_path": "/full/dropbox/path",
      "dropbox_file_id": "id:abc123",
      "file_size": 2147483648,
      "metadata": {
        "content_type": "video",
        "recording_available": true
      }
    }
  ]
}
~~~

Use a flat files array. Do not key by course_name or file_name. Inspect getDropboxAppsBasePaths and prepend a stored relative Dropbox path exactly once. Normalize sizes to exact bytes; inspect existing code because some upload paths store MB.

Inspect current queries/tables for:

~~~text
eg_video_courses
eg_video_course_and_video_mapping
eg_video_courses_dropbox_videos
eg_course_videos_classification
eg_live_class_courses
eg_zoom_scheduled_live_classes
eg_ebook_courses
eg_ebook_course_and_ebook_mapping
eg_ebook_courses_dropbox_ebooks
eg_ebook_course_classification
eg_tests
eg_test_meta
eg_<client_prefix>_users
~~~

Include recorded live rows only when path and file ID are present. For Users/Test Series, implement structured CSV/JSON artifact transfer using bounded signed chunks if the records do not fit in one request.

## Internal authentication

Implement these headers:

~~~text
Authorization: Bearer <internal-token>
X-Request-Id: <request-id>
X-Internal-Export-Timestamp: <UTC timestamp>
X-Internal-Export-Nonce: <UUID>
X-Internal-Export-Signature: HMAC-SHA256(secret, timestamp + "." + nonce + "." + raw-body)
~~~

Use separate bearer/HMAC secrets, previous-key rotation support, five-minute timestamp validation, constant-time comparison, and Redis SET NX EX 300 nonce replay protection. Reuse request_id for uncertain retries. Enforce unique request_id and one active job per client in the Node database.

## In-House Node service

Create a separate project at /opt/export-service using Node LTS, Fastify, PostgreSQL, Redis, BullMQ, official Dropbox SDK/OAuth refresh, Undici streams, Archiver ZIP64, Pino, Nginx, and systemd.

Provide complete source for:

~~~text
src/config.js
src/log.js
src/db.js
src/auth.js
src/paths.js
src/storage.js
src/repositories.js
src/queue.js
src/dropbox.js
src/packaging.js
src/app.js
src/server.js
src/worker.js
src/cleanup.js
migrations/001_initial.sql
package.json
.env.example
systemd/*.service
systemd/*.timer
nginx/export-service.conf
~~~

Endpoints:

~~~text
POST /internal/exports/create
GET or POST /internal/exports/status
POST /internal/exports/:id/download-ticket
GET /api/v1/download/:short-lived-ticket
GET /health
GET /ready
~~~

Use independent PostgreSQL tables export_jobs, export_files, and export_parts with tenant ownership, states, counters, expiry, indexes, retries, and errors.

Implement Dropbox response stream to .part file with stream.pipeline, exact-size verification, and atomic rename. Implement rate limiting, Retry-After, exponential backoff, bounded concurrency, worker restart recovery, graceful shutdown, disk preflight, ZIP64 multipart packages, cleanup, and path traversal protection.

## Existing server storage

The server is already configured as:

~~~text
/dev/mapper/ubuntu--vg-ubuntu--lv -> /      ext4, 100 GB
/dev/mapper/ubuntu--vg-data--lv   -> /data  ext4, 3.4 TB
/data/exports
~~~

Use:

~~~dotenv
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=3502f91a-34d7-41b3-b177-c013fadad13e
MAX_EXPORT_WORKERS=1
DROPBOX_CONCURRENCY=3
MAX_PART_BYTES=53687091200
DISK_RESERVE_BYTES=214748364800
~~~

Before downloads, packaging, cleanup, or ticket authorization, run findmnt verification and refuse operation if EXPORT_ROOT is not mounted from the configured UUID. Add RequiresMountsFor=/data/exports and ReadWritePaths=/data/exports /var/log/export-service to systemd units. Use exportsrv as non-login worker user and export-download group for read-only www-data access.

## Secure Nginx download

Use a public HTTPS endpoint only for short-lived authorized downloads. Restrict /internal to Tornado's fixed private/VPN CIDR or fixed public egress IP. Keep Node, PostgreSQL, Redis, and the export directory private.

~~~nginx
location /__protected_exports/ {
    internal;
    alias /data/exports/;
    disable_symlinks on from=/data/exports;
    sendfile on;
    aio threads;
    tcp_nopush on;
    default_type application/octet-stream;
    add_header Accept-Ranges bytes always;
    add_header Cache-Control "private, no-store" always;
}
~~~

Browser flow:

~~~text
Browser -> Tornado authorization -> Node part ticket -> Nginx X-Accel-Redirect -> ZIP bytes
~~~

Ticket must be signed, bound to client/export/part, short-lived, expiry-aware, and never a permanent filename URL. Support HTTP Range/206 resume.

## Testing and delivery

Test one file, ten files, large streaming, duplicate tabs, idempotent timeout retry, invalid/replayed signatures, unauthorized tenant, disabled feature, missing Dropbox file, 429, worker crash/restart, reboot recovery, insufficient disk, traversal, expiry, ticket authorization, and Range resume.

Do not execute destructive LVM, filesystem, firewall, SSH-lockout, or production cleanup commands automatically.

At completion report every changed/new file, route, action, environment variable, migration, deployment command, test result, and unresolved assumption. Implement code, not only a plan.

## Read-only SQL validation queries

Run these with the server-derived client value as `$1`. Never use a browser-provided tenant ID. Dynamic tenant table names such as `eg_<client_prefix>_users` must be generated only from validated `self.eg_hosttable_prefix`.

### Users

~~~sql
SELECT U.id, U.user_name, U.user_email, U.user_phone, U.access_level,
       U.date_created, U.phone_country_code
FROM eg_<client_prefix>_users AS U
WHERE U.access_level NOT IN (0, 9)
ORDER BY U.id;
~~~

Never export password fields, login-session tokens, or authentication secrets.

### Video courses and Dropbox videos

~~~sql
SELECT VC.id AS course_id,
       VC.course_name,
       CDV.id AS content_id,
       COALESCE(CVC.parent_name, 'Uncategorized') AS folder_name,
       CDV.video_name AS file_name,
       CDV.dropbox_video_path,
       CDV.dropbox_video_file_id,
       CDV.dropbox_file_size,
       CDV.active,
       CDV.date_created
FROM eg_video_courses AS VC
INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.id
INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.id = CVM.video_id
LEFT JOIN eg_course_videos_classification AS CVC ON CVC.id = CVM.parent_id
WHERE VC.origin_wl_id = $1
  AND CDV.dropbox_video_path IS NOT NULL
  AND CDV.dropbox_video_file_id IS NOT NULL
ORDER BY VC.course_name, CVC.parent_name, CDV.date_created, CDV.video_name;
~~~

Inspect existing upload code before using dropbox_file_size: some current paths store Dropbox size in MB while the export manifest must contain bytes.

### Recorded live classes only

~~~sql
SELECT LCC.id AS course_id,
       LCC.course_name,
       SLC.id AS content_id,
       COALESCE(SLC.lecture_name, 'Recorded Class') AS file_name,
       SLC.meeting_scheduled_date,
       SLC.dropbox_recorded_video_path AS dropbox_file_path,
       SLC.dropbox_recorded_video_id AS dropbox_file_id,
       SLC.dropbox_file_size,
       TRUE AS recording_available
FROM eg_live_class_courses AS LCC
INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.id
WHERE LCC.origin_wl_id = $1
  AND SLC.dropbox_recorded_video_path IS NOT NULL
  AND SLC.dropbox_recorded_video_id IS NOT NULL
ORDER BY LCC.course_name, SLC.meeting_scheduled_date, SLC.id;
~~~

Rows without both recording path and ID must be omitted.

### E-library/e-books

~~~sql
SELECT EBC.id AS course_id,
       EBC.course_name,
       CDEB.id AS content_id,
       COALESCE(CEBC.parent_name, 'Uncategorized') AS folder_name,
       CDEB.ebook_name AS file_name,
       CDEB.dropbox_ebook_path AS dropbox_file_path,
       CDEB.dropbox_ebook_file_id AS dropbox_file_id,
       CDEB.dropbox_file_size,
       CDEB.active,
       CDEB.date_created
FROM eg_ebook_courses AS EBC
INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.id
INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.id = CEBM.ebook_id
LEFT JOIN eg_ebook_course_classification AS CEBC ON CEBC.id = CEBM.parent_id
WHERE EBC.origin_wl_id = $1
  AND CDEB.dropbox_ebook_path IS NOT NULL
  AND CDEB.dropbox_ebook_file_id IS NOT NULL
ORDER BY EBC.course_name, CEBC.parent_name, CDEB.date_created, CDEB.ebook_name;
~~~

### Test-series catalog and structured content

~~~sql
SELECT ET.id AS test_id,
       ET.test_name,
       ET.section_id,
       ETM.origin_wl_id AS client_id,
       ETM.visibility,
       ETM.lang_supported,
       ETM.total_question_count,
       ETM.date_created
FROM eg_tests AS ET
INNER JOIN eg_test_meta AS ETM ON ETM.id = ET.id
WHERE ETM.origin_wl_id = $1
ORDER BY ETM.date_created, ET.id;
~~~

For full test content, use paging or signed NDJSON/artifact chunks instead of one unbounded JSON request:

~~~sql
SELECT ET.id AS test_id,
       ET.test_name,
       ET.qdata,
       ET.answer,
       ET.sect_data,
       ET.sol_passage,
       ETM.custom_features,
       ETM.lang_supported,
       ETM.has_passage,
       ETM.has_sol_passage,
       ETM.total_question_count,
       ETM.origin_wl_id AS client_id
FROM eg_tests AS ET
INNER JOIN eg_test_meta AS ETM ON ETM.id = ET.id
WHERE ETM.origin_wl_id = $1
ORDER BY ET.id;
~~~

### Secure export links

Create a separate short-lived link for each READY ZIP part:

~~~text
Admin clicks Download
  -> Browser asks Tornado for a URL
  -> Tornado authenticates tenant/admin
  -> Tornado asks Node for a part ticket
  -> Node validates client/export/part/status/expiry
  -> Node returns a short-lived signed URL
  -> Browser requests the URL
  -> Node returns X-Accel-Redirect
  -> Nginx serves the ZIP from /data/exports
~~~

Each link must be signed, client-bound, export-bound, part-bound, short-lived, expiry-aware, and invalid for other tenants. It must never be a permanent filename URL or a direct filesystem path.

Test Range support:

~~~bash
curl -I https://exports.example.com/api/v1/download/<ticket>
curl -i -H "Range: bytes=0-1023" https://exports.example.com/api/v1/download/<ticket>
~~~

The second request should return HTTP 206, Accept-Ranges, and Content-Range.

