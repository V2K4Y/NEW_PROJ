#!/usr/bin/env bash
set -Eeuo pipefail

ROOT=/opt/export-service
STAGED=/home/exportadmin/export-update-20261012
ARCHIVE="$STAGED/export-update.tar.gz"
EXPECTED_SHA=REPLACE_ARCHIVE_SHA256
NODE=/opt/node/bin/node
BACKUP="/var/backups/export-before-path-logs-$(date +%Y%m%d-%H%M%S).tar.gz"
STOPPED=0
CLEANUP_TIMER=0

if [ "$(id -u)" -ne 0 ]; then
  printf 'Run this installer with sudo.\n' >&2
  exit 1
fi
for directory in "$ROOT" "$ROOT/src" "$ROOT/scripts"; do
  [ "$(readlink -f "$directory")" = "$directory" ] || { printf 'Unexpected service path: %s\n' "$directory" >&2; exit 1; }
done
printf '%s  %s\n' "$EXPECTED_SHA" "$ARCHIVE" | sha256sum -c -
while IFS= read -r entry; do
  [[ "$entry" =~ ^src/[A-Za-z0-9_.-]+\.js$ || "$entry" =~ ^scripts/(deployment-check|verify-upload|job-status)\.js$ || "$entry" == release-manifest.json ]] || {
    printf 'Unexpected archive entry: %s\n' "$entry" >&2; exit 1;
  }
done < <(tar -tzf "$ARCHIVE")

rollback() {
  trap - ERR
  set +e
  printf 'FAIL: Update did not pass. Restoring code backup: %s\n' "$BACKUP" >&2
  if [ "$STOPPED" -eq 1 ]; then
    tar -xzf "$BACKUP" -C "$ROOT" --no-same-owner
    systemctl start export-api export-worker
  fi
  if [ "$CLEANUP_TIMER" -eq 1 ]; then systemctl start export-cleanup.timer; fi
  exit 1
}
trap rollback ERR

printf 'STEP 1: Backing up existing source and job-status script.\n'
tar -czf "$BACKUP" -C "$ROOT" src scripts/job-status.js
printf 'STEP 2: Stopping services for a consistent update.\n'
if systemctl is-active --quiet export-cleanup.timer; then
  CLEANUP_TIMER=1
  systemctl stop export-cleanup.timer
fi
if systemctl is-active --quiet export-cleanup.service; then systemctl stop export-cleanup.service; fi
systemctl stop export-api export-worker
STOPPED=1

printf 'STEP 3: Installing the complete matched release.\n'
tar -xzf "$ARCHIVE" -C "$ROOT" --no-same-owner --no-same-permissions --unlink-first
while IFS= read -r entry; do
  chown root:root "$ROOT/$entry"
  chmod 0644 "$ROOT/$entry"
done < <(tar -tzf "$ARCHIVE")

printf 'STEP 4: Verifying hashes, syntax and path-only validation.\n'
"$NODE" "$ROOT/scripts/deployment-check.js"
printf 'STEP 5: Starting API and worker.\n'
systemctl start export-api export-worker
READY=0
for attempt in {1..15}; do
  if curl -fsS http://127.0.0.1:3100/ready > "$STAGED/ready.json"; then READY=1; break; fi
  sleep 1
done
[ "$READY" -eq 1 ] || { printf 'API/worker did not become ready.\n' >&2; false; }
cat "$STAGED/ready.json"
printf '\nSTEP 6: Checking a valid upload, an informative rejection and the actual 88-record manifest.\n'
"$NODE" --env-file=/etc/export-service/export.env "$ROOT/scripts/verify-upload.js" \
  --manifest "$STAGED/manifest-sample.ndjson" --summary "$STAGED/manifest-summary.json"
if [ "$CLEANUP_TIMER" -eq 1 ]; then systemctl start export-cleanup.timer; fi
printf 'PASS: Release installed and validated. No migrations or database resets were run.\n'
printf 'Backup: %s\nRestart development Tornado, then create a fresh export.\n' "$BACKUP"
