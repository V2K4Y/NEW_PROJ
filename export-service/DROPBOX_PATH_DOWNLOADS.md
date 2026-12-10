# Deploy Dropbox downloads by path

Both metadata and temporary-link requests now use `dropbox_file_path`. New manifests preserve the stored token-relative path, adding only a leading slash if missing. They do not add `dropbox_base_path_live_folder` or send a stored Dropbox ID. Source queries no longer exclude files that lack IDs. The importer accepts path-only descriptors; the existing nullable ID column needs no migration.

The worker resolves actual size and revision from Dropbox. The ID returned by that successful path lookup is retained only inside metadata as `dropbox_resolved_id` to detect replacement files; it is never used as an API lookup reference. Link metadata must match that resolved identity, revision and size. Disk, streaming, ZIP and client ticket checks remain in place.

## Deploy

Stop development Tornado with Ctrl+C in its running terminal. Updated Windows files are `handlers/services/content_export.py` and `scripts/estimate_export_manifest.py`. `export_preparation.py` already loads this shared builder. Do not remove `dropbox_base_path_live_folder` from the source database: existing upload/move operations still use it.

Windows PowerShell:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
tar -czf "$env:TEMP\export-path-update.tar.gz" -C .\export-service src/dropbox.js src/worker.js src/repositories.js src/log.js
scp "$env:TEMP\export-path-update.tar.gz" exportadmin@exports.edugorilla.org:/home/exportadmin/
```

Ubuntu as exportadmin:

```bash
sudo systemctl stop export-api export-worker
sudo tar -czf "/var/backups/export-before-path-update-$(date +%Y%m%d-%H%M%S).tar.gz" \
  -C /opt/export-service src/dropbox.js src/worker.js src/repositories.js src/log.js
sudo tar -xzf "$HOME/export-path-update.tar.gz" -C /opt/export-service --no-same-owner
sudo chown root:root /opt/export-service/src/dropbox.js /opt/export-service/src/worker.js /opt/export-service/src/repositories.js /opt/export-service/src/log.js
sudo chmod 0644 /opt/export-service/src/dropbox.js /opt/export-service/src/worker.js /opt/export-service/src/repositories.js /opt/export-service/src/log.js
cd /opt/export-service
/opt/node/bin/node --check src/dropbox.js
/opt/node/bin/node --check src/worker.js
/opt/node/bin/node --check src/repositories.js
/opt/node/bin/node --check src/log.js
sudo systemctl start export-api export-worker
curl -sS -i http://127.0.0.1:3100/ready
```

Restart development Tornado with its usual command after updating Ubuntu. No migration, npm install, Nginx change, credential change or database reset is needed.

## Verify the supplied ebook by path

This checks metadata/link access, not content download or database modification. The file must exist and be accessible under the token.

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download \
  /opt/node/bin/node --env-file=/etc/export-service/export.env \
  --input-type=module <<'JS'
import { loadConfig } from './src/config.js';
import { DropboxSource } from './src/dropbox.js';
const source = new DropboxSource(loadConfig());
const file = { dropbox_file_path: '/static/media/wl_client/251995/ebook_course_images/Apr-2023/1681813468670 - Guidelines for Coding Practices.docx.pdf' };
try {
  const metadata = await source.metadata(file);
  console.log('PASS: Path metadata', { sizeBytes: metadata.size });
  file.file_size = metadata.size;
  file.metadata = { dropbox_rev: metadata.rev, dropbox_resolved_id: metadata.id };
  await source.temporaryLink(file);
  console.log('PASS: Path temporary link; URL withheld');
} catch (error) {
  const code = typeof error.code === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(error.code) ? error.code : 'dropbox_check_failed';
  console.log('FAIL:', { code });
  process.exitCode = 1;
}
JS
```

Create a fresh export through the UI. Old failed jobs keep the prefixed paths and failed rows; restarting services does not reset them. The worker does not strip prefixes from existing database rows or requeue exhausted jobs.

On Ubuntu, inspect the new client-1 E-Library submission:

```bash
sudo -u postgres psql -p 5443 -d exports_test -x -c "
SELECT id,request_id,status,file_count,downloaded_count,failed_count FROM export_jobs
WHERE client_id=1 AND dataset_key='e_library' ORDER BY created_at DESC LIMIT 1;
SELECT source_file_id,dropbox_file_path,dropbox_file_id,file_size,status,error_code
FROM export_files WHERE export_id=(SELECT id FROM export_jobs
WHERE client_id=1 AND dataset_key='e_library' ORDER BY created_at DESC LIMIT 1)
ORDER BY source_file_id LIMIT 3;"
sudo journalctl -u export-api -u export-worker -f -o short-iso
```

New records should contain `/static/media/...` paths and a null stored Dropbox ID. Unknown declared sizes can initially be zero; the worker resolves actual sizes before transfer. A path-mode `not_found` still requires investigating source access; this change cannot restore a deleted file or fix the account/token context.

Local verification: 34 Node tests and 14 isolated Python tests passed, covering stale/absent source IDs, exact path requests, path-only import, no added base, source selection without IDs, and rejection of changed identity/revision/size or unsafe URLs. No remote downloads or migrations were run by the agent.
