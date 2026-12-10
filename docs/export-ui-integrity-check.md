# Export UI integration audit

Changes are local to `handlers/wl_admin.py` and the export panel in `static/js/wl_admin/homepage.js`. No Ubuntu redeployment or migration is required for these changes. Restart the development Tornado process from `D:\VKY\Projects\shaman`, then hard-refresh the dashboard with Ctrl+F5 so its Python handler and static script are current.

## Corrected behavior

- Initialize export listeners once even if the website-feature-loaded event repeats.
- Use Tornado's `allowed_datasets` for the selector rather than filtering again against an independent feature response. Route permissions remain checked by both the frontend and Tornado.
- Keep the initial selection blank, so Users is never automatically submitted.
- Mark Users unavailable while its Node JSON receiver remains deferred; its backend code is unchanged.
- Disable selection, refresh and submission during manifest preparation/upload. Long requests have an explicit timeout. No periodic status timer or full-page AJAX/Pace overlay is started by the export panel.
- Submit one create request and reconcile once afterward. Preserve the create response/error message after reconciliation rather than overwriting it with generic status text.
- Label test-series downloading state as Generating PDFs, while keeping percentage and estimated time in the UI.
- Enable ready ZIP buttons based on `can_download`. On every click POST `get_download_url` to Tornado, which mints a fresh signed ticket. Navigate to the returned HTTPS URL to GET the ZIP. Cached or expired status URLs are not reused.
- Display upstream field/reason/record diagnostics without exposing credentials or raw response bodies.
- Reject empty source manifests before creating a Node job.
- Reject clients containing passage/solution-passage tests before fetching their complete test manifest. The current PDF renderer does not support these layouts; no records are silently skipped.

## Verified

- 11 Python tests passed, including trusted client context, raw manifest bytes, signed headers, empty datasets, unsupported passage preflight, ticket URLs, safe errors and matching measurement output.
- Python 3.5 compilation passed using the development interpreter.
- A real Chrome regression runner executed the actual export UI functions with the dashboard's jQuery. It verified selection, duplicate prevention, error retention, manual refresh, PDF labels, fresh ticket requests and ZIP navigation with mocked HTTP responses. No real frontend export was submitted.
- The actual Python 3.5 Tornado HTTP adapter submitted the supplied test fixture to the deployed `/internal/exports/validate-upload` endpoint. It returned `ok: true`, release `test-pdf-20261012-v3`, one record and `job_created: false`. This endpoint retains a diagnostic manifest but does not enqueue work.
- The deployed API and worker are healthy on `test-pdf-20261012-v3`.

## Source-data/context findings

Read-only checks of the configured source database found numeric media size columns; PostgreSQL `row_to_json` produces JSON numbers as expected. Test question/answer fields are text containing JSON, which the PDF renderer accepts.

`localhost:8001` is registered as client 1. Plain `localhost` is separately registered as client 256. Neither is client 905, which the standalone fixture script explicitly used. Do not change the signed-in portal's client ID to make a test fixture appear in another client's history.

In the source database checked, client 1 has 41,745 test metadata rows, of which 1,284 are passage-based; client 905 has zero rows owned through `eg_test_meta.origin_wl_id`. The supplied client-905 fixture bypasses that source query. Actual portal queries can therefore return different data or be unsupported even when that standalone fixture succeeds. Client/package mapping, shared tests and passage layouts require explicit requirements before changing the user's manifest SQL.

The browser checks were isolated; they do not claim a complete authenticated export in the user's existing localhost session. After restarting Tornado, use that portal's actual datasets and inspect the create response. If the UI reports passage tests or no records, that is a source-data/converter limitation, not a missing frontend POST.

## Repeat the browser regression checks

```powershell
Set-Location 'D:\VKY\Projects\shaman'
node export-service/scripts/verify-export-ui.mjs --browser 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

To trace stages in the real browser console, enable `sessionStorage.setItem('wlExportDebug', '1')` and refresh. Logs include only stage names, job IDs, counts and status, never download URLs or credentials. Turn tracing off with `sessionStorage.removeItem('wlExportDebug')`.
