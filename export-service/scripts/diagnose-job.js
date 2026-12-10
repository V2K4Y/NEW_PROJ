import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { DropboxSource } from '../src/dropbox.js';
import { UUID } from '../src/auth.js';

const safe = value => typeof value === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(value) ? value : null;
export function errorDetail(error) {
  let payload = error?.error;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch { payload = null; }
  }
  const detail = payload?.error;
  return { result: 'FAIL', httpStatus: Number.isInteger(error?.status) ? error.status : null,
    errorTag: safe(detail?.['.tag']), pathError: safe(detail?.path?.['.tag']),
    networkCode: safe(error?.cause?.code || error?.code) };
}

// Call the raw SDK so the worker's current HTTP-409 normalization cannot hide the cause.
// Never return source paths, Dropbox IDs, tokens, URLs, or raw exception messages.
export async function probeReference(client, file, referenceType, pause = sleep) {
  const path = referenceType === 'stored_id' ? file.dropbox_file_id : file.dropbox_file_path;
  if (!path) return { result: 'SKIP', reason: 'empty_reference' };
  let metadata;
  try {
    await pause(250);
    metadata = (await client.filesGetMetadata({ path })).result;
  } catch (error) { return { stage: 'metadata', ...errorDetail(error) }; }
  const report = { result: 'PASS', metadataType: safe(metadata['.tag']),
    matchesStoredId: metadata.id === file.dropbox_file_id,
    matchesStoredPath: typeof metadata.path_lower === 'string' &&
      metadata.path_lower === file.dropbox_file_path?.toLowerCase(),
    sizeBytes: Number.isSafeInteger(metadata.size) ? metadata.size : null,
    storedSizeBytes: String(file.file_size),
    matchesPinnedRevision: file.metadata?.dropbox_rev ? metadata.rev === file.metadata.dropbox_rev : null,
    downloadable: typeof metadata.is_downloadable === 'boolean' ? metadata.is_downloadable : null };
  if (metadata['.tag'] !== 'file') return { ...report, result: 'FAIL', stage: 'metadata', reason: 'reference_is_not_file' };
  try {
    await pause(250);
    const link = (await client.filesGetTemporaryLink({ path })).result;
    report.temporaryLink = { result: 'PASS', sameId: link.metadata.id === metadata.id,
      sameRevision: link.metadata.rev === metadata.rev, sameSize: link.metadata.size === metadata.size,
      urlWithheld: true };
  } catch (error) { report.temporaryLink = errorDetail(error); }
  return report;
}

export async function diagnose(db, source, id, limit, emit = console.log) {
  const { rows } = await db.query(`SELECT id,client_id,dataset_key,status,file_count,downloaded_count,
    failed_count,total_bytes,downloaded_bytes,attempts,error_code FROM export_jobs WHERE id=$1`, [id]);
  if (!rows.length) throw Object.assign(new Error(), { code: 'job_not_found' });
  const failures = await db.query(`SELECT source_kind,status,error_code,count(*) AS entries,
    coalesce(sum(file_size),0) AS bytes FROM export_files WHERE export_id=$1
    GROUP BY source_kind,status,error_code ORDER BY source_kind,status,error_code`, [id]);
  emit({ event: 'database_snapshot', job: rows[0], files: failures.rows });
  let cursor = '00000000-0000-0000-0000-000000000000', checked = 0;
  const outcomes = {};
  while (checked < limit) {
    const page = await db.query(`SELECT id,status,error_code,dropbox_file_id,dropbox_file_path,file_size,metadata
      FROM export_files WHERE export_id=$1 AND source_kind='dropbox' AND id>$2
      ORDER BY id LIMIT $3`, [id, cursor, Math.min(50, limit - checked)]);
    if (!page.rows.length) break;
    for (const file of page.rows) {
      const idResult = await probeReference(source.client, file, 'stored_id');
      const pathResult = await probeReference(source.client, file, 'stored_path');
      const outcome = idResult.result === 'PASS' && pathResult.result === 'PASS' ? 'both_resolve' :
        idResult.result === 'PASS' ? 'id_only_resolves' : pathResult.result === 'PASS' ? 'path_only_resolves' : 'neither_resolves';
      outcomes[outcome] = (outcomes[outcome] || 0) + 1;
      emit({ event: 'reference_check', exportFileId: file.id, storedStatus: file.status,
        storedError: safe(file.error_code), outcome, storedId: idResult, storedPath: pathResult });
      checked++; cursor = file.id;
      if ([idResult, pathResult, idResult.temporaryLink, pathResult.temporaryLink]
        .some(report => [401, 403, 429].includes(report?.httpStatus))) {
        emit({ event: 'diagnostic_stopped', reason: 'auth_scope_or_rate_limit', checked, outcomes });
        return;
      }
    }
  }
  emit({ event: 'diagnostic_complete', checked, outcomes,
    note: 'Metadata and temporary-link checks only; no content download or database/queue changes.' });
}

async function main() {
  const [id, option] = process.argv.slice(2);
  if (!UUID.test(id || '') || process.argv.length > 4 ||
      (option && option !== '--all' && !/^--limit=[1-9][0-9]{0,3}$/.test(option))) {
    console.error('Usage: node scripts/diagnose-job.js JOB_UUID [--all|--limit=10]');
    process.exitCode = 1; return;
  }
  const limit = option === '--all' ? Number.MAX_SAFE_INTEGER : option ? Number(option.split('=')[1]) : 10;
  const config = loadConfig(), db = createDb(config), source = new DropboxSource(config);
  try {
    console.log(JSON.stringify({ event: 'diagnostic_started', exportId: id,
      authMode: 'access_token', referenceLimit: option === '--all' ? 'all' : limit }));
    await diagnose(db, source, id, limit, report => console.log(JSON.stringify(report)));
  } finally { await db.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(JSON.stringify({ event: 'diagnostic_failed', ...errorDetail(error) }));
    process.exitCode = 1;
  });
}
