# Shaman export service

[EXPORT_SERVER_COMMAND_RUNBOOK.md](EXPORT_SERVER_COMMAND_RUNBOOK.md) is the categorized, collapsible operator reference for health checks, logs, storage, PostgreSQL, manifests, Dropbox diagnosis, BullMQ queue order/prioritization, packaging, retention, deployment, networking and guarded cleanup.

**Test-series exports:** Shaman reserves an export and sends signed batches of test rows in the background. The export server converts each test and language into a sanitized UTF-8 HTML file and packages the ZIP after finalization. Each file includes questions, choices, passages, answer key, explanations, image references, and the MathJax 3.2 browser renderer. The [earlier PDF setup](TEST_SERIES_PDF_SETUP.md) applies to legacy PDF jobs and local PDF previews. Deploy the export API and worker before enabling the matching Shaman changes.

[Test Series heap-crash fix](TEST_SERIES_HEAP_FIX.md) covers the v14 parser update for large individual SQL rows, the regression check, and deployment over v13.

Check `http://127.0.0.1:3100/ready` on the export server for matching API and worker releases and `testSeriesUpload: chunked_sql_rows_json`. An unsigned JSON POST to `/internal/exports/test-series-create` should return HTTP 401. If loopback returns 401 and the HTTPS endpoint returns 404, check the Nginx route for `/internal/`.

Deploy this separate project to `/opt/export-service` on the Linux export server.

**Current update:** [RAW_MEDIA_SETUP.md](RAW_MEDIA_SETUP.md) covers the SQL-row JSON receiver, access-token-only downloads and filename extensions. Follow that update instead of older Dropbox authentication/deployment instructions.

[DROPBOX_PATH_DOWNLOADS.md](DROPBOX_PATH_DOWNLOADS.md) is the latest Dropbox update: path lookups without an added `/Apps/...` prefix, deployment and verification.

[DROPBOX_ACCESS_TOKEN.md](DROPBOX_ACCESS_TOKEN.md) explains access-token-only mode, the three-file deployment and credential checks. Refresh-token support has been removed; only `DROPBOX_ACCESS_TOKEN` is used.

[WORKER_DIAGNOSIS.md](WORKER_DIAGNOSIS.md) explains repeated `all_sources_unavailable` failures, the read-only `scripts/diagnose-job.js` checks, source ID/path differences and processing edge cases.

The latest flow uses [SINGLE_REQUEST_DEPLOYMENT.md](SINGLE_REQUEST_DEPLOYMENT.md): complete local Tornado preparation, one streaming upload, manual refresh with download links, monitoring, and the guarded operator-requested test-data reset. No migration is required. Earlier flow documents describe the previous separate chunk-transfer flow.

Read [FLOW_AND_API_CONTRACT.md](FLOW_AND_API_CONTRACT.md) for the visual click-to-download sequence, exact API bodies, dataset behavior, status transitions and edge-case constraints.

After setup, follow [TESTING.md](TESTING.md) to verify the isolated `exports_test` database, HTTPS authentication, a synthetic export, development Tornado, client ownership and Dropbox-backed downloads. Migration execution has been authorized for the separate test database; no migration has been executed by this agent.

Use [LOGGING_AND_TRACE.md](LOGGING_AND_TRACE.md) for correlated Tornado/API/worker/browser stage logs and diagnosing a stuck `manifest_building` job.

Start with [FRESH_SERVER_SETUP.md](FRESH_SERVER_SETUP.md) for the replacement Ubuntu server with its own public IP: storage creation, packages, SSH, Windows transfer, PostgreSQL/Redis, Cloudflare, direct HTTPS on 443, production/development IP restrictions, client download authorization, startup and verification. Its [Nginx configuration](nginx/exports-public-443.conf) ships inside this folder. The migration was initially deferred; the user subsequently authorized its execution against the separate test database.

[IMPLEMENTATION_AND_SETUP.md](IMPLEMENTATION_AND_SETUP.md) provides additional component and implementation context. Its previous server addresses and port-forwarding deployment are historical; follow the fresh-server guide for deployment.

Read [the complete setup and implementation guide](../docs/wl-admin-export-production-guide.md) for Linux installation, independent PostgreSQL/Redis, Dropbox OAuth, TLS, systemd, trusted Tornado integration, per-part signed links, tests and operations. The [full source bundle](../docs/wl-admin-export-full-source.md) includes all first-party code and the exact Tornado/dashboard integration sections.

Requires Node 24 LTS. Install locked dependencies with `npm ci --ignore-scripts`. Service secrets are supplied by systemd's protected `/etc/export-service/export.env`, not committed source.

The ZIP64 verification test requires Python 3 (`python3` on Linux, `python` on Windows). Set `PYTHON` to the interpreter's executable path if it is installed elsewhere. Python is used to independently validate generated ZIP archives; the Node API and worker do not launch it.

`npm test` runs security, streaming, bounded-concurrency, API and ZIP64 tests without a database migration. PostgreSQL integration and staging acceptance are separate opt-in checks. **No migration has been executed by this agent.** The user authorized manual migration of the separate test database. No startup process applies migrations automatically.
