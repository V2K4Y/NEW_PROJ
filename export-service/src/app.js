import Fastify, { LogController } from 'fastify';
import fs from 'node:fs/promises';
import { authenticate, HttpError, identity, signTicket, verifyTicket, UUID } from './auth.js';
import { enqueue } from './queue.js';
import { authorizeStorage, verifyMount, preflight } from './storage.js';
import { uploadEnvelope, receiveManifest } from './upload.js';
import { validateManifest } from './repositories.js';
import { safeErrorCode, safeErrorDetails } from './log.js';
import { retainManifest } from './manifests.js';
import { RELEASE, releaseContract } from './release.js';
export function buildApp({ config, log, db, redis, queue, repo, storage = authorizeStorage, mount = verifyMount,
  upload = receiveManifest, checkSpace = preflight }) {
  const app = Fastify({ loggerInstance: log, bodyLimit: config.bodyLimit, requestTimeout: 0,
    logController: new LogController({ disableRequestLogging: true }),
    trustProxy: false, routerOptions: { maxParamLength: 2048 } });
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', (request, stream, done) => {
    if (request.uploadMetadata) {
      // Upload authentication already verified the signed envelope. Stream the
      // array so the ordinary API body limit does not cap a complete manifest.
      request.manifestStream = stream;
      request.uploadMetadata.manifest_format = 'sql_rows_json';
      done(null, null);
      return;
    }
    const chunks = [];
    let bytes = 0;
    (async () => {
      for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > config.bodyLimit) throw new HttpError(413, 'body_too_large');
        chunks.push(chunk);
      }
      request.rawBody = Buffer.concat(chunks);
      done(null, null);
    })().catch(done);
  });
  app.addContentTypeParser('application/x-ndjson', (request, stream, done) => {
    request.manifestStream = stream;
    done(null, null);
  });
  app.setErrorHandler((error, request, reply) => {
    const status = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode <= 599 ? error.statusCode : 503;
    const code = error instanceof HttpError ? error.code : status < 500 ? safeErrorCode(error) : 'service_unavailable';
    const requestId = request.exportRequestId || (UUID.test(request.headers['x-request-id'] || '') ? request.headers['x-request-id'] : undefined);
    const details = safeErrorDetails(error);
    const diagnostic = { request_id: requestId, source: 'export_server',
      stage: request.exportStage || 'unknown', error_code: code,
      field: details.field, reason: details.reason,
      record_index: details.recordIndex };
    request.exportErrorCode = code;
    log[status >= 500 ? 'error' : 'warn']({ event: 'api_operation_failed', release: RELEASE,
      requestId, route: request.routeOptions?.url, stage: request.exportStage,
      code, causeCode: safeErrorCode(error), httpStatus: status, ...details }, 'Export API operation failed');
    reply.code(status).send({ error: code, request_id: requestId,
      stage: request.exportStage, ...details, diagnostic });
  });
  app.addHook('onRequest', async (request, reply) => {
    request.exportStarted = Date.now();
    request.exportStage = 'request_received';
    reply.header('Cache-Control', 'private, no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
  });
  app.get('/health', async () => ({ ok: true }));
  app.get('/ready', async () => {
    await Promise.all([db.query('SELECT 1'), redis.ping(), mount(config)]);
    const heartbeat = Number(await redis.get('export-worker-heartbeat'));
    if (!heartbeat || Date.now() - heartbeat > 90000) throw new HttpError(503, 'worker_unavailable');
    const workerRelease = await redis.get('export-worker-release');
    if (workerRelease !== RELEASE) throw new HttpError(503, 'deployment_mismatch', { reason: 'api_worker_release_mismatch' });
    let contract;
    try { contract = releaseContract(); }
    catch { throw new HttpError(503, 'deployment_mismatch', { reason: 'path_only_validation_not_supported' }); }
    return { ok: true, ...contract, workerRelease };
  });
  app.register(async internal => {
    internal.addHook('onRequest', async request => {
      if (['/internal/exports/create-upload', '/internal/exports/validate-upload',
        '/internal/exports/test-series-chunk'].includes(request.routeOptions.url)) {
        request.exportStage = 'envelope_validation';
        request.body = uploadEnvelope(request);
        request.exportStage = 'authentication';
        await authenticate(request, config, redis);
        request.uploadMetadata = request.body;
        request.uploadMetadata.manifest_format = 'legacy_ndjson';
        request.raw.setTimeout?.(1800000);
        log.info({ event: 'upload_authenticated', requestId: request.exportRequestId,
          route: request.routeOptions.url, manifestBytes: request.body.manifest_bytes,
          recordCount: request.body.source_record_count }, 'Signed manifest envelope accepted');
      }
    });
    internal.addHook('onResponse', async (request, reply) => {
      const requestId = request.exportRequestId || (UUID.test(request.headers['x-request-id'] || '') ? request.headers['x-request-id'] : undefined);
      if (!requestId) return;
      const route = request.routeOptions.url;
      log.info({ event: 'api_operation', requestId,
        exportId: UUID.test(request.params.id || '') ? request.params.id : undefined, route,
        sequence: Number.isInteger(request.body?.sequence) ? request.body.sequence : undefined,
        httpStatus: reply.statusCode, success: reply.statusCode < 400,
        code: request.exportErrorCode, durationMs: Date.now() - request.exportStarted }, 'Export API operation');
    });
    internal.addHook('preHandler', async request => {
      if (request.uploadMetadata) {
        request.body = request.uploadMetadata;
      } else {
      request.exportStage = 'authentication';
      await authenticate(request, config, redis);
      request.exportStage = 'json_validation';
      try {
        request.body = JSON.parse((request.rawBody || Buffer.alloc(0)).toString('utf8'), (key, value) => {
          if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
          return value;
        });
      } catch { throw new HttpError(400, 'invalid_json'); }
      }
      request.exportStage = 'identity_validation';
      identity(request.body);
      // Redis rate limit is shared by all API instances; no tenant-specific unbounded map.
      const key = `export-api-rate:${Math.floor(Date.now() / 60000)}`;
      const rate = await redis.incr(key);
      if (rate === 1) await redis.expire(key, 120);
      if (rate > 6000) throw new HttpError(429, 'rate_limited');
    });
    async function receiveUpload(request) {
      if (!request.manifestStream || !request.uploadMetadata) throw new HttpError(400, 'invalid_upload');
      request.exportStage = 'manifest_receive';
      log.info({ event: 'manifest_receive_started', requestId: request.exportRequestId,
        manifestBytes: request.body.manifest_bytes }, 'Receiving manifest stream');
      const filename = await upload(request, config);
      try {
        // PostgreSQL data/WAL and the received spool share /data. Reserve working
        // room before import; this is disk capacity protection, not a manifest byte cap.
        request.exportStage = 'storage_reservation';
        await checkSpace(config, request.body.manifest_bytes * 4);
        request.exportStage = 'manifest_archive';
        const retained = await retainManifest(config, request.body, filename);
        log.info({ event: 'manifest_received', requestId: request.exportRequestId,
          manifestBytes: request.body.manifest_bytes, sha256: request.body.manifest_sha256,
          manifestFile: retained.relative }, 'Manifest bytes verified and retained');
        return { filename, retained };
      } catch (error) { await fs.unlink(filename).catch(() => {}); throw error; }
    }
    internal.post('/validate-upload', async request => {
      const { filename, retained } = await receiveUpload(request);
      try {
        request.exportStage = 'manifest_validation';
        const result = await validateManifest(request.body, filename, config);
        log.info({ event: 'manifest_validation_passed', requestId: request.exportRequestId, ...result }, 'Manifest schema validation passed; no job created');
        return { ok: true, ...releaseContract(), ...result, manifest_file: retained.relative, job_created: false };
      } finally { await fs.unlink(filename).catch(() => {}); }
    });
    internal.post('/create-upload', async request => {
      const { filename } = await receiveUpload(request);
      try {
        request.exportStage = 'manifest_import';
        log.info({ event: 'manifest_import_started', requestId: request.exportRequestId }, 'Importing manifest transaction');
        const result = await repo.importManifest(request.body, filename);
        log.info({ event: 'manifest_uploaded', exportId: result.job.id, requestId: request.exportRequestId,
          manifestBytes: request.body.manifest_bytes, recordCount: request.body.source_record_count,
          created: result.created }, 'Complete manifest accepted');
        if (result.created && ['queued', 'downloading', 'packaging'].includes(result.job.status)) {
          request.exportStage = 'queue_handoff';
          try {
            await enqueue(queue, result.job.id);
            log.info({ event: 'export_queued', requestId: request.exportRequestId, exportId: result.job.id }, 'Export queued');
          } catch (error) { log.warn({ event: 'queue_handoff_deferred', requestId: request.exportRequestId,
            exportId: result.job.id, code: safeErrorCode(error) }, 'Queue handoff will be reconciled'); }
        }
        return result;
      } finally { await fs.unlink(filename).catch(() => {}); }
    });
    async function reserveExport(request) {
      const result = await repo.create(request.body, request.exportRequestId);
      log.info({ event: 'export_reserved', exportId: result.job.id, requestId: request.exportRequestId,
        created: result.created, dataset: request.body.dataset_key }, 'Export reservation resolved');
      return result;
    }
    internal.post('/create', reserveExport);
    internal.post('/test-series-create', async request => {
      if (request.body.dataset_key !== 'test_series' || !Array.isArray(request.body.files) ||
          request.body.files.length !== 0) throw new HttpError(400, 'invalid_test_series_reservation');
      return reserveExport(request);
    });
    internal.post('/test-series-chunk', async request => {
      if (!request.manifestStream || !request.uploadMetadata || request.body.manifest_format !== 'sql_rows_json' ||
          request.body.dataset_key !== 'test_series' || !UUID.test(request.body.export_id || '') ||
          !Number.isSafeInteger(request.body.sequence) || request.body.sequence < 0 ||
          request.body.source_record_count === 0) throw new HttpError(400, 'invalid_test_series_chunk');
      request.exportStage = 'manifest_receive';
      const filename = await upload(request, config);
      try {
        request.exportStage = 'storage_reservation';
        await checkSpace(config, request.body.manifest_bytes * 4);
        request.exportStage = 'manifest_import';
        const result = await repo.importTestSeriesChunk(request.body, filename);
        log.info({ event: 'test_series_chunk_accepted', requestId: request.exportRequestId,
          exportId: request.body.export_id, sequence: request.body.sequence,
          manifestBytes: request.body.manifest_bytes, recordCount: request.body.source_record_count,
          skippedRecords: result.skipped_records || 0 }, 'Test Series chunk accepted');
        return result;
      } finally { await fs.unlink(filename).catch(() => {}); }
    });
    internal.post('/status', async request => {
      const clientId = identity(request.body);
      const result = await repo.status(clientId);
      for (const job of result.previous_exports || []) {
        for (const part of job.parts || []) {
          if (!part.can_download) continue;
          try {
            const owned = await repo.authorizedPart(clientId, job.id, part.id);
            const filename = await storage(config, owned.relative_path);
            const stat = await fs.stat(filename);
            if (!stat.isFile() || stat.size !== Number(owned.size_bytes)) throw new HttpError(404, 'part_unavailable');
            part.download_url = config.publicUrl + '/api/v1/download/' + signTicket(config, clientId, job.id, part.id);
            part.download_url_expires_at = new Date(Date.now() + config.ticketTtl * 1000).toISOString();
          } catch (error) {
            if (!(error instanceof HttpError) && error.code !== 'ENOENT') throw error;
            part.can_download = false;
          }
        }
      }
      return result;
    });
    internal.post('/:id/chunks', async request => {
      // PostgreSQL's separate export cluster also lives on /data. Preserve free-space
      // reserve while receiving structured records, before WAL/TOAST/local copies.
      if (request.body.artifact_b64) await preflight(config, request.body.artifact_b64.length * 4);
      return repo.chunk(request.params.id, request.body, request.exportRequestId, request.rawBody);
    });
    internal.post('/:id/abort', async request => repo.abort(request.params.id, request.body, request.exportRequestId));
    internal.post('/:id/finalize', async request => {
      const result = await repo.finalize(request.params.id, request.body, request.exportRequestId);
      log.info({ event: 'manifest_finalized', exportId: result.job.id, requestId: request.exportRequestId,
        chunkCount: request.body.chunk_count }, 'Export manifest finalized');
      // DB commit precedes queue write. Worker reconciliation repairs a failed queue write.
      try { await enqueue(queue, result.job.id); } catch { log.warn({ exportId: result.job.id }, 'Queue handoff will be reconciled'); }
      return { created: true, job: await repo.serialize(result.job), message: 'Export queued.' };
    });
    internal.post('/:id/download-ticket', async request => {
      const clientId = identity(request.body);
      const part = await repo.authorizedPart(clientId, request.params.id, request.body.part_id);
      const filename = await storage(config, part.relative_path);
      const stat = await fs.stat(filename);
      if (!stat.isFile() || stat.size !== Number(part.size_bytes)) throw new HttpError(404, 'part_unavailable');
      return { ticket: signTicket(config, clientId, part.export_id, part.id), expires_in: config.ticketTtl };
    });
  }, { prefix: '/internal/exports' });
  // No bearer headers or permissive CORS on the public endpoint. The signed ticket is authority.
  app.get('/api/v1/download/:ticket', async (request, reply) => {
    request.exportStage = 'download_authorization';
    const ticket = verifyTicket(config, request.params.ticket);
    const part = await repo.authorizedPart(ticket.c, ticket.e, ticket.p);
    const filename = await storage(config, part.relative_path);
    const stat = await fs.stat(filename);
    if (!stat.isFile() || stat.size !== Number(part.size_bytes)) throw new HttpError(404, 'part_unavailable');
    log.info({ event: 'download_authorized', exportId: ticket.e, partId: ticket.p,
      sizeBytes: stat.size, method: request.method }, 'Download authorized for Nginx delivery');
    reply.header('Content-Type', 'application/zip');
    reply.header('Content-Disposition', `attachment; filename="${part.filename.replace(/[^A-Za-z0-9_.-]/g, '_')}"`);
    reply.header('X-Accel-Redirect', '/__protected_exports/' + part.relative_path.split('/').map(encodeURIComponent).join('/'));
    // Nginx, not Node, handles HEAD, Range/206 and Content-Length against the actual file.
    return reply.send();
  });
  return app;
}
