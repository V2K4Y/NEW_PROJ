# Raw media rows and access-token downloads

Applies to `video_courses`, `live_classes` (recordings), and `e_library`. User and test-series import/packaging logic is unchanged in Node.

## What happens

Tornado sends one `application/json` array to `/internal/exports/create-upload`, with its existing signed metadata header. Node authenticates that header, receives and verifies the exact uploaded bytes, saves an unchanged copy under `/data/exports/.manifests`, and imports the rows into the existing export tables. The archive filename still ends in `.ndjson` for compatibility with existing cleanup, although a new media upload contains a JSON array.

The array is parsed incrementally; there is no total manifest-size cap. Normal status/control requests retain their existing body limit. Count, hash and available-disk checks remain. Existing NDJSON descriptor uploads still work.

Only internal DB/ZIP fields are derived: a stable source identity, folder hierarchy and byte estimate from the supplied MB value. The original row remains in file metadata as `source_row`. The worker then resolves the actual byte size from Dropbox, gets a temporary download link using the exact `dropbox_file_path`, streams the bytes to a partial file, verifies size, renames it, and packages it into ZIP parts. The stored Dropbox ID is ignored for lookup. No path prefixes are added or stripped.

ZIP names use the source-path extension: `Lecture 1` with a `.webm` source becomes `Lecture 1.webm`. Existing matching extensions are not duplicated. A stale known suffix, such as `.mp4` for a `.webm` source, is replaced. Source rows and paths remain unchanged. The same handling applies to ebooks and other source extensions.

Dropbox initialization is simply `new Dropbox({ accessToken: config.dropboxAccessToken, fetch: boundedFetch })`. There is no refresh-token code or OAuth refresh request. Expired/revoked tokens require replacement in the environment and a worker restart.

## Transfer from Windows

Transfer the complete `src` folder. Earlier partial-file commands omitted `src/manifests.js`, causing API startup failure; they could also leave the worker on an older release.

From the updated checkout:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
tar -czf "$env:TEMP\export-raw-media-update.tar.gz" -C .\export-service src scripts/diagnose-job.js scripts/verify-upload.js .env.example RAW_MEDIA_SETUP.md
scp "$env:TEMP\export-raw-media-update.tar.gz" exportadmin@exports.edugorilla.org:/home/exportadmin/
```

## Install on Ubuntu as exportadmin

Wait for existing exports to finish before stopping services.

```bash
cd /opt/export-service
sudo tar -czf "/var/backups/export-before-raw-media-$(date +%Y%m%d-%H%M%S).tar.gz" \
  src scripts/diagnose-job.js scripts/verify-upload.js .env.example
sudo systemctl stop export-api export-worker
sudo tar -xzf "$HOME/export-raw-media-update.tar.gz" -C /opt/export-service --no-same-owner
sudo chown root:root src scripts/diagnose-job.js scripts/verify-upload.js .env.example RAW_MEDIA_SETUP.md
sudo chmod 0644 src scripts/diagnose-job.js scripts/verify-upload.js .env.example RAW_MEDIA_SETUP.md
sudoedit /etc/export-service/export.env
```

Keep all existing database, Redis, storage and export-auth settings. For Dropbox keep only:

```ini
DROPBOX_ACCESS_TOKEN=YOUR_VALID_ACCESS_TOKEN
```

Remove obsolete `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REFRESH_TOKEN`, and `DROPBOX_AUTH_MODE` entries. Do not paste tokens into chat or logs. No new dependencies or database migrations are required.

```bash
sudo systemctl start export-worker export-api
curl -sS http://127.0.0.1:3100/ready
sudo -u exportsrv -g export-download \
  /opt/node/bin/node --env-file=/etc/export-service/export.env scripts/verify-upload.js
sudo journalctl -u export-api -u export-worker -f -o cat
```

Readiness should report release `sql-rows-access-token-20261012-v2`, a matching worker release, `mediaUploadFormat: sql_rows_json`, and `dropboxAuth: access_token`. The verification script validates a synthetic JSON-row upload without downloading or creating a job. It also verifies a deliberate invalid-filename rejection. To test the domain/Nginx path use the same script with `--https`.

Restart development Tornado using its usual command, then create a new media export from the UI. Look for `manifest_uploaded`, `export_queued`, `source_metadata_resolved`, `source_download_started`, `source_download_completed`, `packaging_started`, and `export_completed`. Failures include a safe error code and stage. Inspect the UI status using its refresh button and download the ready ZIP to verify filenames. A `dropbox_file_missing` means the exact stored path is unavailable to the configured token; this update does not rewrite DB paths.

Deployment and real Dropbox downloads have not been executed by the coding agent. Local tests cover JSON import, path-only token-authenticated lookups, malformed arrays, filename extensions, stream interruption, packaging and existing structured exports.
