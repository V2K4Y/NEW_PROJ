import { Worker, UnrecoverableError } from 'bullmq';
import fs from 'node:fs/promises';
import { loadConfig } from './config.js';
import { createLog, safeErrorCode, safeErrorDetails } from './log.js';
import { createDb } from './db.js';
import { createRedis, createQueue, recoverQueue, QUEUE } from './queue.js';
import { Repositories } from './repositories.js';
import { DropboxSource } from './dropbox.js';
import { makeDirectories, jobRelative, resolveWithin, assertNoSymlinks } from './paths.js';
import { verifyMount, preflight } from './storage.js';
import { packageFiles, ENTRY_OVERHEAD, PART_OVERHEAD } from './packaging.js';
import { RELEASE, releaseContract } from './release.js';
import { writeProcessingManifest, manifestRelative } from './manifests.js';
import { renderUsersXlsx } from './users-xlsx.js';
import { TestPdfRenderer } from './test-pdf.js';
import { TestHtmlRenderer } from './test-html.js';
const PERMANENT = new Set(['all_sources_unavailable', 'dropbox_auth_failed', 'dropbox_conflict',
  'dropbox_metadata_invalid', 'dropbox_path_invalid', 'dropbox_link_invalid', 'export_expired',
  'pdf_equation_invalid', 'pdf_asset_missing', 'pdf_asset_invalid', 'pdf_asset_denied', 'pdf_browser_unavailable',
  'pdf_language_invalid', 'invalid_test_record', 'export_limit', 'unsafe_root', 'unsafe_directory', 'symlink_rejected']);
export function terminalFailure(error) { return PERMANENT.has(safeErrorCode(error)); }
export async function bounded(items, concurrency, fn) {
  const running = new Set();
  let failure;
  try {
    for await (const item of items) {
      if (failure) break;
      const task = Promise.resolve().then(() => fn(item)).catch(error => { failure ||= error; })
        .finally(() => running.delete(task));
      running.add(task);
      if (running.size >= concurrency) await Promise.race(running);
    }
  } catch (error) {
    failure ||= error;
  }
  await Promise.all(running);
  if (failure) throw failure;
}
export async function processExport(config, repo, source, id, log = null) {
  const lock = await repo.db.connect();
  let locked = false, pdfRenderer = null, htmlRenderer = null, testWarnings = false;
  try {
    locked = (await lock.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked', ['export-job:' + id])).rows[0].locked;
    if (!locked) throw new Error('export_busy');
    let job = (await repo.db.query('SELECT * FROM export_jobs WHERE id=$1', [id])).rows[0];
    if (!job || ['completed', 'completed_with_warnings', 'expired', 'failed', 'manifest_building'].includes(job.status)) return;
    if (new Date(job.expires_at) <= new Date()) throw new Error('export_expired');
    await verifyMount(config);
    const directory = jobRelative(Number(job.client_id), id);
    await makeDirectories(config.root, directory + '/files');
    await makeDirectories(config.root, directory + '/parts');
    await repo.db.query("UPDATE export_jobs SET status='downloading',attempts=attempts+1,updated_at=now() WHERE id=$1", [id]);
    const publishProgress = async sample => {
      if (repo.redis) await repo.redis.set(`export-progress:${id}`, JSON.stringify(sample),
        'EX', config.ttlHours * 3600).catch(() => {});
    };
    const metadataTotal = ['video_courses', 'live_classes', 'e_library'].includes(job.dataset_key)
      ? Math.max(0, Number(job.file_count) - Number(job.failed_count)) : 0;
    let metadataChecked = 0, lastMetadataUpdate = Date.now();
    if (metadataTotal) {
      await publishProgress({ phase: 'checking_metadata', checked: 0, total: metadataTotal });
    } else {
      await publishProgress({ phase: 'downloading', started: Date.now(),
        baseline: Number(job.downloaded_count) + Number(job.failed_count) });
    }
    log?.info({ event: 'source_processing_started', exportId: id }, 'Export source processing started');
    // Resolve every Dropbox size before reserving enough disk for sources AND ZIPs.
    await bounded(repo.files(id), config.concurrency, async file => {
      if (file.source_kind === 'artifact' || file.status === 'failed') return;
      log?.info({ event: 'source_metadata_started', exportId: id, exportFileId: file.id,
        lookup: 'dropbox_file_path' }, 'Resolving source metadata by path');
      try {
        const metadata = await source.metadata(file);
        if (file.status === 'ready' && (file.metadata.dropbox_rev !== metadata.rev ||
            (file.metadata.dropbox_resolved_id && file.metadata.dropbox_resolved_id !== metadata.id))) {
          // Ready local bytes belong to the older pinned revision. Fail instead of mixing snapshots.
          log?.warn({ event: 'source_metadata_changed', exportId: id, exportFileId: file.id,
            code: 'dropbox_file_changed' }, 'Ready source no longer matches its pinned snapshot');
          await repo.markFile(file, 'failed', 'dropbox_file_changed'); return;
        }
        await repo.db.query(`UPDATE export_files SET file_size=$2,metadata=metadata || $3::jsonb WHERE id=$1`,
          [file.id, metadata.size, JSON.stringify({ dropbox_rev: metadata.rev, dropbox_resolved_id: metadata.id })]);
        log?.info({ event: 'source_metadata_resolved', exportId: id, exportFileId: file.id,
          sizeBytes: metadata.size }, 'Source metadata resolved');
      } catch (error) {
        log?.warn({ event: 'source_metadata_failed', exportId: id, exportFileId: file.id,
          code: safeErrorCode(error), ...safeErrorDetails(error) }, 'Source metadata failed');
        if (error.code !== 'dropbox_file_missing') throw error;
        await repo.markFile(file, 'failed', error.code);
      } finally {
        if (metadataTotal) {
          metadataChecked += 1;
          const now = Date.now();
          if (metadataChecked >= metadataTotal || now - lastMetadataUpdate >= 1000) {
            lastMetadataUpdate = now;
            await publishProgress({ phase: 'checking_metadata', checked: metadataChecked, total: metadataTotal });
          }
        }
      }
    });
    job = await repo.recount(repo.db, id);
    const processing = await writeProcessingManifest(config, repo, job);
    log?.info({ event: 'processing_manifest_saved', exportId: id, manifestFile: processing.relative,
      recordCount: processing.records }, 'Saved the paths and sizes used for source processing');
    if (Number(job.total_bytes) > config.maxSourceBytes) throw new Error('export_limit');
    const needed = 2 * Number(job.total_bytes) + Number(job.file_count) * ENTRY_OVERHEAD +
      (1 + Math.ceil(Number(job.total_bytes) / (config.maxPartBytes - PART_OVERHEAD))) * PART_OVERHEAD;
    await preflight(config, needed);
    log?.info({ event: 'download_storage_reserved', exportId: id, requiredBytes: needed }, 'Storage reserve check passed');
    if (metadataTotal) await publishProgress({ phase: 'downloading', metadataComplete: true,
      started: Date.now(), baseline: Number(job.downloaded_count) + Number(job.failed_count) });
    await bounded(repo.files(id), job.dataset_key === 'test_series' ? 1 : config.concurrency, async file => {
      if (file.status === 'failed') return;
      if (file.metadata?.test_warnings?.length || file.metadata?.pdf_warnings?.length) testWarnings = true;
      if (new Date(job.expires_at) <= new Date()) throw new Error('export_expired');
      await verifyMount(config);
      const relative = directory + '/files/' + file.id;
      const destination = resolveWithin(config.root, relative);
      if (file.status === 'ready') {
        try {
          await assertNoSymlinks(config.root, relative);
          if ((await fs.stat(destination)).size === Number(file.file_size)) return;
        } catch (error) { if (error.message === 'symlink_rejected') throw error; }
        await repo.markFile(file, 'pending');
      }
      try {
        log?.info({ event: 'source_download_started', exportId: id, exportFileId: file.id,
          sizeBytes: Number(file.file_size), sourceKind: file.source_kind }, 'Writing source file');
        if (file.metadata?.users_xlsx) {
          const receipt = (await repo.db.query(
            'SELECT sha256 FROM export_chunks WHERE export_id=$1 AND sequence=0', [id])).rows[0];
          if (!receipt) throw new Error('users_manifest_receipt_missing');
          const manifest = manifestRelative(job.request_id, receipt.sha256);
          await assertNoSymlinks(config.root, manifest);
          const temporary = destination + '.part';
          await preflight(config, Number(file.metadata.manifest_bytes || 0) * 4);
          await fs.rm(temporary, { force: true });
          let rendered;
          try {
            rendered = await renderUsersXlsx(resolveWithin(config.root, manifest), temporary,
              Number(file.metadata.row_count), log, id);
            if (rendered.bytes > config.maxSourceBytes) throw new Error('export_limit');
            await preflight(config, rendered.bytes);
            const handle = await fs.open(temporary, 'r+');
            try { await handle.chmod(0o640); await handle.sync(); } finally { await handle.close(); }
            await fs.rename(temporary, destination);
          } catch (error) {
            await fs.rm(temporary, { force: true });
            throw error;
          }
          await repo.db.query('UPDATE export_files SET file_size=$2,metadata=metadata || $3::jsonb WHERE id=$1',
            [file.id, rendered.bytes, JSON.stringify({ rows_written: rendered.rowsWritten,
              sheet_count: rendered.sheetCount })]);
          file.file_size = rendered.bytes;
        } else if (file.metadata?.html_test) {
          htmlRenderer ||= new TestHtmlRenderer(config, log);
          await preflight(config, Number(file.artifact?.length || 0) * 4);
          await fs.rm(destination + '.part', { force: true });
          const rendered = await htmlRenderer.render(JSON.parse(file.artifact.toString('utf8')),
            String(file.metadata.language_id));
          if (rendered.bytes > config.maxSourceBytes) throw new Error('export_limit');
          await preflight(config, rendered.bytes);
          const handle = await fs.open(destination + '.part', 'wx', 0o640);
          try { await handle.writeFile(rendered.buffer); await handle.sync(); } finally { await handle.close(); }
          await fs.rename(destination + '.part', destination);
          await repo.db.query('UPDATE export_files SET file_size=$2,metadata=metadata || $3::jsonb WHERE id=$1',
            [file.id, rendered.bytes, JSON.stringify({ test_warnings: rendered.warnings })]);
          file.file_size = rendered.bytes;
          testWarnings ||= rendered.warnings.length > 0;
        } else if (file.metadata?.pdf_test) {
          pdfRenderer ||= new TestPdfRenderer(config, log);
          await preflight(config, Number(file.artifact?.length || 0) * 4);
          await fs.rm(destination + '.part', { force: true });
          log?.info({ event: 'test_pdf_started', exportId: id, exportFileId: file.id,
            testId: file.metadata.test_id, language: file.metadata.language_id }, 'Rendering test PDF');
          const rendered = await pdfRenderer.render(JSON.parse(file.artifact.toString('utf8')), file.metadata.language_id, destination + '.part');
          await preflight(config, rendered.bytes);
          if (rendered.bytes > config.maxSourceBytes) throw new Error('export_limit');
          const handle = await fs.open(destination + '.part', 'r+');
          try { await handle.chmod(0o640); await handle.sync(); } finally { await handle.close(); }
          await fs.rename(destination + '.part', destination);
          await repo.db.query('UPDATE export_files SET file_size=$2,metadata=metadata || $3::jsonb WHERE id=$1',
            [file.id, rendered.bytes, JSON.stringify({ pdf_warnings: rendered.warnings })]);
          file.file_size = rendered.bytes;
          testWarnings ||= rendered.warnings.length > 0;
          log?.info({ event: 'test_pdf_completed', exportId: id, exportFileId: file.id,
            testId: file.metadata.test_id, language: file.metadata.language_id, questionCount: rendered.questionCount,
            sizeBytes: rendered.bytes, warningCount: rendered.warnings.length }, 'Test PDF rendered');
        } else if (file.source_kind === 'dropbox') await source.download(file, relative);
        else {
          await preflight(config, Number(file.file_size));
          await fs.rm(destination + '.part', { force: true });
          const handle = await fs.open(destination + '.part', 'wx', 0o640);
          try { await handle.writeFile(file.artifact); await handle.sync(); } finally { await handle.close(); }
          if ((await fs.stat(destination + '.part')).size !== Number(file.file_size)) throw new Error('artifact_size_mismatch');
          await fs.rename(destination + '.part', destination);
        }
        await repo.markFile(file, 'ready', null, relative);
        log?.info({ event: 'source_download_completed', exportId: id, exportFileId: file.id,
          sizeBytes: Number(file.file_size) }, 'Source bytes verified and ready');
      } catch (error) {
        log?.warn({ event: 'source_download_failed', exportId: id, exportFileId: file.id,
          code: safeErrorCode(error), testId: file.metadata?.test_id, language: file.metadata?.language_id,
          ...safeErrorDetails(error) }, 'Source download failed');
        if (!['dropbox_file_missing', 'dropbox_file_changed'].includes(error.code)) throw error;
        await repo.markFile(file, 'failed', error.code);
      }
    });
    job = await repo.recount(repo.db, id);
    log?.info({ event: 'source_processing_completed', exportId: id, fileCount: Number(job.file_count),
      downloadedCount: Number(job.downloaded_count), failedCount: Number(job.failed_count),
      downloadedBytes: Number(job.downloaded_bytes) }, 'Source processing complete');
    if (Number(job.total_bytes) > config.maxSourceBytes) throw new Error('export_limit');
    if (Number(job.file_count) > 0 && Number(job.downloaded_count) === 0) throw new Error('all_sources_unavailable');
    await repo.db.query("UPDATE export_jobs SET status='packaging',updated_at=now() WHERE id=$1", [id]);
    if (repo.redis) await repo.redis.set(`export-progress:${id}`, JSON.stringify({ phase: 'packaging', started: Date.now() }),
      'EX', config.ttlHours * 3600).catch(() => {});
    log?.info({ event: 'packaging_started', exportId: id, fileCount: Number(job.file_count) }, 'Export packaging started');
    await packageFiles(config, repo, job, { log });
    // The ZIP contents are synced by packageFiles. Persist their renames and
    // parent directory entries before publishing the job and discarding sources.
    await verifyMount(config);
    for (const relative of [directory + '/parts', directory, String(job.client_id), null]) {
      const target = relative === null ? config.root : await assertNoSymlinks(config.root, relative);
      const handle = await fs.open(target, 'r');
      try { await handle.sync(); } finally { await handle.close(); }
    }
    const expiry = new Date(Date.now() + config.ttlHours * 3600000);
    await repo.db.query(`UPDATE export_parts SET expires_at=$2 WHERE export_id=$1`, [id, expiry]);
    const status = Number(job.failed_count) || testWarnings ? 'completed_with_warnings' : 'completed';
    await repo.db.query(`UPDATE export_jobs SET status=$2,completed_at=now(),updated_at=now(),expires_at=$3,error_code=NULL WHERE id=$1`,
      [id, status, expiry]);
    log?.info({ event: 'export_completed', exportId: id,
      status }, 'Export completed');
    // Downloads serve parts/ only. Leave sources in place on packaging failure
    // so a worker retry can reuse them. Expiry cleanup covers a failed removal.
    try {
      await verifyMount(config);
      const staging = await assertNoSymlinks(config.root, directory + '/files');
      await fs.rm(staging, { recursive: true, force: true });
      await repo.db.query('UPDATE export_files SET local_path=NULL WHERE export_id=$1', [id]);
      log?.info({ event: 'source_staging_removed', exportId: id }, 'Removed local export source files');
    } catch (error) {
      log?.warn({ event: 'source_staging_cleanup_failed', exportId: id,
        code: safeErrorCode(error), ...safeErrorDetails(error) }, 'Could not remove local export source files');
    }
  } finally {
    await pdfRenderer?.close();
    htmlRenderer?.close();
    if (locked) await lock.query('SELECT pg_advisory_unlock(hashtextextended($1,0))', ['export-job:' + id]);
    lock.release();
  }
}
async function start() {
  process.umask(0o027);
  const config = loadConfig(), log = createLog(config), db = createDb(config), redis = createRedis(config, true), queue = createQueue(redis);
  const repo = new Repositories(db, config, redis), source = new DropboxSource(config, log);
  log.info({ event: 'service_started', component: 'worker', ...releaseContract() }, 'Export worker starting');
  redis.on('error', () => log.error({ code: 'redis_unavailable' }, 'Redis unavailable'));
  await verifyMount(config);
  // Keep a global session lock so an accidental second systemd instance cannot double disk reservations.
  const singleton = await db.connect();
  if (!(await singleton.query("SELECT pg_try_advisory_lock(hashtextextended('export-worker-singleton',0)) AS locked")).rows[0].locked) throw new Error('worker_already_running');
  const worker = new Worker(QUEUE, async job => {
    log.info({ event: 'worker_attempt_started', exportId: job.data.id,
      attempt: job.attemptsMade + 1 }, 'Export worker attempt started');
    try { return await processExport(config, repo, source, job.data.id, log); }
    catch (error) {
      const code = safeErrorCode(error);
      const terminal = terminalFailure(error) || job.attemptsMade + 1 >= (job.opts.attempts || 1);
      log.error({ event: 'worker_attempt_failed', exportId: job.data.id,
        attempt: job.attemptsMade + 1, code, terminal, ...safeErrorDetails(error) }, 'Export worker attempt failed');
      if (terminal) {
        await db.query("UPDATE export_jobs SET status='failed',error_code=$2,updated_at=now() WHERE id=$1 AND status IN ('queued','downloading','packaging')", [job.data.id, code]);
        log.error({ event: 'export_failed', exportId: job.data.id, code,
          reason: terminalFailure(error) ? 'permanent_failure' : 'retry_limit_reached' }, 'Export stopped with its original failure code');
      }
      if (terminalFailure(error)) throw new UnrecoverableError(code);
      throw error;
    }
  }, {
    connection: redis, concurrency: config.workers, lockDuration: 60000, maxStalledCount: 2 });
  worker.on('error', () => log.error({ code: 'worker_error' }, 'Worker failure'));
  worker.on('failed', async (job, error) => {
    if (job && (job.attemptsMade >= (job.opts.attempts || 1) || job.failedReason?.includes('stalled'))) {
      await db.query("UPDATE export_jobs SET status='failed',error_code=$2,updated_at=now() WHERE id=$1 AND status IN ('queued','downloading','packaging')", [job.data.id, safeErrorCode(error)]).catch(() => {});
      log.error({ event: 'worker_retries_exhausted', exportId: job.data.id,
        attempts: job.attemptsMade }, 'Export worker retries exhausted');
    }
  });
  let reconciling = false;
  async function tick() {
    if (reconciling) return;
    reconciling = true;
    try {
      // Detect loss of the singleton PG session before permitting more filesystem work.
      await singleton.query('SELECT 1');
      await verifyMount(config);
      await redis.set('export-worker-heartbeat', String(Date.now()), 'EX', 90);
      await redis.set('export-worker-release', RELEASE, 'EX', 90);
      await recoverQueue(db, queue);
    } catch (error) { log.error({ code: 'recovery_failed', causeCode: safeErrorCode(error) }, 'Worker recovery unavailable'); }
    finally { reconciling = false; }
  }
  singleton.on('error', () => { log.fatal({ code: 'worker_lock_lost' }, 'Worker database session lost'); process.exit(1); });
  await tick();
  const timer = setInterval(tick, 30000);
  let closing = false;
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
    if (closing) return;
    closing = true; clearInterval(timer);
    await worker.close(); await queue.close(); await redis.quit();
    singleton.release(); await db.end();
  });
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) await start();
