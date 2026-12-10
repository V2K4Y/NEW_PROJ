#!/usr/bin/env bash
# Operator-authorized deployment. Does not run migrations or create export jobs.
set -Eeuo pipefail
umask 022
export PATH="/opt/node/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export DEBIAN_FRONTEND=noninteractive
ROOT=/opt/export-service
ARCHIVE=/home/exportadmin/export-test-pdf-update.tar.gz
EXPECTED_SHA=104f424d3170bd20ae268c597dbda974935656b2d9b3a5bda91b20a67a108c5d
STATE_DIR=/var/lib/export-pdf-deployment
BACKUP="/var/backups/export-before-pdf-$(date +%Y%m%d-%H%M%S).tar.gz"
ENV_BACKUP="${BACKUP%.tar.gz}.env"
PAUSED=no
CHANGED=no
TIMER_ACTIVE=no
[[ $(id -u) == 0 ]] || { echo 'Run this installer with sudo.'; exit 1; }
install -d -o root -g root -m 0755 "$STATE_DIR"
exec 9>"$STATE_DIR/install.lock"
flock -n 9 || { echo 'Another PDF installation is running.'; exit 1; }
stage() { printf '%s\n' "$1" | tee "$STATE_DIR/status"; }
rollback() {
  local result=$?
  trap - ERR
  set +e
  stage 'FAILED: deployment stopped; restoring the previous services.'
  if [[ "$CHANGED" == yes ]]; then
    systemctl stop export-api export-worker
    tar --acls --xattrs -xzf "$BACKUP" -C "$ROOT"
    cp -p "$ENV_BACKUP" /etc/export-service/export.env
  fi
  if [[ "$PAUSED" == yes ]]; then
    systemctl reset-failed export-api export-worker
    systemctl start export-worker export-api
    [[ "$TIMER_ACTIVE" == yes ]] && systemctl start export-cleanup.timer
  fi
  printf 'Backup: %s\nEnvironment backup: %s\n' "$BACKUP" "$ENV_BACKUP"
  stage 'FAILED: previous code restored where installation had begun. Check service status and journal.'
  exit "$result"
}
trap rollback ERR
stage 'CHECKING: archive checksum and prerequisites'
printf '%s  %s\n' "$EXPECTED_SHA" "$ARCHIVE" | sha256sum -c -
test -x /opt/node/bin/node
test -f /etc/export-service/export.env
getent passwd exportsrv >/dev/null
getent group export-download >/dev/null
cd "$ROOT"

# Pause new submissions before checking active jobs. Existing workers are left
# running until the database confirms there are no unfinished export jobs.
stage 'CHECKING: pause new API requests and check active jobs'
systemctl stop export-api
PAUSED=yes
/opt/node/bin/node --env-file=/etc/export-service/export.env --input-type=module <<'JS'
import { createDb } from './src/db.js';
const db = createDb({ databaseUrl: process.env.DATABASE_URL });
try {
  const { rows } = await db.query("SELECT id,status FROM export_jobs WHERE status IN ('manifest_building','queued','downloading','packaging') ORDER BY created_at");
  console.log('Database:', new URL(process.env.DATABASE_URL).pathname.slice(1));
  if (rows.length) {
    console.log('Finish or resolve these active jobs before deploying:', rows);
    process.exitCode = 1;
  } else console.log('PASS: no active export jobs');
} catch (error) {
  console.log('Database check failed; code:', /^[a-z0-9_]+$/i.test(error.code || '') ? error.code : 'database_unavailable');
  process.exitCode = 1;
} finally { await db.end(); }
JS
systemctl stop export-worker
if systemctl is-active --quiet export-cleanup.timer; then
  TIMER_ACTIVE=yes
  systemctl stop export-cleanup.timer export-cleanup.service
fi

stage 'BACKING UP: existing code, dependencies and protected environment'
(umask 077; tar --acls --xattrs -czf "$BACKUP" src scripts package.json package-lock.json node_modules .env.example)
cp -p /etc/export-service/export.env "$ENV_BACKUP"
chmod 0600 "$BACKUP" "$ENV_BACKUP"
CHANGED=yes
stage 'INSTALLING: complete PDF release and locked Node dependencies'
tar -xzf "$ARCHIVE" -C "$ROOT" --no-same-owner
chown root:root src src/*.js package.json package-lock.json scripts/*.js
chmod 0755 src scripts
chmod 0644 src/*.js package.json package-lock.json scripts/*.js
/opt/node/bin/npm ci --ignore-scripts

stage 'INSTALLING: Chromium dependencies and English/Hindi fonts'
apt-get update
apt-get install -y fonts-noto-core fonts-noto-extra
install -d -o root -g root -m 0755 "$ROOT/.browsers"
PLAYWRIGHT_BROWSERS_PATH="$ROOT/.browsers" /opt/node/bin/node node_modules/playwright/cli.js install --with-deps chromium --only-shell
chmod -R a+rX "$ROOT/.browsers"

# Ubuntu 26 restricts unprivileged user namespaces. Permit them only for this
# browser executable while retaining Chromium's own sandbox and systemd limits.
if [[ $(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0) == 1 ]]; then
  test -n "$(find "$ROOT/.browsers" -type f -name chrome-headless-shell -print -quit)"
  stage 'CONFIGURING: browser-specific AppArmor user-namespace permission'
  cat >/etc/apparmor.d/export-pdf-chromium <<'PROFILE'
abi <abi/4.0>,
include <tunables/global>
profile export-pdf-chromium /opt/export-service/.browsers/**/chrome-headless-shell flags=(unconfined) {
  userns,
}
PROFILE
  chmod 0644 /etc/apparmor.d/export-pdf-chromium
  apparmor_parser -r /etc/apparmor.d/export-pdf-chromium
fi

stage 'CONFIGURING: browser cache location and private preview files'
sed -i '/^PLAYWRIGHT_BROWSERS_PATH=/d' /etc/export-service/export.env
printf '\nPLAYWRIGHT_BROWSERS_PATH=/opt/export-service/.browsers\n' >>/etc/export-service/export.env
if ! grep -q '^PDF_ASSET_ORIGINS=' /etc/export-service/export.env; then
  printf 'PDF_ASSET_ORIGINS=https://testseries.edugorilla.com,https://edugorilla.com\n' >>/etc/export-service/export.env
fi
chown root:export-download local-tests
chown -R root:export-download local-tests/test-series-905
chmod 0750 local-tests local-tests/test-series-905
chmod 0640 local-tests/test-series-905/response.json local-tests/test-series-905/rows.json
install -d -o exportsrv -g export-download -m 0750 /data/exports/.pdf-preview

stage 'VERIFYING: render the sample under worker-equivalent systemd restrictions'
systemd-run --wait --pipe --collect \
  -p User=exportsrv -p Group=export-download \
  -p WorkingDirectory=/opt/export-service \
  -p EnvironmentFile=/etc/export-service/export.env \
  -p NoNewPrivileges=true -p PrivateTmp=true \
  -p ProtectSystem=strict -p ProtectHome=true \
  -p ProtectKernelTunables=true -p ProtectKernelModules=true -p ProtectControlGroups=true \
  -p RestrictSUIDSGID=true -p LockPersonality=true -p CapabilityBoundingSet= \
  -p MemoryMax=2G -p 'ReadWritePaths=/data/exports /var/log/export-service' \
  /opt/node/bin/node scripts/render-test-pdfs.js \
  --input /opt/export-service/local-tests/test-series-905/response.json \
  --output-dir /data/exports/.pdf-preview

stage 'STARTING: API and worker; verify matching PDF release'
systemctl reset-failed export-api export-worker
systemctl start export-worker export-api
ready=no
for attempt in $(seq 1 60); do
  if curl -fsS --max-time 5 http://127.0.0.1:3100/ready 2>/dev/null | /opt/node/bin/node --input-type=module -e '
    let text=""; for await (const chunk of process.stdin) text+=chunk;
    try { const r=JSON.parse(text); if(!r.ok || r.release!=="test-pdf-20261012-v3" || r.workerRelease!==r.release || r.testSeriesFormat!=="pdf_per_language") process.exit(1); }
    catch { process.exit(1); }
  '; then ready=yes; break; fi
  sleep 1
done
test "$ready" == yes
curl -fsS http://127.0.0.1:3100/ready
printf '\n'
[[ "$TIMER_ACTIVE" == yes ]] && systemctl start export-cleanup.timer
PAUSED=no
trap - ERR
stage 'COMPLETE: PDF release installed; sample PDFs rendered; API and worker ready'
printf 'Backup retained: %s\nNo migration or export-job submission was performed.\n' "$BACKUP"
