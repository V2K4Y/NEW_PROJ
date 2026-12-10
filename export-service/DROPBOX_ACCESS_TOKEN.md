> Superseded by [RAW_MEDIA_SETUP.md](RAW_MEDIA_SETUP.md). Refresh-token support is removed. The older three-file deployment below is insufficient for the new SQL-row receiver.

# Access-token-only Dropbox mode

Latest lookup behavior: [DROPBOX_PATH_DOWNLOADS.md](DROPBOX_PATH_DOWNLOADS.md). Both authentication modes now resolve metadata and download links by `dropbox_file_path`.

The worker supports the same authentication approach as `new Dropbox({accessToken})`: its DropboxAuth instance contains only the configured access token and makes no refresh request. All existing metadata/revision checks, bounded concurrency, streaming, file-size verification, atomic partial-file handling, disk reserve and signed client downloads are retained. It does not use the prototype script's filename/path logging or full exception output.

## Deploy three files

Windows PowerShell from the updated project:

```powershell
Set-Location 'D:\VKY\Projects\shaman'
tar -czf "$env:TEMP\export-access-token-update.tar.gz" -C .\export-service src/config.js src/dropbox.js src/log.js
scp "$env:TEMP\export-access-token-update.tar.gz" exportadmin@exports.edugorilla.org:/home/exportadmin/
```

Use your usual SSH host/IP if different. The domain needs DNS-only for direct SSH. On Ubuntu as exportadmin:

```bash
sudo tar -czf "/var/backups/export-before-access-token-$(date +%Y%m%d-%H%M%S).tar.gz" \
  -C /opt/export-service src/config.js src/dropbox.js src/log.js
sudo systemctl stop export-api export-worker
sudo tar -xzf "$HOME/export-access-token-update.tar.gz" -C /opt/export-service --no-same-owner
sudo chown root:root /opt/export-service/src/config.js /opt/export-service/src/dropbox.js /opt/export-service/src/log.js
sudo chmod 0644 /opt/export-service/src/config.js /opt/export-service/src/dropbox.js /opt/export-service/src/log.js
sudoedit /etc/export-service/export.env
```

Add/replace:

```ini
DROPBOX_AUTH_MODE=access_token
DROPBOX_ACCESS_TOKEN="YOUR_WORKING_ACCESS_TOKEN"
```

Store the actual working token in that protected file, not in a command line or chat. Do not change the database, Redis, internal/HMAC/ticket secrets or Dropbox file paths. Existing app-key/app-secret/refresh-token entries may remain; access-token mode ignores them.

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node --check src/config.js
sudo -u exportsrv -g export-download /opt/node/bin/node --check src/dropbox.js
sudo systemctl start export-api export-worker
sudo systemctl status export-api export-worker --no-pager
```

No dependency install, migration, Nginx change or Tornado update is needed for this authentication change. The previous single-upload changes must already be deployed.

## Mode selection

- `DROPBOX_AUTH_MODE=access_token`: requires only a valid `DROPBOX_ACCESS_TOKEN`; refresh credentials ignored.
- `DROPBOX_AUTH_MODE=refresh_token`: requires app key, secret and refresh token; access token ignored.
- No explicit mode: a nonempty access token selects access-token mode; otherwise refresh-token mode is used, preserving previous deployments.

The token can expire or be revoked; this mode cannot refresh it automatically. Update the token in the environment file and restart services when necessary. Do not use the earlier diagnostic that explicitly calls `source.auth.refreshAccessToken()` in access-token mode; that operation is deliberately unavailable without app credentials. Test metadata and temporary-link access instead.

## Verify without printing token or file paths

```bash
cd /opt/export-service
sudo -u exportsrv -g export-download /opt/node/bin/node \
  --env-file=/etc/export-service/export.env --input-type=module <<'JS'
import { loadConfig } from './src/config.js';
import { DropboxSource } from './src/dropbox.js';
import { createDb } from './src/db.js';
const config = loadConfig();
if (config.dropboxMode !== 'access_token') throw new Error('Expected access-token mode');
const source = new DropboxSource(config), db = createDb(config);
try {
  const {rows} = await db.query(`SELECT dropbox_file_path FROM export_files
    WHERE export_id=$1 AND source_kind='dropbox' ORDER BY id LIMIT 1`,
    ['97ff2dac-93de-4a74-9dd8-ea97547ecc47']);
  if (!rows.length) throw new Error('no_file_entry');
  const file = rows[0];
  const metadata = await source.metadata(file);
  console.log('Metadata OK:', {sizeBytes: metadata.size});
  file.file_size = metadata.size;
  file.metadata = {dropbox_rev: metadata.rev, dropbox_resolved_id: metadata.id};
  await source.temporaryLink(file);
  console.log('Temporary link OK; URL withheld');
} catch (error) {
  const code = typeof error.code === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(error.code)
    ? error.code : 'dropbox_check_failed';
  console.log('Check failed:', {code, httpStatus: Number.isInteger(error.status) ? error.status : null});
  process.exitCode = 1;
} finally { await db.end(); }
JS
```

The example job above predates the path update and may contain the old added prefix. Use a fresh job created after deploying the path update, or use the explicit unprefixed check in DROPBOX_PATH_DOWNLOADS.md. A working token must cover metadata permission too; successful temporary-link access alone does not prove metadata access. Old exhausted jobs stay failed; restarting services does not reset their attempts.
