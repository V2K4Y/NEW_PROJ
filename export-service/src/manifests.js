import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { UUID, HttpError } from './auth.js';
import { makeDirectories, assertNoSymlinks, resolveWithin, jobRelative } from './paths.js';

export function manifestRelative(requestId, digest) {
  if (!UUID.test(requestId || '') || !/^[a-f0-9]{64}$/.test(digest || '')) throw new HttpError(400, 'invalid_manifest');
  return `.manifests/${requestId}-${digest}.ndjson`;
}
export async function retainManifest(config, body, source) {
  const relative = manifestRelative(body.request_id, body.manifest_sha256);
  await makeDirectories(config.root, '.manifests');
  const filename = resolveWithin(config.root, relative);
  try {
    await fsp.copyFile(source, filename, fs.constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    await assertNoSymlinks(config.root, relative);
    const digest = createHash('sha256');
    for await (const chunk of fs.createReadStream(filename, { flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW })) digest.update(chunk);
    if (digest.digest('hex') !== body.manifest_sha256) throw new HttpError(503, 'manifest_archive_mismatch');
  }
  await assertNoSymlinks(config.root, relative);
  const handle = await fsp.open(filename, fs.constants.O_RDWR | fs.constants.O_NOFOLLOW);
  try { await handle.chmod(0o600); await handle.sync(); } finally { await handle.close(); }
  return { relative, bytes: body.manifest_bytes };
}

export async function writeProcessingManifest(config, repo, job) {
  const directory = jobRelative(Number(job.client_id), job.id);
  await makeDirectories(config.root, directory);
  const relative = directory + '/processing-manifest.ndjson';
  const temporary = resolveWithin(config.root, relative + '.part');
  await fsp.rm(temporary, { force: true });
  const handle = await fsp.open(temporary, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
  let records = 0;
  try {
    for await (const file of repo.files(job.id)) {
      await handle.writeFile(JSON.stringify({ export_file_id: file.id, source_file_id: file.source_file_id,
        source_kind: file.source_kind, file_name: file.file_name, folder_path: file.folder_path,
        dropbox_file_path: file.source_kind === 'dropbox' ? file.dropbox_file_path : null,
        actual_or_declared_bytes: Number(file.file_size), status: file.status,
        error_code: file.error_code || null, revision: file.metadata?.dropbox_rev || null }) + '\n');
      records++;
    }
    await handle.sync();
  } finally { await handle.close(); }
  await fsp.rename(temporary, resolveWithin(config.root, relative));
  return { relative, records };
}

export async function cleanupManifests(config, db, log, now = Date.now()) {
  let directory;
  try {
    await assertNoSymlinks(config.root, '.manifests');
    directory = await fsp.opendir(resolveWithin(config.root, '.manifests'));
  } catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for await (const entry of directory) {
    const match = /^([a-f0-9-]{36})-([a-f0-9]{64})\.ndjson$/i.exec(entry.name);
    if (!match || !UUID.test(match[1]) || !entry.isFile()) continue;
    const relative = '.manifests/' + entry.name;
    const filename = await assertNoSymlinks(config.root, relative);
    const stat = await fsp.stat(filename);
    const { rows } = await db.query('SELECT expires_at FROM export_jobs WHERE request_id=$1', [match[1]]);
    // Accepted copies follow job expiry. Rejected/dry-run copies remain available for 24 hours.
    const expiry = rows[0] ? Date.parse(rows[0].expires_at) : stat.mtimeMs + 86400000;
    if (Number.isFinite(expiry) && expiry <= now) {
      await fsp.unlink(filename);
      log?.info({ event: 'manifest_archive_expired', requestId: match[1] }, 'Retained manifest removed after expiry');
    }
  }
}
