# Client-facing export messages

These changes are based on the local source in this project. Apply the service changes on `export-01` and the frontend/Python changes on the Shaman web server. The local project does not currently contain `users-xlsx.js`; compare the remote implementation before replacing any format-specific instructions.

## 1. ZIP instructions and summary

Remote location: `/opt/export-service/src/packaging.js`.

Replace the existing `const README = ...` with:

```js
const README = `YOUR DATA EXPORT

This package contains the available files for your selected dataset.
See EXPORT_SUMMARY.txt for file counts and any notes about this export.

HOW TO USE YOUR EXPORT
1. Download every ZIP part listed in the export panel.
2. Extract all parts into the same folder.
3. Open the exported files using a suitable application for their format.

FILE ORGANISATION
Files are organised into folders based on the exported content.
File names include a unique identifier to keep similarly named files separate.
The metadata folder records original file names and folder locations.

LARGE FILES
A file ending in .segment-000001, .segment-000002, and so on is one piece of a
larger file. Join all pieces in numerical order as binary data before opening.
Do not open individual pieces as complete files.

LEGACY DATA FILES
If you find .ndjson.fragment-* files, join fragments in numerical order as
binary data before reading the resulting NDJSON file.

NOTES
Some files may be unavailable. Check EXPORT_SUMMARY.txt for details.
Keep this export private and share it only with authorised people.
Treat exported text as data, rather than spreadsheet formulas.
`;

async function buildClientExportSummary(repo, job) {
  let total = 0;
  let included = 0;
  let unavailable = 0;
  let filesWithNotes = 0;

  for await (const file of repo.files(job.id)) {
    total++;
    if (file.status === 'ready') {
      included++;
      if (Array.isArray(file.metadata?.pdf_warnings) &&
          file.metadata.pdf_warnings.length > 0) {
        filesWithNotes++;
      }
    } else {
      unavailable++;
    }
  }

  const notes = [];
  if (total === 0) notes.push('No files were available for this export.');
  if (unavailable > 0) {
    notes.push('Some files could not be included. You can request a new export later.');
  }
  if (filesWithNotes > 0) {
    notes.push('Some PDFs contain notes about the available source content. Please review those notes.');
  }
  if (!notes.length) notes.push('All listed files are included.');

  return `EXPORT SUMMARY

Export reference: ${job.id}
Dataset: ${job.dataset_label || job.dataset_key}

Files listed: ${total}
Files included: ${included}
Files unavailable: ${unavailable}
Included files with content notes: ${filesWithNotes}

${notes.join('\n')}

These counts describe the entire export across all ZIP parts.
They count files, rather than users, questions or spreadsheet rows.
Download and extract every part to access all included files.
If you need assistance, share the export reference with support.
`;
}
```

Inside `packageFiles()`, immediately after `await mount(config);`, add:

```js
  const clientSummary = await buildClientExportSummary(repo, job);
```

Inside `openPart()`, immediately after the existing `archive.append(README, ...)`, add:

```js
    archive.append(clientSummary, {
      name: 'EXPORT_SUMMARY.txt',
      date: new Date(job.created_at)
    });
```

Each ZIP part will have both documents at its root. Summary counts describe the entire export, not the individual part. They use final file states at packaging time and do not claim that the job has already completed.

Existing `metadata/*.json` entries describe file organisation and split offsets; preserve them because they help identify and reassemble files. The server-side `processing-manifest.ndjson` is not currently appended to ZIPs. Keep it and operational logs on the server.

## 2. Generic failure message in export status

Remote location: `/opt/export-service/src/repositories.js`, inside `serialize()`.

Replace the `failure_reason` property with:

```js
      failure_reason: job.error_code ? 'Unable to complete export. Please try again.' : null,
```

Keep stored error codes and server logs for troubleshooting.

## 3. Generic errors from the Shaman endpoint

Web server location: `handlers/wl_admin.py`, class `WLAdminContentExport`.

In `get()`'s `except Exception as error:` block, keep the existing `self._event(...)` and replace only the return statement:

```python
            return self.write_api_response('', False, 'Unable to load export status. Please try again.')
```

In `post()`'s final `except Exception as error:` block, keep the existing `self._event(...)` and replace only the return statement:

```python
            message = ('Unable to download export. Please try again.'
                       if self.get_body_argument('action', '') == 'get_download_url'
                       else 'Unable to create export. Please try again.')
            return self.write_api_response('', False, message)
```

This stops detailed `ExportError` text, backend field names, record indices and request IDs from appearing in client responses. Existing validation checks still run.

## 4. Frontend timestamps and estimates

Web server location: `static/js/wl_admin/homepage.js`.

Replace the entire `formatWLAdminExportDate()` function with:

```js
function formatWLAdminExportDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

function formatWLAdminExportRemaining(seconds) {
    if (seconds == null || !Number.isFinite(Number(seconds)) || Number(seconds) < 0) {
        return 'Estimated time: calculating';
    }
    const totalMinutes = Math.max(1, Math.ceil(Number(seconds) / 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const duration = [hours ? `${hours} hr` : '', minutes ? `${minutes} min` : '']
        .filter(Boolean).join(' ');
    return `About ${duration} remaining`;
}
```

In `refreshWLAdminContentExportStatus()`, replace the `wl_export_last_checked` statement with:

```js
        $('#wl_export_last_checked').text('Last checked: ' + new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit', minute: '2-digit', hour12: true
        }));
```

In `renderWLAdminContentExportStatus()`, replace `const estimate = ...` with:

```js
        const estimate = eta != null ? formatWLAdminExportRemaining(eta)
            : job.status === 'queued' ? 'Waiting to start'
            : job.status === 'packaging' ? 'Finishing your export'
            : 'Estimated time: calculating';
```

Dates still include the calendar date, with hours/minutes only for the time. Times follow the browser's local timezone, as before. Backend `estimated_remaining_seconds` stays unchanged; only its display changes.

## 5. Frontend client-facing wording

In the same `homepage.js`, replace the entire `formatWLAdminExportStatus()` function with:

```js
function formatWLAdminExportStatus(status, datasetKey) {
    if (status === 'downloading' && datasetKey === 'users') return 'Preparing user data';
    if (status === 'downloading' && datasetKey === 'test_series') return 'Preparing test PDFs';
    const labels = {
        preparing: 'Preparing your export',
        submitting: 'Requesting your export',
        submission_pending: 'Checking export request',
        queued: 'Waiting to start',
        manifest_building: 'Preparing your files',
        submitted_to_worker: 'Waiting to start',
        waiting_for_worker: 'Waiting to start',
        downloading: 'Preparing your files',
        packaging: 'Creating your ZIP files',
        completed: 'Ready to download',
        completed_with_warnings: 'Ready to download with notes',
        failed: 'Export unsuccessful',
        cancelled: 'Export cancelled',
        expired: 'Download expired'
    };
    return labels[status] || 'Checking export status';
}
```

Also make these targeted replacements in the export functions:

| Location / existing expression | Replacement |
| --- | --- |
| Status rejection: `response && response.msg ? response.msg : 'Unable to load export status.'` | `'Unable to load export status. Please try again.'` |
| Status HTTP failure: `'Unable to load export status. Please refresh the page.'` | `'Unable to load export status. Please try again.'` |
| Create rejection: `response && response.msg ? response.msg : 'Unable to create export job.'` | `'Unable to create export. Please try again.'` |
| Create success: `data.message || 'Export job requested.'` | `data.created === false ? 'An export is already in progress.' : 'Your export has been requested. Click Refresh to check progress.'` |
| Create HTTP failure: `'Export submission was interrupted. Status has been checked before retrying.'` | `'Unable to confirm export request. Please refresh the status.'` |
| Download rejection: `response && response.msg || 'Download is unavailable. Refresh export status.'` | `'Unable to download export. Please try again.'` |
| Download HTTP failure: `'Unable to authorize download. Refresh and try again.'` | `'Unable to download export. Please try again.'` |
| Both occurrences of `'Preparing export data and requesting the job...'` | `'Preparing your export...'` |

In `renderWLAdminContentExportHistory()`, replace the existing failure detail expression with:

```js
                job.status === 'failed' || job.failure_reason
                    ? $('<div>').addClass('text-danger').text('Unable to complete export. Please try again.')
                    : job.status === 'completed_with_warnings'
                        ? $('<div>').addClass('text-muted').text('See EXPORT_SUMMARY.txt inside the ZIP for details.')
                        : ''
```

In `renderWLAdminContentExportStatus()`, replace this expression:

```js
data.disabled_reason || (!available.length ? 'No export datasets are available.' : 'An export is already in progress.')
```

with:

```js
(!available.length ? 'No export datasets are available.'
    : activeJobs.length ? 'An export is already in progress.'
    : 'Export is currently unavailable. Please try again later.')
```

This removes free-form backend error text from the panel while retaining informative progress and success text. Existing debug logging remains gated behind `wlExportDebug`.

## 6. Apply and verify

Restart `export-worker` after applying packaging changes, and `export-api` after applying repository changes. Restart/reload the Shaman application through its normal deployment procedure for the Python changes. Refresh the browser with cache bypass for the JavaScript changes.

Only newly generated ZIPs receive the new documents. Existing ZIPs are unchanged.

Verify a new export: each part has README.txt and EXPORT_SUMMARY.txt, counts agree with the available/unavailable files, warnings remain visible as short notes, failures show only generic text, and both history timestamps and Last checked omit seconds. Check a 65-minute estimate displays approximately `1 hr 5 min`.

The snippets have not been deployed or run against the remote server.

## 7. Show previous exports only when requested

Web server location: `template/wl_admin/homepage.html`.

Immediately before `<div class="mt-3" id="wl_export_history_container" ...>`, add:

```html
                <button type="button" id="wl_export_history_toggle"
                        class="btn btn-outline-secondary btn-sm mt-3"
                        aria-controls="wl_export_history_container"
                        aria-expanded="false" disabled>
                    Show previous exports
                </button>
```

Keep the existing history container's `style="display: none;"`.

Web server location: `static/js/wl_admin/homepage.js`.

Alongside the other `wlAdminExport...` variables, add:

```js
let wlAdminExportHistoryVisible = false;
let wlAdminExportHasHistory = false;

function updateWLAdminExportHistoryVisibility() {
    const visible = wlAdminExportHistoryVisible && wlAdminExportHasHistory;
    $('#wl_export_history_container').toggle(visible);
    $('#wl_export_history_toggle')
        .prop('disabled', !wlAdminExportHasHistory)
        .attr('aria-expanded', visible ? 'true' : 'false')
        .text(visible ? 'Hide previous exports' : 'Show previous exports');
}
```

Inside `initWLAdminContentExports()`, immediately after `wlAdminExportInitialized = true;`, add:

```js
    updateWLAdminExportHistoryVisibility();
    $('#wl_export_history_toggle').on('click', function() {
        if (!wlAdminExportHasHistory) return;
        wlAdminExportHistoryVisible = !wlAdminExportHistoryVisible;
        updateWLAdminExportHistoryVisibility();
    });
```

Inside `renderWLAdminContentExportHistory()`, replace the existing empty-history block:

```js
    if (!exportsData.length) {
        $container.hide();
        return;
    }
```

with:

```js
    wlAdminExportHasHistory = exportsData.length > 0;
    if (!wlAdminExportHasHistory) {
        updateWLAdminExportHistoryVisibility();
        return;
    }
```

At the end of that same function, replace `$container.show();` with:

```js
    updateWLAdminExportHistoryVisibility();
```

The existing `const $container = ...` becomes unused and can be removed.

History starts collapsed on each page load, expands/collapses through the button, and keeps the user's choice during status refreshes. The button is disabled if no previous exports exist. The status endpoint still returns history; this change controls visibility only. Restarting the export service is not needed for this frontend change; deploy the template/JS and refresh the browser.
