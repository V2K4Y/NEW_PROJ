# Tornado raw query-row export

Implemented in `handlers/wl_admin.py`, class `WLAdminContentExport`.

## Request flow

1. The existing authenticated POST `/wl_admin/content_export` receives `action=create_export` and `dataset_key`.
2. Tornado takes the client ID from the authenticated portal context, not a submitted client ID. It runs the selected SQL with that client ID instead of literal 123.
3. PostgreSQL `row_to_json` serializes each result row. Tornado joins them into one JSON array without adding fields, converting sizes, editing names or changing paths. SQL dates serialize as JSON strings, numeric values as JSON numbers, and SQL NULL as JSON null.
4. Tornado saves the exact outgoing body to a separate `<request UUID>.json` file. Its full path, byte count, row count and SHA-256 appear in `manifest_ready` logs. `EXPORT_MANIFEST_ROOT` controls the folder; otherwise the existing preparation-root setting or the OS temporary directory is used. The existing 72-hour snapshot retention remains. These files contain client data; keep the folder private.
5. It POSTs that same array once to `/internal/exports/create-upload` with `Content-Type: application/json`, waits for the export-server response, and returns it through the existing frontend response wrapper.

Example body (illustrative SQL values):

```json
[{"course_id":10,"folder_name":"Course","content_id":24,"file_name":"Book","parent_folder_name":null,"dropbox_file_path":"/static/media/book.pdf","dropbox_file_id":"id:stored","dropbox_file_size":2.5,"active":true,"is_free":false}]
```

`dropbox_file_id` remains a query-result field because the requested SQL selects it. The future Node downloader must use only `dropbox_file_path`. An existing `/Apps/...` prefix in the database is preserved; Tornado neither adds nor removes it. The database must contain the intended path.

## Necessary SQL corrections

- Video: removed undefined `CVC.parent_name` from ORDER BY; remaining order is course name then video name.
- E-library: joined `eg_ebook_course_classification CEBC` through `CEBM.parent_id` using LEFT JOIN so unclassified ebooks remain included. Course name is `folder_name`; classification name is `parent_folder_name`. Two identically named JSON fields cannot reliably preserve both values.
- Users: removed trailing comma; selected `user_id`, `user_name`, `user_email`, `user_phone`, `phone_verified`, `access_level`, `date_created`. All rows from the authenticated client's user table are included as requested.
- Live classes retain both requested IS NOT NULL conditions. Video and ebook queries have only the supplied course ownership filter, with no added file filters.
- Existing test-series support remains; its existing SQL results now use the same array format.

## HTTP headers and Node handoff

Existing Bearer authentication and HMAC signing remain. The JSON array has no metadata wrapper. Existing `X-Export-Manifest` is a URL-safe base64 JSON header containing trusted client/requester context, dataset key, request UUID, requested time, body bytes, SHA-256 and record count. The signature covers that metadata, whose SHA-256 binds the exact array bytes. `X-Request-Id` correlates logs. These are export-service credentials, not Dropbox credentials.

Node must be updated to accept this JSON array, verify the signed metadata and body hash, and consume the selected dataset's row fields. The local Node receiver now supports this format for video courses, live recordings and E-Library; follow `export-service/RAW_MEDIA_SETUP.md` to deploy it. A server still running the older receiver is incompatible. No Node code, remote server, database migration or Dropbox credentials were changed in this step. No refresh-token flow was added.

## Inspect and test

Restart development Tornado using your usual command from `D:\VKY\Projects\shaman`. Select one dataset and click Export. Follow `manifest_started`, `manifest_ready`, `api_request_started`, `api_response`, then `export_response_received` or `export_request_failed` in Tornado's logs. Open the path printed in `manifest_ready` to inspect the complete array.

Local measurement without creating an export:

```powershell
& 'C:\VKY\Projects\shaman\venv\Scripts\python.exe' scripts/estimate_export_manifest.py --client-id 123 --dataset video_courses
```

Use the actual client ID. The script prints `manifest_path` for `manifest.json`. Its optional measurement-file limits do not impose an HTTP upload limit on the handler.

Local tests cover raw rows, empty results, query columns and filters, tenant context, permission checks, signed bytes, safe errors and matching measurement output. Python 3.5 syntax compatibility is checked separately. These checks do not replace live SQL/schema verification or testing against the future Node receiver.
