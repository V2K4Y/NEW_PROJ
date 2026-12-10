# Test Series large-row heap fix — v14

The November 28 failure for export `6e247fd8-38b9-434d-9647-081dc6a04db1`
occurred while importing chunk sequence 10. Sequences 0–9 returned HTTP 200.
Sequence 10 contained one record in 49,905,452 bytes. At 06:11:18 UTC
(11:41:18 IST), Node reported a JavaScript heap OOM and aborted. Systemd
restarted the API five seconds later, and Shaman aborted the reservation.
The HTTP 502 is the upstream failure seen when the API process died.

`sqlRows()` in `src/upload.js` concatenated each character into the pending
record string. This creates millions of temporary V8 string nodes for a large
record. Streaming the HTTP request to disk does not prevent that allocation.
The parser now scans each input buffer and retains a slice per buffer, joining
once per complete record. UTF-8 decoding, JSON validation, forbidden prototype
keys, record indices and the upload protocol are preserved. Memory still scales
with the largest individual row during JSON parsing; it does not scale with the
complete manifest. No upload or heap limits were increased.

The existing sender's batch-size target cannot divide one SQL row. Reducing
the number of rows per batch would still send this large row on its own.

## Verification

The new synthetic regression parses a 50,000,000-character field followed by
another record in a child process with `--max-old-space-size=256`. The old
parser reproduced the heap OOM; the updated parser passed. Boundary tests
cover escaped quotes/backslashes, multibyte UTF-8, nested objects, malformed
JSON and forbidden keys. All 29 tests in these files passed locally:

```bash
node --test test/sql-rows.test.js test/raw-media.test.js test/test-pdf.test.js test/upload.test.js
```

Local Node is 20.20.0; the service requires Node 24. The standalone regression
is also included in the patch so it can be checked with the server's Node 24.
The full local suite reported 50 passes and four failures: two Windows EPERM
rename errors and two test modules unable to load the missing `exceljs`
dependency. Live PostgreSQL and the original customer row were not tested.

## Transfer from Windows

The patch is for a server currently running `test-html-chunks-20261112-v13`.
It contains `src/upload.js`, `src/release.js`, `test/sql-rows.test.js`, this guide,
and `PATCH-SHA256SUMS`. The new release is `test-html-chunks-20261128-v14`.

```powershell
Set-Location 'D:\VKY\Projects\shaman'
scp .\output\shaman-test-series-heap-fix-v14.tar.gz .\output\shaman-test-series-heap-fix-v14.tar.gz.sha256 exportadmin@exports.edugorilla.org:/home/exportadmin/
```

## Install on export-01

Let other active exports finish before stopping the services. Inspect them:

```bash
sudo -u postgres psql -X -p 5443 -d exports_test -P pager=off -c "SELECT id,status FROM export_jobs WHERE status IN ('manifest_building','queued','downloading','packaging') ORDER BY created_at;"
```

Run the following in the same shell. Stop if the current release check fails;
the patch should be reviewed against a different installed version first.

```bash
set -euo pipefail
cd "$HOME"
sha256sum -c shaman-test-series-heap-fix-v14.tar.gz.sha256
archive="$HOME/shaman-test-series-heap-fix-v14.tar.gz"
cd /opt/export-service
/opt/node/bin/node --input-type=module -e "import {RELEASE} from './src/release.js'; if (RELEASE !== 'test-html-chunks-20261112-v13') throw new Error('Expected v13; found ' + RELEASE); console.log(RELEASE)"
backup="/var/backups/export-before-heap-v14-$(date +%Y%m%d-%H%M%S).tar.gz"
sudo tar -czf "$backup" -C /opt/export-service src/upload.js src/release.js
printf 'Rollback backup: %s\n' "$backup"
sudo systemctl stop export-api export-worker
sudo tar -xzf "$archive" -C /opt/export-service --no-same-owner
sudo chown root:root src/upload.js src/release.js test/sql-rows.test.js PATCH-SHA256SUMS TEST_SERIES_HEAP_FIX.md
sudo chmod 0644 src/upload.js src/release.js test/sql-rows.test.js PATCH-SHA256SUMS TEST_SERIES_HEAP_FIX.md
sha256sum -c PATCH-SHA256SUMS
/opt/node/bin/node --check src/upload.js
/opt/node/bin/node --check src/release.js
sudo -u exportsrv /opt/node/bin/node --test test/sql-rows.test.js
sudo systemctl start export-worker export-api
```

If a step after stopping fails, restore with the rollback commands below
before retrying. No migration, dependency installation, environment edit or
Tornado change is needed for this patch. Restarting both services loads the
same release marker into the API and worker.

After the worker heartbeat appears, check:

```bash
curl -fsS http://127.0.0.1:3100/ready
sudo journalctl -u export-api -u export-worker --since '5 minutes ago' --no-pager -o cat
```

`release` and `workerRelease` must both be `test-html-chunks-20261128-v14`.
Then create a fresh Test Series export from Shaman. The old job is already
failed and does not resume automatically. Confirm the new transfer accepts
the large single-record chunk, reaches `manifest_finalized`, and then completes
worker processing and packaging. The synthetic regression establishes the
parser fix; this fresh export verifies the actual source row and server.

## Rollback

Use the backup path printed during installation. In the same shell, `$backup`
already contains it:

```bash
sudo systemctl stop export-api export-worker
sudo tar -xzf "$backup" -C /opt/export-service --no-same-owner
sudo systemctl start export-worker export-api
curl -fsS http://127.0.0.1:3100/ready
```
