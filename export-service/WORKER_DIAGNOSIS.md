# Diagnose an export with all_sources_unavailable

The ID-only worker findings below describe the deployment investigated before the path update. See [DROPBOX_PATH_DOWNLOADS.md](DROPBOX_PATH_DOWNLOADS.md) for current worker behavior and fresh-job deployment. The comparative diagnostic remains useful for inspecting old jobs.

The current example is export `142fcbc4-6f86-4c25-944b-1ff0b2840f64`, request `460a39c2-a46b-442e-990a-61b6226dbc10`. This guide does not reset jobs, migrate tables, replace tokens, or change worker behavior.

## What the logs establish

1. Tornado finished the manifest and the export API accepted its 45,819 bytes and 88 records with HTTP 200. Manifest acceptance validates the records; it does not confirm the Dropbox files exist.
2. The worker reached source processing. In the current worker, `all_sources_unavailable` is thrown only after recounting a nonempty job with zero ready files. The metadata stage marks files failed for `dropbox_file_missing`; the download stage can also mark them failed for `dropbox_file_changed`.
3. Attempt one took about 18 seconds. Attempt two took about 12 milliseconds because both source loops skip already-failed files. That explains the immediate repeat; the stored per-file errors establish the original cause.
4. BullMQ is configured for four attempts with exponential delays starting at 10 seconds. `all_sources_unavailable` is currently a plain Error, so it gets the same queue retry treatment as temporary failures. After exhaustion, the job error becomes `worker_retries_exhausted`, obscuring the original reason; the file errors remain available.

The prior known-video check establishes that the configured access token can read that video. It does not establish access to these 88 records. Their identical manifest size and count suggest the same E-Library dataset as before; check `dataset_key`, rather than assuming this is a Video Courses job.

## First check on Ubuntu as exportadmin

```bash
sudo -u postgres psql -p 5443 -d exports_test -c "
SELECT id,client_id,dataset_key,status,file_count,downloaded_count,failed_count,attempts,error_code
FROM export_jobs WHERE id='142fcbc4-6f86-4c25-944b-1ff0b2840f64';
SELECT source_kind,status,error_code,count(*) AS entries,sum(file_size) AS bytes
FROM export_files WHERE export_id='142fcbc4-6f86-4c25-944b-1ff0b2840f64'
GROUP BY source_kind,status,error_code ORDER BY source_kind,status,error_code;"
```

Use the database actually selected in the service environment if it is no longer `exports_test`. Do not print the full environment file or connection string. These are SELECT statements only.

If the grouped result is 88 failed `dropbox_file_missing` entries, all stored IDs were rejected by Dropbox and treated as missing by the current worker. The raw Dropbox probes below distinguish `path/not_found` from other HTTP-409 errors, which the current normalization also labels missing.

## Transfer and run the diagnostic

Windows PowerShell:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
scp .\export-service\scripts\diagnose-job.js exportadmin@exports.edugorilla.org:/home/exportadmin/diagnose-job.js
```

Ubuntu, logged in as exportadmin:

```bash
sudo install -o root -g root -m 0644 "$HOME/diagnose-job.js" /opt/export-service/scripts/diagnose-job.js
cd /opt/export-service
sudo -u exportsrv -g export-download \
  /opt/node/bin/node --env-file=/etc/export-service/export.env \
  scripts/diagnose-job.js 142fcbc4-6f86-4c25-944b-1ff0b2840f64 --all \
  | tee "$HOME/export-diagnosis-142fcbc4.jsonl"
```

No service restart or dependency installation is needed. The script reads job/file rows, calls raw SDK metadata and temporary-link endpoints, and discards the returned links. It neither downloads content nor modifies PostgreSQL, Redis, or export files. By default it checks ten entries; `--limit=3` checks three; `--all` paginates through every Dropbox entry, including ones already marked failed. Calls are sequential with a short pause and the source's existing 30-second request timeout. It stops on HTTP 401, 403 or 429 to avoid repeatedly hitting a credential, scope or rate-limit problem.

Each result contains the export file UUID, stored status/error, raw safe Dropbox tags, ID/path resolution results, actual/stored bytes, revision comparisons, and temporary-link checks. Tokens, Dropbox IDs, source paths, raw exceptions and download URLs are withheld. The database snapshot is taken at the start; an active worker can update counters while the probes run. Run after attempts finish for a stable comparison.

## Interpret the results

| Result | Meaning and next step |
| --- | --- |
| Both ID and path return `path/not_found` | Neither reference resolves in the current Dropbox context. Check whether the same ebook opens through the existing Tornado E-Library download feature. If it does, compare the configured account/app access and the exact final path locally; if it does not, inspect the original source record and Dropbox file. This alone does not prove deletion. |
| ID fails, path succeeds, `matchesStoredId=false` | The path points to a different ID than the manifest. Investigate stale source IDs, replacement files, or upload/move bookkeeping. Repair the source after confirming ownership and intended content; do not silently substitute a different file in the worker. |
| ID succeeds, path fails or `matchesStoredPath=false` | The stored path may be stale or assembled incorrectly. The current worker uses the ID, so this path issue alone does not explain its metadata failure. |
| Both resolve, IDs match, temporary links pass | Current access works for the sampled record. Check the stored file error and revision. A previously failed row remains skipped even if Dropbox access is repaired; create a fresh export after the cause is corrected. |
| Metadata passes, temporary link fails | Metadata access and content-link access are separate operations. Inspect the raw scope/path/restriction tag. No content transfer has been tested by this diagnostic. |
| `matchesPinnedRevision=false` | The file changed since the worker pinned metadata. The current implementation protects a consistent snapshot by rejecting a changed revision. A fresh export captures a fresh snapshot. |
| HTTP 401/403 | Token expiration/revocation or permission/scope failure; inspect the safe error tag. Restarting with the same unusable token does not repair access. |
| HTTP 429, HTTP 5xx, network code | Rate limit or temporary service/network issue. Retry after recovery; do not relabel these as missing files. |
| Metadata type folder/deleted, or `downloadable=false` | A reference is not usable as the expected downloadable file. Correct the source selection/reference or handle the source type explicitly. |

Dropbox documents IDs and paths as valid metadata references, the `files.metadata.read` scope, and namespace/team context headers: [Get Metadata](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/get-metadata). Deleted files may produce `not_found` when deleted metadata is not requested; a `not_found` response alone is not a complete deletion diagnosis.

## Findings in the local code

- `src/dropbox.js` resolves metadata and links using `dropbox_file_id` only. The manifest also includes a path, but there is no path fallback. Metadata must return the same ID; link metadata must match ID, revision and actual size. These checks prevent silently exporting a different file.
- `sourceError()` currently converts every HTTP 409/404 to `dropbox_file_missing`, discarding Dropbox's nested reason. This is too broad for diagnosis; the new diagnostic bypasses it.
- `src/worker.js` skips failed rows on each retry, then throws `all_sources_unavailable` when none are ready. Retrying permanent failures cannot recover those rows.
- `handlers/wl_admin.py`, `finalize_temp_uploaded_ebook`, receives a file ID from the upload request, moves the file to the live folder, and stores that incoming ID. It reads size from the move response but does not verify/store the final metadata ID. This is a possible source of stale IDs; it is not proof that moving changed the ID for these records.
- The existing E-Library download branch uses `dropbox_live_class_video_upload_access_token` and a path. The export worker uses its environment token and a stored ID. Those two differences are the first comparison to make if a book downloads in Tornado but fails in this worker. Do not display either token in logs or chat.
- Manifest paths are assembled from the source database's `dropbox_base_path_live_folder`. A wrong prefix can break path lookup, but cannot by itself explain ID lookup failure.

## Remaining processing edge cases

| Case | Current behavior / limit |
| --- | --- |
| Some sources missing, others downloaded | Packages available files; completes with warnings. |
| Every selected source unavailable | Fails; currently uses all four queue attempts even though failed rows are skipped. |
| Empty selection | Does not trigger this particular nonempty-job check; the packaging path handles the empty result. Confirm the intended empty-export UX separately. |
| Incorrect declared size or zero declared bytes | Worker resolves actual Dropbox size before disk reservation; declared size is not the actual transfer size. |
| Source grows beyond total limit / disk reserve insufficient | Fails before downloads or packaging with a storage/limit error, rather than this source-availability error. |
| Mount missing or symlink detected | Mount/path checks fail closed; no source-availability diagnosis should be inferred. |
| Truncated download or size mismatch | Removes partial output, checks exact byte count and retries where classified retryable. |
| Crash during downloads | Pending files can be resumed; ready local files are checked for size and pinned revision. Failed rows remain failed. |
| Duplicate create upload | Request UUID and manifest digest provide idempotency; a fresh job requires a fresh dashboard request after the active job ends. |
| Source fixed after all retries | Restarting services does not reset a failed job or its per-file state. Submit a fresh export with corrected source/configuration. |

## Targeted fixes after the diagnostic establishes the cause

1. Correct the actual source references or Dropbox context; this is what restores downloads.
2. Classify Dropbox errors using nested tags rather than HTTP 409 alone, and log safe per-file IDs/error tags.
3. Mark a job with all permanent source failures terminal immediately, preserving `all_sources_unavailable` in the database. Temporary network/rate failures should retain bounded retries.
4. If path resolution is deliberately adopted, define ownership and identity rules, persist the resolved canonical ID/revision, and retain revision/byte verification. Do not add an unrestricted fallback or change all source IDs blindly.

Only the diagnostic and documentation were added for this investigation. Worker/API/Tornado behavior is unchanged. Real remote diagnosis requires running the commands above and examining the returned tags.
