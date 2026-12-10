# Test-series PDF exports

This guide covers the earlier PDF release and local PDF previews. New Test Series jobs from the current service create HTML files with MathJax rendering.

The dependency lockfile pins Playwright **1.64.0**, which supports Ubuntu 26.04. The previous 1.58.2 package cannot install Chromium on that OS. Use the corrected archive and installer together.

This update adds PDF rendering for test-series **JSON-array uploads**. English/Hindi PDFs contain questions, an answer key and solutions; image URLs are embedded and TeX/MathML is rendered to SVG. Stored question and option order is preserved. One test row creates one PDF per declared language. The supplied test has 30 questions; its metadata says 60, so its PDFs and logs contain a warning and the job completes with warnings.

Media downloads and users are unchanged. Legacy test-series NDJSON exports remain raw artifacts. No schema change or migration is required. Original test rows are retained in artifact storage; individual PDF sizes are resolved after generation. Existing progress reports PDF counts and uses the current downloading/packaging states. Rendering is sequential, and the browser and repeated image downloads are reused within the export job.

The current source supports all five question templates, shared question passages, shared solution passages and legacy HTML attachments under `/static/media/qdump/`. The question paper, answer key and explanations use the test preview's stored order and section-local question numbers. Missing answers are marked in the PDF and reported as warnings. Malformed content or missing referenced passages return validation errors. The worker fetches assets from the configured HTTPS origins, strips source scripts and event handlers, and embeds the result for Chromium to print with networking disabled and the Linux sandbox enabled.

## Preview the sample on Windows

From `D:\VKY\Projects\shaman` with Node 24 and installed export-service dependencies:

```powershell
node export-service/scripts/render-test-pdfs.js --browser 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

This renders the saved sample under `output/pdf/test-87440`. It does not create a server job or write a database. The sample is stored privately under `export-service/local-tests/test-series-905/response.json`.

## Earlier release archive

The archive and checksum in the commands below apply to the earlier release snapshot. Deploy the updated Shaman handler and export-service source together for passage and mixed-template support.

```powershell
Set-Location 'D:\VKY\Projects\shaman'
scp .\export-service\export-test-pdf-update.tar.gz exportadmin@exports.edugorilla.org:/home/exportadmin/
```

## Install on Ubuntu as exportadmin

Let running exports finish, then stop the API and worker. Back up the existing code and dependency declarations. The commands do not migrate or reset the database.

```bash
cd /opt/export-service
sudo systemctl stop export-api export-worker
sudo tar -czf "/var/backups/export-before-pdf-$(date +%Y%m%d-%H%M%S).tar.gz" src package.json package-lock.json scripts
sudo tar -xzf "$HOME/export-test-pdf-update.tar.gz" -C /opt/export-service --no-same-owner
sudo chown root:root src src/*.js package.json package-lock.json scripts/*.js
sudo chmod 0755 src scripts
sudo chmod 0644 src/*.js package.json package-lock.json scripts/*.js
sudo env PATH="/opt/node/bin:$PATH" /opt/node/bin/npm ci --ignore-scripts
sudo apt update
sudo apt install -y fonts-noto-core fonts-noto-extra
sudo env PLAYWRIGHT_BROWSERS_PATH=/opt/export-service/.browsers \
  /opt/node/bin/node node_modules/playwright/cli.js install --with-deps chromium --only-shell
sudo install -d -o exportsrv -g export-download -m 0750 /data/exports/.pdf-preview
sudo chown root:export-download local-tests
sudo chown -R root:export-download local-tests/test-series-905
sudo chmod 0750 local-tests local-tests/test-series-905
sudo chmod 0640 local-tests/test-series-905/response.json local-tests/test-series-905/rows.json
sudoedit /etc/export-service/export.env
```

Keep existing environment values. Add:

```ini
PLAYWRIGHT_BROWSERS_PATH=/opt/export-service/.browsers
PDF_ASSET_ORIGINS=https://testseries.edugorilla.com,https://edugorilla.com
```

`PDF_EXECUTABLE_PATH` is optional if using a separately installed compatible Chromium browser. Do not use Ubuntu's Snap Chromium in this service setup. No Dropbox calls are made for test PDFs; the existing Dropbox token setting remains for media jobs.

### Test inside the worker's filesystem restrictions

Render the sample with a transient service before starting production workers:

```bash
sudo systemd-run --wait --pipe --collect \
  -p User=exportsrv -p Group=export-download \
  -p WorkingDirectory=/opt/export-service \
  -p EnvironmentFile=/etc/export-service/export.env \
  -p NoNewPrivileges=true -p PrivateTmp=true \
  -p ProtectSystem=strict -p ProtectHome=true -p RestrictSUIDSGID=true \
  -p 'ReadWritePaths=/data/exports /var/log/export-service' \
  /opt/node/bin/node scripts/render-test-pdfs.js \
  --input /opt/export-service/local-tests/test-series-905/response.json \
  --output-dir /data/exports/.pdf-preview
```

Expected: both PDFs and a summary listing 30 questions with one metadata warning. This Linux/systemd check must pass before calling the feature production-ready; local Windows rendering cannot verify Linux browser sandbox availability.

If the result is `pdf_browser_unavailable`, first check browser installation permissions and `PLAYWRIGHT_BROWSERS_PATH`. To obtain the browser launch error without loading any client content:

```bash
sudo -u exportsrv -g export-download \
  /opt/node/bin/node --env-file=/etc/export-service/export.env --input-type=module -e \
  "import {chromium} from 'playwright'; const browser=await chromium.launch({headless:true,chromiumSandbox:true}); await browser.close(); console.log('Browser sandbox OK');"
```

On Ubuntu versions restricting unprivileged user namespaces, inspect `sudo journalctl -k --since '5 minutes ago'` for an AppArmor userns denial. Grant that browser an executable-specific userns profile; do not disable the sandbox or change the global sysctl:

```bash
sudo tee /etc/apparmor.d/export-pdf-chromium >/dev/null <<'PROFILE'
abi <abi/4.0>,
include <tunables/global>
profile export-pdf-chromium /opt/export-service/.browsers/**/chrome-headless-shell flags=(unconfined) {
  userns,
}
PROFILE
sudo apparmor_parser -r /etc/apparmor.d/export-pdf-chromium
```

Use this only when kernel logs confirm the denial and the installed headless-shell executable matches the profile path. Re-run the restricted transient-service preview afterward.

## Start services and run the real sample

```bash
sudo systemctl reset-failed export-api export-worker
sudo systemctl start export-worker export-api
sleep 3
curl -sS http://127.0.0.1:3100/ready
sudo journalctl -u export-api -u export-worker -f -o cat
```

Readiness should show release `test-pdf-20261012-v3` and `testSeriesFormat: pdf_per_language`.

In a separate Ubuntu terminal, submit the sample as client 905/requester 6076501 and download its server-generated ZIP:

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download \
  /opt/node/bin/node --env-file=/etc/export-service/export.env \
  scripts/test-client-export.js --dataset test_series \
  --input /opt/export-service/local-tests/test-series-905/response.json \
  --output-dir "/data/exports/.pdf-preview/run-$(date +%Y%m%d-%H%M%S)"
```

Or run from Windows with Tornado export-auth credentials in the project's `.env`:

```powershell
node --env-file=.env export-service/scripts/test-client-export.js --dataset test_series
```

That creates a real export job. The current sample is expected to complete with warnings because of its declared question count. Look for `test_pdf_started`, `test_pdf_completed`, `packaging_started`, `zip_part_completed`, and `export_completed`. Open the downloaded ZIP and inspect both language PDFs. Existing ZIP entries include file UUIDs to prevent filename collisions.

Tornado already sends test-series SQL rows as a JSON array, so no Tornado change is needed for this branch. Confirm the actual source query includes all required test fields before testing the frontend.

No remote installation, database migration or real test-series job submission was performed by the coding agent. Windows sample rendering and local automated checks are separate from the Linux/systemd acceptance step above.
