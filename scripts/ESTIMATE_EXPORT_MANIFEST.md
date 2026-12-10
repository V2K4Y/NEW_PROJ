# Measure an export manifest on the Tornado machine

Media manifests now preserve the stored Dropbox path without adding an `/Apps/...` base and do not require or send stored Dropbox IDs. This is also the shared builder used by Tornado preparation; see [the path-download deployment guide](../export-service/DROPBOX_PATH_DOWNLOADS.md).

Run `estimate_export_manifest.py` from the Tornado project using the same Python environment as Tornado. It uses the project's `.env` `DB_*` source connection, existing tenant-filtered export queries and a read-only repeatable-read transaction. It does not start Tornado, run migrations, create jobs, or contact Node/Redis/Dropbox. It measures one chosen tenant/dataset; this operator CLI does not perform browser role/feature authorization.

The video query is explicitly included as `VIDEO_COURSES_QUERY` in the script. It joins `eg_video_courses`, `eg_video_course_and_video_mapping`, `eg_video_courses_dropbox_videos` and the optional folder classification, checks both course and video client ownership, and requires stored Dropbox path/ID. `video_courses` is now the default dataset, so `python .\scripts\estimate_export_manifest.py --client-id 123` measures videos. Other dataset queries and mapping helpers are still read from `handlers/services/content_export.py`; keep the script inside the Tornado project.

In Windows PowerShell:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset test_series
```

Replace `123` with the actual development client's `eg_hosttable_prefix` / client ID, not a user ID or export job ID. Activate the same virtual environment used to run Tornado first if `python` points to a different interpreter. Required packages `asyncpg` and `python-dotenv` already belong to the application's dependencies; no server setup changes are needed.

Other dataset examples:

```powershell
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset users
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset video_courses
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset live_classes
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset e_library
```

By default, output goes to a new unique subdirectory of your OS temporary directory, outside public static files and the repository. It prints the full path. To choose a private parent directory:

```powershell
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset test_series --output-dir "$env:LOCALAPPDATA\Shaman\manifest-estimates"
```

The resulting `manifest.ndjson` contains real export data, including user information or test questions/answers for those datasets. Keep its directory private (Windows uses inherited ACLs), do not commit it or serve it over HTTP, and delete it when measurements are no longer needed. Share `summary.json` for analysis instead of the manifest; inspect its identifiers/path before sharing externally.

Outputs:

- `manifest_bytes`: exact UTF-8 uncompressed file size, including newline delimiters.
- `manifest_mib`: same size in MiB.
- `manifest_sha256`: SHA-256 of the complete file.
- `source_record_count`: structured rows or media descriptor entries.
- `referenced_media_bytes`: declared media sizes from source metadata; media is not downloaded or placed in the manifest.
- `referenced_media_mb`: total of the original `dropbox_file_size` values reported as MB. Every media manifest record also includes `file_size_mb`. The retained `file_size` byte estimate uses the existing export conversion of 1048576 bytes per stored unit; standard decimal MB is 1000000 bytes. This script does not change that production conversion.
- `structured_data_bytes`: actual exported record bytes for Users/Test Series.
- `current_artifact_fragment_count`: how many 128 KiB fragments the existing structured transfer would create, not record count.
- `current_base64_payload_bytes`: corresponding encoded payload size, excluding JSON envelopes.
- `elapsed_seconds`: local build time, excluding initial database connection.

This is a concrete measurement of the proposed NDJSON upload file, not implementation of the new upload endpoint. HTTP multipart boundaries/metadata add overhead beyond `manifest_bytes`. Existing chunked JSON transfer is a different wire representation. Media descriptor duplicates are included in this measurement; the current Node importer deduplicates `source_file_id`.

The default local manifest limit is 1 GiB and timeout 30 minutes. These are safeguards for this measurement script, not changes to Node/Nginx limits. Override explicitly if required and local disk capacity allows:

```powershell
python .\scripts\estimate_export_manifest.py --client-id 123 --dataset test_series --max-manifest-bytes 4294967296 --timeout-seconds 3600
```

`--env-file` selects a different environment file. As in `settings.py`, existing process `DB_*` variables take precedence over file entries. Check that your environment points to the intended development source database; do not use `/etc/export-service/export.env` or `exports_test`, which contain export tracking rather than the original source records. Failed runs remove their newly created partial manifest. Database errors print an error class and SQLSTATE without sensitive exception text.
