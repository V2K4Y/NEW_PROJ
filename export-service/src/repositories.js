import { randomUUID, createHash } from 'node:crypto';
import { posix } from 'node:path';
import { transaction } from './db.js';
import { HttpError, UUID, identity } from './auth.js';
import { safeName } from './paths.js';
import { normalizeTest, languageName, testFolders } from './test-data.js';
import { mediaRecords, artifactFragments, sqlRows } from './upload.js';
export const ACTIVE = ['manifest_building', 'queued', 'downloading', 'packaging'];
export const LABELS = { users: 'Users', video_courses: 'Video Courses', live_classes: 'Live Class Recordings', e_library: 'E-Library', test_series: 'Test Series' };
// Null Dropbox paths are intentionally skipped before media validation.
export function skipNullDropboxPath(file) {
  return file !== null && typeof file === 'object' && !Array.isArray(file) &&
    (file.dropbox_file_path === null ||
      (typeof file.dropbox_file_path === 'string' && file.dropbox_file_path.trim() === ''));
}
export function validateFile(file) {
  const invalid = (field, reason) => { throw new HttpError(400, 'invalid_file', { field, reason }); };
  if (!file || typeof file !== 'object' || Array.isArray(file)) invalid('record', 'expected_object');
  if (typeof file.source_file_id !== 'string' || !file.source_file_id) invalid('source_file_id', 'required_text');
  if (file.source_file_id.length > 500) invalid('source_file_id', 'too_long');
  if (!Number.isSafeInteger(file.file_size) || file.file_size < 0) invalid('file_size', 'nonnegative_integer_required');
  if (!Array.isArray(file.folder_path) || file.folder_path.length < 1 || file.folder_path.length > 8) invalid('folder_path', 'invalid_folder_array');
  if (file.folder_path.some(v => typeof v !== 'string' || v.length > 255)) invalid('folder_path', 'invalid_folder_component');
  if (typeof file.file_name !== 'string' || !file.file_name) invalid('file_name', 'required_text');
  if (file.file_name.length > 255) invalid('file_name', 'too_long');
  if (typeof file.dropbox_file_path !== 'string' || !file.dropbox_file_path.startsWith('/')) invalid('dropbox_file_path', 'absolute_path_required');
  if (file.dropbox_file_path.length > 4096) invalid('dropbox_file_path', 'too_long');
  if (/[\\\x00-\x1f]/.test(file.dropbox_file_path) || file.dropbox_file_path.split('/').some(p => p === '..' || p === '.')) invalid('dropbox_file_path', 'unsafe_path');
  if (file.dropbox_file_id != null && file.dropbox_file_id !== '' &&
      (typeof file.dropbox_file_id !== 'string' || !/^id:[A-Za-z0-9_-]+$/.test(file.dropbox_file_id))) invalid('dropbox_file_id', 'invalid_optional_id');
  if (file.course_id !== undefined && !Number.isSafeInteger(file.course_id)) invalid('course_id', 'integer_required');
  return file;
}
export function validateManifestHeader(body) {
  identity(body);
  if (!Object.hasOwn(LABELS, body.dataset_key)) throw new HttpError(400, 'invalid_manifest', { field: 'dataset_key', reason: 'unknown_dataset' });
  if (typeof body.requester_name !== 'string' || body.requester_name.length > 255) throw new HttpError(400, 'invalid_manifest', { field: 'requester_name', reason: 'invalid_text' });
  if (!Number.isFinite(Date.parse(body.requested_at))) throw new HttpError(400, 'invalid_manifest', { field: 'requested_at', reason: 'invalid_timestamp' });
}
export function validateFileAt(file, recordIndex) {
  try { return validateFile(file); }
  catch (error) { if (error instanceof HttpError) error.diagnostics = { ...error.diagnostics, recordIndex }; throw error; }
}

function workerFailureStage(code) {
  if (code === 'transfer_failed') return 'manifest_transfer';
  if (code === 'all_sources_unavailable' || code?.startsWith('dropbox_') || code?.startsWith('source_')) return 'source_processing';
  if (code?.startsWith('pdf_') || code === 'invalid_test_record') return 'test_pdf_rendering';
  if (code === 'insufficient_disk' || code?.startsWith('export_mount_') || code === 'export_root_symlink') return 'storage_reservation';
  if (code === 'part_limit_exceeded' || code?.startsWith('zip_') || code === 'packaging_failed') return 'packaging';
  if (code === 'export_expired') return 'expiry_check';
  return 'worker_processing';
}
export function downloadName(name, sourcePath) {
  if (typeof name !== 'string' || typeof sourcePath !== 'string') return name;
  const extension = posix.extname(sourcePath);
  if (!extension || name.toLowerCase().endsWith(extension.toLowerCase())) return name;
  // Source path identifies the actual format; names such as "Lecture 1.2"
  // are titles, while an existing known file suffix is replaced if stale.
  const oldExtension = posix.extname(name);
  const known = /^(?:\.(?:webm|mp4|m4v|mov|mkv|avi|wmv|flv|mpeg|mpg|3gp|pdf|epub|docx?|pptx?|xlsx?|mp3|m4a|wav|ogg|zip))$/i;
  return (known.test(oldExtension) ? name.slice(0, -oldExtension.length) : name) + extension;
}
export function mediaRow(file, dataset, recordIndex) {
  if (skipNullDropboxPath(file)) return null;
  const invalid = (field, reason) => { throw new HttpError(400, 'invalid_file', { field, reason, recordIndex }); };
  const contentId = dataset === 'live_classes' ? file.schedule_id : file.content_id;
  if (!Number.isSafeInteger(file.course_id)) invalid('course_id', 'integer_required');
  if (!Number.isSafeInteger(contentId)) invalid(dataset === 'live_classes' ? 'schedule_id' : 'content_id', 'integer_required');
  if (typeof file.folder_name !== 'string') invalid('folder_name', 'required_text');
  const mb = file.dropbox_file_size == null ? 0 : file.dropbox_file_size;
  if (typeof mb !== 'number' || !Number.isFinite(mb) || mb < 0 || !Number.isSafeInteger(Math.round(mb * 1048576)))
    invalid('dropbox_file_size', 'nonnegative_mb_number_required');
  // Only internal DB/ZIP fields are derived here. The received array is retained
  // verbatim. Stored Dropbox IDs are deliberately not copied to lookup fields.
  return validateFileAt({
    source_file_id: dataset + ':' + createHash('sha256').update(JSON.stringify(
      [file.course_id, contentId, file.parent_folder_name ?? null])).digest('hex'),
    course_id: file.course_id, course_name: file.folder_name,
    folder_path: [LABELS[dataset], file.folder_name,
      ...(typeof file.parent_folder_name === 'string' && file.parent_folder_name ? [file.parent_folder_name] : [])],
    file_name: downloadName(file.file_name, file.dropbox_file_path), dropbox_file_path: file.dropbox_file_path,
    file_size: Math.round(mb * 1048576), metadata: { source_row: file }
  }, recordIndex);
}
async function* importedMedia(body, filename) {
  if (body.manifest_format !== 'sql_rows_json') {
    for await (const file of mediaRecords(filename)) {
      yield skipNullDropboxPath(file) ? null : file;
    }
    return;
  }
  let index = 0;
  for await (const row of sqlRows(filename)) yield mediaRow(row, body.dataset_key, ++index);
}
export async function validateManifest(body, filename, config) {
  validateManifestHeader(body);
  let records = 0, bytes = 0;
  if (body.dataset_key === 'users' && body.manifest_format === 'sql_rows_json') {
    for await (const row of sqlRows(filename)) records++;
    bytes = body.manifest_bytes;
  } else if (body.dataset_key === 'test_series' && body.manifest_format === 'sql_rows_json') {
    for await (const row of sqlRows(filename)) { normalizeTest(row); records++; }
    bytes = body.manifest_bytes;
  } else if (['users', 'test_series'].includes(body.dataset_key)) {
    for await (const fragment of artifactFragments(filename)) {
      records += fragment.reduce((sum, byte) => sum + (byte === 10 ? 1 : 0), 0);
      bytes += fragment.length;
    }
  } else {
    for await (const file of importedMedia(body, filename)) {
      records++;
      if (file === null) continue;
      validateFileAt(file, records);
      bytes += file.file_size;
    }
  }
  if (records !== body.source_record_count) throw new HttpError(400, 'manifest_count_mismatch', { expectedRecords: body.source_record_count, receivedRecords: records });
  if (bytes > config.maxSourceBytes) throw new HttpError(413, 'export_source_limit');
  return { recordCount: records, declaredSourceBytes: bytes };
}
export class Repositories {
  constructor(db, config, redis = null) { this.db = db; this.config = config; this.redis = redis; }
  async importManifest(body, filename) {
    const clientId = identity(body);
    validateManifestHeader(body);
    const result = await transaction(this.db, async db => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [clientId]);
      const previous = (await db.query('SELECT * FROM export_jobs WHERE request_id=$1', [body.request_id])).rows[0];
      if (previous) {
        const receipt = (await db.query('SELECT sha256 FROM export_chunks WHERE export_id=$1 AND sequence=0', [previous.id])).rows[0];
        if (Number(previous.client_id) !== clientId || Number(previous.requester_id) !== body.requester_id ||
            previous.dataset_key !== body.dataset_key || receipt?.sha256 !== body.manifest_sha256) {
          throw new HttpError(409, 'request_id_conflict');
        }
        return { created: true, job: previous };
      }
      const active = (await db.query('SELECT * FROM export_jobs WHERE client_id=$1 AND status=ANY($2::text[])', [clientId, ACTIVE])).rows[0];
      if (active) return { created: false, job: active };
      const job = (await db.query(`INSERT INTO export_jobs(id,request_id,client_id,requester_id,requester_name,
        requester_access_level,dataset_key,dataset_label,requested_at,expires_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+($10 * interval '1 hour')) RETURNING *`,
      [randomUUID(), body.request_id, clientId, body.requester_id, body.requester_name,
        body.requester_access_level, body.dataset_key, LABELS[body.dataset_key], body.requested_at, this.config.ttlHours])).rows[0];
      let count = 0, bytes = 0, records = 0, failedRecords = 0;
      if (body.dataset_key === 'users' && body.manifest_format === 'sql_rows_json') {
        for await (const row of sqlRows(filename)) records++;
        if (!records) throw new HttpError(400, 'empty_users_export');
        await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,
          folder_path,file_name,file_size,metadata) VALUES($1,$2,$3,$4,'artifact',$5,$6,0,$7)`,
        [randomUUID(), job.id, clientId, 'users-xlsx', JSON.stringify(['Users']), 'users.xlsx',
          JSON.stringify({ users_xlsx: true, row_count: records, manifest_bytes: body.manifest_bytes })]);
        count = 1;
        bytes = body.manifest_bytes;
      } else if (body.dataset_key === 'test_series' && body.manifest_format === 'sql_rows_json') {
        ({ count, bytes, records, failedRecords } = await this.insertTestRows(db, job, filename));
      } else if (['users', 'test_series'].includes(body.dataset_key)) {
        for await (const fragment of artifactFragments(filename)) {
          records += fragment.reduce((sum, byte) => sum + (byte === 10 ? 1 : 0), 0);
          await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,
            folder_path,file_name,file_size,artifact) VALUES($1,$2,$3,$4,'artifact',$5,$6,$7,$8)`,
          [randomUUID(), job.id, clientId, `artifact-${count}`, JSON.stringify([LABELS[body.dataset_key]]),
            `${body.dataset_key}.ndjson.fragment-${String(count + 1).padStart(9, '0')}`, fragment.length, fragment]);
          count++; bytes += fragment.length;
        }
      } else {
        for await (const file of importedMedia(body, filename)) {
          records++;
          if (file === null) continue;
          const inserted = await this.insertFile(db, job, validateFileAt(file, records));
          count += inserted.count; bytes += inserted.bytes;
        }
      }
      if (records !== body.source_record_count) throw new HttpError(400, 'manifest_count_mismatch', { expectedRecords: body.source_record_count, receivedRecords: records });
      if (bytes > this.config.maxSourceBytes) throw new HttpError(413, 'export_source_limit');
      // Whole-upload digest makes accepted retries deterministic without a schema change.
      await db.query('INSERT INTO export_chunks VALUES($1,0,$2)', [job.id, body.manifest_sha256]);
      const updated = (await db.query(`UPDATE export_jobs SET status='queued',file_count=$2,total_bytes=$3,
        failed_count=$4,chunk_count=1,updated_at=now(),expires_at=now()+($5 * interval '1 hour')
        WHERE id=$1 RETURNING *`,
      [job.id, count, bytes, failedRecords, this.config.ttlHours])).rows[0];
      return { created: true, job: updated };
    });
    return { ...result, job: await this.serialize(result.job),
      message: result.created ? 'Export requested.' : 'An export is already in progress.' };
  }
  async serialize(job) {
    const { rows: parts } = await this.db.query(`SELECT id,part_number,status,size_bytes,expires_at FROM export_parts WHERE export_id=$1 ORDER BY part_number`, [job.id]);
    const ownershipProof = await this.ownershipProof(job);
    const ready = ['completed', 'completed_with_warnings'].includes(job.status) && new Date(job.expires_at) > new Date();
    let progress = job.status.startsWith('completed') ? 100 : job.status === 'packaging' ? 90 :
      Math.floor(80 * (Number(job.downloaded_count) + Number(job.failed_count)) / Math.max(1, Number(job.file_count)));
    let progressText = `${job.downloaded_count}/${job.file_count} files ready; ${job.failed_count} unavailable`;
    let metadataProgress = null;
    let eta = job.status.startsWith('completed') ? 0 : null;
    if (job.status === 'downloading' && this.redis) {
      try {
        const sample = JSON.parse(await this.redis.get(`export-progress:${job.id}`) || 'null');
        if (sample?.phase === 'checking_metadata' && Number.isInteger(sample.total) && sample.total > 0 &&
            Number.isInteger(sample.checked) && sample.checked >= 0) {
          const checked = Math.min(sample.checked, sample.total);
          progress = Math.floor(100 * checked / sample.total);
          progressText = `Checking Dropbox metadata: ${checked}/${sample.total} files checked`;
          metadataProgress = { checked, total: sample.total };
        } else if (sample?.phase === 'downloading' && sample.metadataComplete &&
            Number.isInteger(sample.baseline) && sample.baseline >= 0) {
          // Count only work done since downloads began. Metadata failures and
          // files already ready on a retry must not fill the reset bar.
          const processed = Number(job.downloaded_count) + Number(job.failed_count);
          const remaining = Math.max(1, Number(job.file_count) - sample.baseline);
          progress = Math.floor(80 * Math.max(0, Math.min(remaining, processed - sample.baseline)) / remaining);
        }
        const done = Number(job.downloaded_count) + Number(job.failed_count);
        const delta = done - (sample?.baseline || 0);
        const elapsed = (Date.now() - (sample?.started || Date.now())) / 1000;
        if (sample?.phase === 'downloading' && delta >= 2 && elapsed >= 10) {
          // Count-based rough estimate with a packaging allowance. Not live byte throughput.
          eta = Math.ceil(elapsed / delta * Math.max(0, Number(job.file_count) - done) * 1.25);
        }
      } catch { /* A missing telemetry cache must not hide database status. */ }
    }
    let diagnostic = null;
    if (job.status === 'failed' && job.error_code) {
      const { rows: failures } = await this.db.query(`SELECT error_code,count(*)::integer AS record_count
        FROM export_files WHERE export_id=$1 AND status='failed' AND error_code IS NOT NULL
        GROUP BY error_code ORDER BY count(*) DESC,error_code LIMIT 10`, [job.id]);
      const transfer = /^transfer:(shaman|export_server):([a-z0-9_]{1,64}):([a-z0-9_]{1,64})$/.exec(job.error_code);
      const detail = /^transfer2:(shaman|export_server):([a-z0-9_]{1,64}):([a-z0-9_]{1,64}):([a-z0-9_]{1,64}|none):([a-z0-9_]{1,64}|none):(\d+|none):(\d+|none):(\d+|none)$/.exec(job.error_code);
      const parsed = detail || transfer;
      const errorCode = parsed ? parsed[3] : job.error_code;
      diagnostic = { request_id: job.request_id, source: parsed ? parsed[1] : 'export_server',
        stage: parsed ? parsed[2] : workerFailureStage(errorCode), error_code: errorCode,
        reason: failures.length ? 'source_records_failed' : errorCode,
        file_failures: failures.map(row => ({ error_code: row.error_code, record_count: Number(row.record_count) })) };
      if (detail) {
        diagnostic.source = detail[1];
        if (detail[4] !== 'none') diagnostic.field = detail[4];
        if (detail[5] !== 'none') diagnostic.reason = detail[5];
        for (const [key, index] of [['record_index', 6], ['chunk_sequence', 7], ['test_id', 8]]) {
          if (detail[index] !== 'none') diagnostic[key] = Number(detail[index]);
        }
      }
    }
    return { id: job.id, dataset_key: job.dataset_key, dataset_label: job.dataset_label, status: job.status,
      created_at: job.created_at, completed_at: job.completed_at, expires_at: job.expires_at,
      progress_percent: progress, progress_text: progressText,
      ...(metadataProgress && { metadata_progress: metadataProgress }),
      estimated_remaining_seconds: eta, estimate_basis: eta === null ? null : 'approximate_file_rate',
      file_count: Number(job.file_count), downloaded_count: Number(job.downloaded_count), failed_count: Number(job.failed_count),
      downloaded_bytes: Number(job.downloaded_bytes), total_bytes: Number(job.total_bytes),
      failure_reason: job.error_code ? 'Export processing failed. Contact support with the export ID.' : null,
      diagnostic, ...(ownershipProof && { ownership_proof: ownershipProof }),
      parts: parts.map(part => ({ id: part.id, part_number: part.part_number, size_bytes: Number(part.size_bytes),
        can_download: ready && part.status === 'ready' && new Date(part.expires_at) > new Date() })) };
  }
  async ownershipProof(job) {
    if (job.dataset_key !== 'test_series') return null;
    const { rows } = await this.db.query(`SELECT
      count(DISTINCT metadata->>'test_id') FILTER (WHERE metadata->>'ownership_verified'='true'
        AND metadata->>'source_owner_client_id'=$2) AS verified_tests,
      count(*) FILTER (WHERE metadata->>'ownership_verified' IS DISTINCT FROM 'true'
        OR metadata->>'source_owner_client_id' IS DISTINCT FROM $2) AS unverified_files
      FROM export_files WHERE export_id=$1`, [job.id, String(Number(job.client_id))]);
    const verifiedTests = Number(rows[0]?.verified_tests || 0);
    const unverifiedFiles = Number(rows[0]?.unverified_files || 0);
    return { status: verifiedTests > 0 && unverifiedFiles === 0 ? 'verified' : 'pending',
      ownership_field: 'eg_test_meta.origin_wl_id', authenticated_client_id: Number(job.client_id),
      verified_test_count: verifiedTests, unverified_file_count: unverifiedFiles,
      source_query_scope: 'origin_wl_id_equals_authenticated_client',
      purchase_tables_used: false, subscription_tables_used: false };
  }
  async status(clientId) {
    const { rows } = await this.db.query('SELECT * FROM export_jobs WHERE client_id=$1 ORDER BY created_at DESC LIMIT 21', [clientId]);
    const active = rows.filter(j => ACTIVE.includes(j.status));
    return { active_jobs: await Promise.all(active.map(j => this.serialize(j))),
      previous_exports: await Promise.all(rows.filter(j => !ACTIVE.includes(j.status)).slice(0, 20).map(j => this.serialize(j))),
      can_create_export: active.length === 0, disabled_reason: active.length ? 'An export is already in progress.' : null };
  }
  async create(body, requestId) {
    const clientId = identity(body);
    if (body.request_id !== requestId || !UUID.test(body.request_id) || !Object.hasOwn(LABELS, body.dataset_key) ||
        typeof body.requester_name !== 'string' || body.requester_name.length > 255 ||
        !Number.isFinite(Date.parse(body.requested_at)) || !Array.isArray(body.files) || body.files.length > 100 ||
        (['users', 'test_series'].includes(body.dataset_key) && body.files.length)) throw new HttpError(400, 'invalid_manifest');
    body.files.filter(file => !skipNullDropboxPath(file)).forEach(validateFile);
    const result = await transaction(this.db, async db => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [clientId]);
      const previous = (await db.query('SELECT * FROM export_jobs WHERE request_id=$1', [requestId])).rows[0];
      if (previous) {
        if (Number(previous.client_id) !== clientId || previous.dataset_key !== body.dataset_key ||
            Number(previous.requester_id) !== body.requester_id) throw new HttpError(409, 'request_id_conflict');
        return { created: true, job: previous }; // Allows uncertain create retry to finish the transfer.
      }
      const active = (await db.query('SELECT * FROM export_jobs WHERE client_id=$1 AND status=ANY($2::text[])', [clientId, ACTIVE])).rows[0];
      if (active) return { created: false, job: active };
      const job = (await db.query(`INSERT INTO export_jobs(id,request_id,client_id,requester_id,requester_name,
        requester_access_level,dataset_key,dataset_label,requested_at,expires_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+interval '30 minutes') RETURNING *`,
      [randomUUID(), requestId, clientId, body.requester_id, body.requester_name, body.requester_access_level,
        body.dataset_key, LABELS[body.dataset_key], body.requested_at])).rows[0];
      let count = 0, bytes = 0;
      for (const file of body.files) {
        if (skipNullDropboxPath(file)) continue;
        const inserted = await this.insertFile(db, job, file);
        count += inserted.count; bytes += inserted.bytes;
      }
      if (count > this.config.maxFiles || bytes > this.config.maxSourceBytes) throw new HttpError(413, 'export_limit');
      const updated = (await db.query('UPDATE export_jobs SET file_count=$2,total_bytes=$3 WHERE id=$1 RETURNING *', [job.id, count, bytes])).rows[0];
      return { created: true, job: updated };
    });
    return { ...result, job: await this.serialize(result.job), message: result.created ? 'Preparing export.' : 'An export is already in progress.' };
  }
  async insertFile(db, job, file) {
    const result = await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,course_id,course_name,
      folder_path,file_name,dropbox_file_path,dropbox_file_id,file_size,metadata)
      VALUES($1,$2,$3,$4,'dropbox',$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(export_id,source_file_id) DO NOTHING RETURNING file_size`,
    [randomUUID(), job.id, job.client_id, file.source_file_id, file.course_id ?? null, String(file.course_name || '').slice(0, 255),
      JSON.stringify(file.folder_path.map(safeName)), safeName(file.file_name), file.dropbox_file_path,
      file.dropbox_file_id || null, file.file_size, JSON.stringify(file.metadata || {})]);
    return { count: result.rows.length, bytes: result.rows.length ? Number(result.rows[0].file_size) : 0 };
  }
  async ownedJob(db, id, body, requestId) {
    if (!UUID.test(id)) throw new HttpError(400, 'invalid_id');
    const clientId = identity(body);
    const job = (await db.query('SELECT * FROM export_jobs WHERE id=$1 AND client_id=$2 FOR UPDATE', [id, clientId])).rows[0];
    if (!job) throw new HttpError(404, 'not_found');
    if (job.request_id !== requestId || Number(job.requester_id) !== body.requester_id) throw new HttpError(403, 'transfer_owner_mismatch');
    return job;
  }
  async insertTestRows(db, job, filename, chunkSequence = null) {
    let count = 0, bytes = 0, records = 0, skippedRecords = 0, failedRecords = 0;
    for await (const row of sqlRows(filename)) {
      records++;
      let test;
      try {
        const sourceOwner = Number(row?.client_id), jobOwner = Number(job.client_id);
        if (!Number.isSafeInteger(sourceOwner) || sourceOwner !== jobOwner) {
          throw new HttpError(403, 'test_record_owner_mismatch', { field: 'client_id', reason: 'owner_mismatch' });
        }
        test = normalizeTest(row);
      }
      catch (error) {
        if (error instanceof HttpError) error.diagnostics = { ...error.diagnostics, recordIndex: records };
        // A malformed test is isolated source data. Register it as unavailable so the
        // remaining tests can complete. Ownership, limits, storage, database and
        // transport failures remain terminal and are deliberately re-thrown.
        if (!(error instanceof HttpError) || error.code !== 'invalid_test_record') throw error;
        const token = (value, fallback) => typeof value === 'string' && /^[a-z0-9_]{1,64}$/.test(value)
          ? value : fallback;
        const field = token(error.diagnostics?.field, 'unknown_field');
        const reason = token(error.diagnostics?.reason, 'unknown_reason');
        const testId = Number.isSafeInteger(row?.test_id) ? row.test_id : null;
        const sequence = Number.isSafeInteger(chunkSequence) ? chunkSequence : 0;
        const sourceFileId = `invalid-test-${testId ?? 'unknown'}-chunk-${sequence}-record-${records}`;
        const inserted = await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,
          source_kind,folder_path,file_name,file_size,metadata,status,error_code)
          VALUES($1,$2,$3,$4,'artifact',$5,$6,0,$7,'failed',$8)
          ON CONFLICT(export_id,source_file_id) DO NOTHING RETURNING id`,
        [randomUUID(), job.id, job.client_id, sourceFileId,
          JSON.stringify(['Test Series', 'Unavailable tests']),
          `Unavailable test ${testId ?? records}.html`,
          JSON.stringify({ test_id: testId, source_owner_client_id: Number(row?.client_id),
            ownership_verified: true, validation_failure: { code: error.code, field, reason,
              chunk_sequence: sequence, record_index: records } }),
          `invalid_test_record:${field}:${reason}`]);
        count += inserted.rows.length;
        failedRecords += inserted.rows.length;
        skippedRecords++;
        if ((Number(job.file_count) || 0) + count > this.config.maxFiles) {
          throw new HttpError(413, 'export_limit');
        }
        continue;
      }
      const folder = JSON.stringify(testFolders(row).map(safeName));
      const artifact = Buffer.from(JSON.stringify(row), 'utf8');
      for (const language of test.languages) {
        const warnings = test.warnings.filter(warning => !warning.language_id || warning.language_id === language);
        const inserted = await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,
          folder_path,file_name,file_size,artifact,metadata) VALUES($1,$2,$3,$4,'artifact',$5,$6,$7,$8,$9)
          ON CONFLICT(export_id,source_file_id) DO NOTHING RETURNING id`,
        [randomUUID(), job.id, job.client_id, `test-${row.test_id}-language-${language}`,
          folder, languageName(language) + '.html', artifact.length, artifact,
          JSON.stringify({ test_id: row.test_id, language_id: language,
            question_count: test.questionCount, test_warnings: warnings,
            html_test: true,
            ownership_verified: true, source_owner_client_id: Number(row.client_id) })]);
        count += inserted.rows.length;
        bytes += artifact.length * inserted.rows.length;
        if ((Number(job.total_bytes) || 0) + bytes > this.config.maxSourceBytes) {
          throw new HttpError(413, 'export_source_limit');
        }
        if ((Number(job.file_count) || 0) + count > this.config.maxFiles) throw new HttpError(413, 'export_limit');
      }
    }
    return { count, bytes, records, skippedRecords, failedRecords };
  }
  async importTestSeriesChunk(body, filename) {
    validateManifestHeader(body);
    const id = body.export_id;
    if (body.dataset_key !== 'test_series' || body.manifest_format !== 'sql_rows_json' ||
        !UUID.test(id || '') || !Number.isSafeInteger(body.sequence) || body.sequence < 0 || body.sequence >= this.config.maxFiles ||
        !Number.isSafeInteger(body.source_record_count) || body.source_record_count <= 0) {
      throw new HttpError(400, 'invalid_test_series_chunk');
    }
    return transaction(this.db, async db => {
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['export-job:' + id]);
      const job = await this.ownedJob(db, id, body, body.request_id);
      if (job.dataset_key !== 'test_series') throw new HttpError(409, 'transfer_dataset_mismatch');
      const receipt = (await db.query('SELECT sha256 FROM export_chunks WHERE export_id=$1 AND sequence=$2',
        [id, body.sequence])).rows[0];
      if (receipt) {
        if (receipt.sha256 !== body.manifest_sha256) throw new HttpError(409, 'chunk_conflict');
        return { accepted: true };
      }
      if (job.status !== 'manifest_building' || new Date(job.expires_at) <= new Date() ||
          body.sequence !== job.chunk_count) throw new HttpError(409, 'transfer_not_open');
      const { count, bytes, records, skippedRecords, failedRecords } =
        await this.insertTestRows(db, job, filename, body.sequence);
      if (records !== body.source_record_count) {
        throw new HttpError(400, 'manifest_count_mismatch', { expectedRecords: body.source_record_count, receivedRecords: records });
      }
      await db.query('INSERT INTO export_chunks VALUES($1,$2,$3)', [id, body.sequence, body.manifest_sha256]);
      await db.query(`UPDATE export_jobs SET chunk_count=chunk_count+1, file_count=file_count+$2,
        total_bytes=total_bytes+$3,failed_count=failed_count+$4,updated_at=now(),
        expires_at=now()+interval '30 minutes' WHERE id=$1`,
      [id, count, bytes, failedRecords]);
      // Preserve the established chunk response shape. Exact failures are retained
      // in export_files; skipped_records is the pre-existing aggregate field.
      return { accepted: true, ...(skippedRecords ? { skipped_records: skippedRecords } : {}) };
    });
  }
  async chunk(id, body, requestId, raw) {
    if (!Number.isInteger(body.sequence) || body.sequence < 0 || body.sequence >= this.config.maxFiles) throw new HttpError(400, 'invalid_sequence');
    const hash = createHash('sha256').update(raw).digest('hex');
    return transaction(this.db, async db => {
      const job = await this.ownedJob(db, id, body, requestId);
      const existing = (await db.query('SELECT sha256 FROM export_chunks WHERE export_id=$1 AND sequence=$2', [id, body.sequence])).rows[0];
      if (existing) {
        if (existing.sha256 !== hash) throw new HttpError(409, 'chunk_conflict');
        return { accepted: true };
      }
      if (job.status !== 'manifest_building' || new Date(job.expires_at) <= new Date() || body.sequence !== job.chunk_count) throw new HttpError(409, 'transfer_not_open');
      let count = 0, size = 0;
      if (['users', 'test_series'].includes(job.dataset_key)) {
        if (typeof body.artifact_b64 !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.artifact_b64) || body.files !== undefined) throw new HttpError(400, 'invalid_artifact');
        const bytes = Buffer.from(body.artifact_b64, 'base64');
        if (!bytes.length || bytes.length > this.config.artifactLimit) throw new HttpError(413, 'artifact_too_large');
        await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,
          folder_path,file_name,file_size,artifact) VALUES($1,$2,$3,$4,'artifact',$5,$6,$7,$8)`,
        [randomUUID(), id, job.client_id, `artifact-${body.sequence}`, JSON.stringify([LABELS[job.dataset_key]]),
          `${job.dataset_key}.ndjson.fragment-${String(body.sequence + 1).padStart(9, '0')}`, bytes.length, bytes]);
        count = 1; size = bytes.length;
      } else {
        if (!Array.isArray(body.files) || !body.files.length || body.files.length > 100 || body.artifact_b64 !== undefined) throw new HttpError(400, 'invalid_chunk');
        for (const file of body.files) {
          if (skipNullDropboxPath(file)) continue;
          const inserted = await this.insertFile(db, job, validateFile(file));
          count += inserted.count; size += inserted.bytes;
        }
      }
      await db.query('INSERT INTO export_chunks VALUES($1,$2,$3)', [id, body.sequence, hash]);
      const counts = (await db.query(`UPDATE export_jobs SET chunk_count=chunk_count+1,
        file_count=file_count+$2,total_bytes=total_bytes+$3,updated_at=now(),
        expires_at=now()+interval '30 minutes' WHERE id=$1 RETURNING *`, [id, count, size])).rows[0];
      if (Number(counts.file_count) > this.config.maxFiles || Number(counts.total_bytes) > this.config.maxSourceBytes) throw new HttpError(413, 'export_limit');
      return { accepted: true };
    });
  }
  async recount(db, id) {
    return (await db.query(`UPDATE export_jobs SET
      file_count=S.files,total_bytes=S.bytes,downloaded_count=S.ready,failed_count=S.failed,downloaded_bytes=S.downloaded,
      updated_at=now() FROM (SELECT count(*) AS files,coalesce(sum(file_size),0) AS bytes,
      count(*) FILTER(WHERE status='ready') AS ready,count(*) FILTER(WHERE status='failed') AS failed,
      coalesce(sum(file_size) FILTER(WHERE status='ready'),0) AS downloaded FROM export_files WHERE export_id=$1) S
      WHERE id=$1 RETURNING export_jobs.*`, [id])).rows[0];
  }
  async finalize(id, body, requestId) {
    return transaction(this.db, async db => {
      const job = await this.ownedJob(db, id, body, requestId);
      if (job.chunk_count !== body.chunk_count) throw new HttpError(409, 'incomplete_transfer');
      if (job.status === 'manifest_building' && new Date(job.expires_at) > new Date()) {
        await db.query(`UPDATE export_jobs SET status='queued',expires_at=now()+($2 * interval '1 hour'),updated_at=now() WHERE id=$1`, [id, this.config.ttlHours]);
      } else if (!['queued', 'downloading', 'packaging', 'completed', 'completed_with_warnings'].includes(job.status)) throw new HttpError(409, 'transfer_not_open');
      return { created: true, job: (await db.query('SELECT * FROM export_jobs WHERE id=$1', [id])).rows[0] };
    });
  }
  async abort(id, body, requestId) {
    return transaction(this.db, async db => {
      const job = await this.ownedJob(db, id, body, requestId);
      const failure = body.transfer_failure;
      let errorCode = 'transfer_failed';
      if (job.dataset_key === 'test_series' && ['shaman', 'export_server'].includes(failure?.source) &&
          typeof failure.stage === 'string' && /^[a-z0-9_]{1,64}$/.test(failure.stage) &&
          typeof failure.code === 'string' && /^[a-z0-9_]{1,64}$/.test(failure.code)) {
        const safe = value => typeof value === 'string' && /^[a-z0-9_]{1,64}$/.test(value) ? value : 'none';
        const number = value => Number.isSafeInteger(value) && value >= 0 && value <= 1000000000 ? value : 'none';
        errorCode = `transfer2:${failure.source}:${failure.stage}:${failure.code}:` +
          `${safe(failure.field)}:${safe(failure.reason)}:${number(failure.record_index)}:` +
          `${number(failure.chunk_sequence)}:${number(failure.test_id)}`;
      }
      await db.query("UPDATE export_jobs SET status='failed',error_code=$2,updated_at=now() WHERE id=$1 AND status='manifest_building'", [id, errorCode]);
      return { accepted: true };
    });
  }
  async authorizedPart(clientId, exportId, partId) {
    if (!UUID.test(exportId) || !UUID.test(partId)) throw new HttpError(400, 'invalid_id');
    const part = (await this.db.query(`SELECT P.* FROM export_parts P JOIN export_jobs J ON J.id=P.export_id AND J.client_id=P.client_id
      WHERE P.id=$1 AND P.export_id=$2 AND P.client_id=$3 AND P.status='ready'
      AND J.status IN ('completed','completed_with_warnings') AND P.expires_at>now() AND J.expires_at>now()`, [partId, exportId, clientId])).rows[0];
    if (!part) throw new HttpError(404, 'part_unavailable');
    return part;
  }
  async *files(id, status = null) {
    let cursor = '00000000-0000-0000-0000-000000000000';
    while (true) {
      const { rows } = await this.db.query(`SELECT * FROM export_files WHERE export_id=$1 AND id>$2
        AND ($3::text IS NULL OR status=$3) ORDER BY id LIMIT 50`, [id, cursor, status]);
      if (!rows.length) break;
      for (const file of rows) yield file;
      cursor = rows.at(-1).id;
    }
  }
  async markFile(file, status, errorCode = null, relative = null) {
    await transaction(this.db, async db => {
      const previous = (await db.query('SELECT status,file_size FROM export_files WHERE id=$1 FOR UPDATE', [file.id])).rows[0];
      await db.query('UPDATE export_files SET status=$2,error_code=$3,local_path=$4,attempts=attempts+1,updated_at=now() WHERE id=$1', [file.id, status, errorCode, relative]);
      await db.query(`UPDATE export_jobs SET downloaded_count=downloaded_count+$2,failed_count=failed_count+$3,
        downloaded_bytes=downloaded_bytes+$4,updated_at=now() WHERE id=$1`,
      [file.export_id, Number(status === 'ready') - Number(previous.status === 'ready'),
        Number(status === 'failed') - Number(previous.status === 'failed'),
        (Number(status === 'ready') - Number(previous.status === 'ready')) * Number(previous.file_size)]);
    });
  }
}
