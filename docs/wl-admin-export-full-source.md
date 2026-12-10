> Latest test-series update: JSON test rows now generate one PDF per language. See `export-service/TEST_SERIES_PDF_SETUP.md` for Chromium installation and Linux acceptance. Users and media flows are unchanged. No migrations are required.

> Current Tornado contract (2026-10-12): create-upload sends `application/json` with one array of exact SQL rows. No descriptors, path rewriting or MB conversion. Trusted context and body hash remain in the existing signed `X-Export-Manifest` header. Node now accepts these rows for video courses, live recordings and E-Library, uses access tokens only, and derives ZIP filename extensions from source paths. Deployment: `export-service/RAW_MEDIA_SETUP.md`. User/test-series Node processing remains unchanged.

> Current Tornado implementation: all export SQL, manifest building, signing and submission live in WLAdminContentExport in handlers/wl_admin.py. The content_export.py and export_preparation.py runtime modules were removed. The create request awaits the export-server response; there is no local background preparation state. Earlier rollout narratives are historical.

# WL Admin export: full first-party source

Latest deployment: [single-request upload guide](../export-service/SINGLE_REQUEST_DEPLOYMENT.md). No schema migration was added or executed for this change. The operator-requested reset is separate and guarded to exports_test.

Prepared 5 October 2026. This companion contains the implementation code, not a proposed sketch. See [the deployment guide](wl-admin-export-production-guide.md) for context, Linux setup, operator commands, environment, test results and remaining assumptions. **No migration has been executed; migration execution is deferred.**

Each section names the repository location and the Linux destination. Keep the executable files as source files; do not execute this Markdown document. Third-party dependencies are reproducibly specified by [package-lock.json](../export-service/package-lock.json); that generated lockfile is delivered separately rather than duplicating thousands of dependency metadata lines here.


## tests/test_content_export.py

Source: [tests/test_content_export.py](../tests/test_content_export.py). SHA-256 of this included code: `60aaccb4e3c54a7b1f69ce67345a9b3291fa787a9f4749b55076d7c60ccab900`.

```python
"""Test the inline handler without importing the legacy application's startup."""
import asyncio
import base64
import hashlib
import hmac
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('inline_export_measurement', ROOT / 'scripts/estimate_export_manifest.py')
measurement = importlib.util.module_from_spec(spec)
spec.loader.exec_module(measurement)
Handler = measurement.source_helpers()['handler_class']


class Connection:
    def __init__(self): self.queries = []; self.readonly = False
    def acquire(self): return self
    async def __aenter__(self): return self
    async def __aexit__(self, *args): pass
    def transaction(self, **kwargs):
        self.readonly = kwargs == {'readonly': True, 'isolation': 'repeatable_read'}
        return self
    async def fetch(self, query, *args):
        self.queries.append((query, args))
        if 'eg_whitelabel_client_features' in query:
            return [{'meta_key': key} for key in ('ft_allow_e_library', 'ft_allow_video_course',
                    'ft_allow_live_classes', 'ft_allow_live_class_recording')]
        assert self.readonly
        if 'eg_1_users' in query:
            row = {'user_id': 1, 'user_name': 'Example', 'phone_verified': True, 'access_level': 0}
        else:
            row = {'course_id': 10, 'content_id': 24, 'folder_name': 'Course',
                   'parent_folder_name': None, 'file_name': 'Book',
                   'dropbox_file_path': 'static/media/wl_client/251995/book.pdf',
                   'dropbox_file_id': 'id:stored', 'dropbox_file_size': 2, 'active': False}
        return [{'export_record': json.dumps(row)}]
    async def fetchval(self, query, *args): return '{"tests":1}'


class InlineExportTests(unittest.TestCase):
    def make_handler(self, pool=None, dataset='e_library'):
        handler = Handler()
        handler.settings = {'pool': pool or Connection()}
        handler.eg_hosttable_prefix = 1
        handler.current_user = 2
        handler.current_user_name = 'Admin'
        handler.access_level = 5
        handler.request = types.SimpleNamespace(headers={'X-Requested-With': 'XMLHttpRequest'},
                                               protocol='http', host='localhost:8000')
        handler.set_header = lambda *args: None
        args = {'action': 'create_export', 'dataset_key': dataset, 'client_id': '999'}
        handler.get_body_argument = lambda name, default='': args.get(name, default)
        handler.write_api_response = lambda data, status=True, message=None: {'data': data, 'ok': status, 'message': message}
        return handler

    def test_sql_build_upload_and_response_finish_inside_original_request(self):
        handler = self.make_handler()
        calls = []
        result = {'created': True, 'message': 'Export requested.', 'job': {'id': 'accepted', 'status': 'queued'}}
        async def send(route, body, manifest=None):
            self.assertTrue(handler.settings['pool'].readonly)
            row = json.loads(manifest)[0]
            self.assertEqual(row['dropbox_file_path'], 'static/media/wl_client/251995/book.pdf')
            self.assertEqual(row['dropbox_file_id'], 'id:stored')
            self.assertEqual(row['file_name'], 'Book')
            self.assertIsNone(row['parent_folder_name'])
            self.assertIs(row['active'], False)
            self.assertEqual(body['client_id'], 1)
            self.assertEqual(body['manifest_sha256'], hashlib.sha256(manifest).hexdigest())
            self.assertEqual(body['source_record_count'], 1)
            calls.append(route)
            return result
        handler._request = send
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            response = asyncio.run(handler.post())
            self.assertIs(response['data'], result)
            self.assertEqual(calls, ['/internal/exports/create-upload'])
            saved = list(Path(directory).glob('*.json'))
            self.assertEqual(len(saved), 1)
            self.assertEqual(json.loads(saved[0].read_text())[0]['dropbox_file_size'], 2)

    def test_empty_dataset_does_not_submit_an_export_job(self):
        class Empty(Connection):
            async def fetch(self, query, *args):
                if 'eg_whitelabel_client_features' in query: return await super().fetch(query, *args)
                return []
        handler = self.make_handler(Empty())
        async def send(*args): raise AssertionError('Empty datasets must not create a job')
        handler._request = send
        response = asyncio.run(handler.post())
        self.assertFalse(response['ok'])
        self.assertIn('No records are available', response['message'])

    def test_passage_tests_fail_before_fetching_the_full_manifest(self):
        class Passages(Connection):
            async def fetchval(self, query, *args):
                if 'SELECT EXISTS' in query: return True
                return await super().fetchval(query, *args)
        handler = self.make_handler(Passages(), dataset='test_series')
        async def send(*args): raise AssertionError('Unsupported tests must not be uploaded')
        handler._request = send
        response = asyncio.run(handler.post())
        self.assertFalse(response['ok'])
        self.assertIn('passage-based tests', response['message'])
        self.assertFalse(any('row_to_json' in query for query, _ in handler.settings['pool'].queries))

    def test_ticket_request_uses_authenticated_client_and_returns_public_https_url(self):
        from uuid import uuid4
        handler = self.make_handler()
        export_id, part_id = str(uuid4()), str(uuid4())
        arguments = {'action': 'get_download_url', 'export_id': export_id, 'part_id': part_id, 'client_id': '999'}
        handler.get_body_argument = lambda name, default='': arguments.get(name, default)
        async def send(route, body, manifest=None):
            self.assertEqual(route, '/internal/exports/' + export_id + '/download-ticket')
            self.assertEqual(body['client_id'], 1)
            self.assertEqual(body['part_id'], part_id)
            return {'ticket': 'test.ticket', 'expires_in': 120}
        handler._request = send
        handler._config = lambda: ('https://exports.example.com', 'https://exports.example.com', '', '')
        response = asyncio.run(handler.post())
        self.assertEqual(response['data']['url'], 'https://exports.example.com/api/v1/download/test.ticket')

    def test_source_failure_sends_no_upload_and_does_not_expose_exception(self):
        class Broken(Connection):
            async def fetch(self, query, *args):
                if 'eg_whitelabel_client_features' in query: return await super().fetch(query, *args)
                raise RuntimeError('PRIVATE_SOURCE_PASSWORD')
        handler = self.make_handler(Broken())
        async def send(*args): raise AssertionError('No request before source query finishes')
        handler._request = send
        with self.assertLogs('shaman.export', level='INFO') as captured:
            response = asyncio.run(handler.post())
        self.assertFalse(response['ok'])
        self.assertNotIn('PRIVATE_SOURCE_PASSWORD', str(response) + '\n'.join(captured.output))

    def test_roles_and_origin_are_checked_before_query(self):
        for role in (6, 7, 8, 9):
            handler = self.make_handler(); handler.access_level = role
            self.assertFalse(asyncio.run(handler.post())['ok'])
            self.assertEqual(handler.settings['pool'].queries, [])
        handler = self.make_handler()
        handler.request.headers['Origin'] = 'https://other.example'
        self.assertFalse(asyncio.run(handler.post())['ok'])
        self.assertEqual(handler.settings['pool'].queries, [])

    def test_queries_match_requested_columns_and_filters(self):
        for query in Handler.MEDIA_QUERIES.values():
            self.assertIn('origin_wl_id=$1', query)
            self.assertIn('AS dropbox_file_id', query)
            self.assertNotIn('COALESCE', query)
            self.assertNotIn('NULLIF', query)
        self.assertNotIn('CVC.', Handler.MEDIA_QUERIES['video_courses'])
        self.assertIn('SLC.id AS schedule_id', Handler.MEDIA_QUERIES['live_classes'])
        self.assertIn('AS parent_folder_name', Handler.MEDIA_QUERIES['e_library'])
        self.assertNotIn('CDEB.origin_wl_id', Handler.MEDIA_QUERIES['e_library'])
        query, args = Handler._structured_query('users', 1)
        self.assertIn('phone_verified', query)
        self.assertNotIn('NOT IN', query)
        self.assertEqual(args, [])

    def test_empty_query_result_is_an_empty_json_array(self):
        class Empty(Connection):
            async def fetch(self, *args): return []
        payload, count = asyncio.run(self.make_handler(Empty())._build_manifest('video_courses', 1))
        self.assertEqual(payload, b'[]')
        self.assertEqual(count, 0)

    def test_structured_dataset_uses_single_sql_fetch(self):
        handler = self.make_handler(dataset='users')
        payload, count = asyncio.run(handler._build_manifest('users', 1))
        self.assertEqual(count, 1)
        self.assertEqual(json.loads(payload)[0]['user_id'], 1)
        self.assertIn('eg_1_users', handler.settings['pool'].queries[0][0])
        self.assertTrue(handler.settings['pool'].readonly)

    def test_signed_upload_preserves_exact_bytes_and_logs_safe_rejection_reason(self):
        sent = []
        class Stream:
            async def read(self, size):
                if hasattr(self, 'done'): return b''
                self.done = True
                return b'{"error":"invalid_file","field":"file_name","reason":"too_long","recordIndex":2,"private":"SECRET_CONTENT"}'
        class Response:
            status = 400
            def __init__(self): self.content = Stream()
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
        class Session:
            def __init__(self, **kwargs): pass
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
            def post(self, url, **kwargs): sent.append(kwargs); return Response()
        fake = types.SimpleNamespace(ClientSession=Session)
        handler = self.make_handler()
        body = {'request_id': 'request', 'manifest_sha256': hashlib.sha256(b'[{"record":1}]').hexdigest()}
        payload = b'[{"record":1}]'
        env = {'EXPORT_SERVICE_INTERNAL_URL': 'https://exports.example.com',
               'EXPORT_SERVICE_PUBLIC_URL': 'https://exports.example.com',
               'EXPORT_INTERNAL_TOKEN': 'a' * 32, 'EXPORT_HMAC_SECRET': 'b' * 32}
        with patch.dict(os.environ, env), patch.dict(sys.modules, {'aiohttp': fake}), self.assertLogs('shaman.export', level='INFO') as captured:
            with self.assertRaises(Handler.ExportError) as rejected:
                asyncio.run(handler._request('/internal/exports/create-upload', body, payload))
        self.assertIn('file_name', str(rejected.exception))
        self.assertIn('too_long', str(rejected.exception))
        self.assertIn('record 2', str(rejected.exception))
        headers = sent[0]['headers']
        raw = base64.urlsafe_b64decode(headers['X-Export-Manifest'] + '==')
        expected = hmac.new(('b'*32).encode(), headers['X-Internal-Export-Timestamp'].encode() + b'.' +
                            headers['X-Internal-Export-Nonce'].encode() + b'.' + raw, hashlib.sha256).hexdigest()
        self.assertEqual(headers['X-Internal-Export-Signature'], expected)
        self.assertEqual(sent[0]['data'], payload)
        self.assertEqual(headers['Content-Type'], 'application/json')
        self.assertEqual(json.loads(raw)['manifest_sha256'], hashlib.sha256(payload).hexdigest())
        logs = '\n'.join(captured.output)
        self.assertIn('invalid_file', logs)
        self.assertIn('too_long', logs)
        self.assertNotIn('SECRET_CONTENT', logs)
        self.assertNotIn('a'*32, logs)


if __name__ == '__main__': unittest.main()
```


## export-service/src/app.js → /opt/export-service/src/app.js

Source: [export-service/src/app.js](../export-service/src/app.js). SHA-256 of this included code: `a61e4c167964df2a7b4b85cc930c581757dc155a453aa46929e6e194b81aab15`.

```javascript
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
    request.exportErrorCode = code;
    log[status >= 500 ? 'error' : 'warn']({ event: 'api_operation_failed', release: RELEASE,
      requestId, route: request.routeOptions?.url, stage: request.exportStage,
      code, causeCode: safeErrorCode(error), httpStatus: status, ...details }, 'Export API operation failed');
    reply.code(status).send({ error: code, request_id: requestId, stage: request.exportStage, ...details });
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
      if (['/internal/exports/create-upload', '/internal/exports/validate-upload'].includes(request.routeOptions.url)) {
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
    internal.post('/create', async request => {
      const result = await repo.create(request.body, request.exportRequestId);
      log.info({ event: 'export_reserved', exportId: result.job.id, requestId: request.exportRequestId,
        created: result.created, dataset: request.body.dataset_key }, 'Export reservation resolved');
      return result;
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
```


## export-service/src/auth.js → /opt/export-service/src/auth.js

Source: [export-service/src/auth.js](../export-service/src/auth.js). SHA-256 of this included code: `1059c546f6f299bbb69d02be1f03adaedf6bcc1652cd4e8f4ff44615cf7a8c56`.

```javascript
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class HttpError extends Error {
  constructor(statusCode, code) { super(code); this.statusCode = statusCode; this.code = code; }
}
export function equal(a, b) {
  const aa = Buffer.from(String(a ?? '')), bb = Buffer.from(String(b ?? ''));
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
export function signature(secret, timestamp, nonce, body) {
  return createHmac('sha256', secret).update(`${timestamp}.${nonce}.`).update(body).digest('hex');
}
export async function authenticate(request, config, redis, now = Date.now()) {
  const header = request.headers;
  const bearer = header.authorization?.replace(/^Bearer /, '');
  const tokens = [config.internalToken, ...config.previousTokens];
  if (!tokens.map(token => equal(bearer, token)).some(Boolean)) throw new HttpError(401, 'unauthorized');
  const timestamp = header['x-internal-export-timestamp'];
  const nonce = header['x-internal-export-nonce'];
  const requestId = header['x-request-id'];
  if (!UUID.test(nonce || '') || !UUID.test(requestId || '') || typeof timestamp !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T.*(?:Z|\+00:00)$/.test(timestamp) ||
      !Number.isFinite(Date.parse(timestamp)) || Math.abs(now - Date.parse(timestamp)) > 300000) {
    throw new HttpError(401, 'invalid_signature');
  }
  const matches = [config.hmacSecret, ...config.previousHmac].map(secret =>
    equal(header['x-internal-export-signature'], signature(secret, timestamp, nonce, request.rawBody || Buffer.alloc(0))));
  if (!matches.some(Boolean)) throw new HttpError(401, 'invalid_signature');
  if (await redis.set(`export-nonce:${nonce}`, '1', 'EX', 300, 'NX') !== 'OK') throw new HttpError(409, 'replayed_signature');
  request.exportRequestId = requestId;
}
export function identity(body) {
  if (!body || !Number.isSafeInteger(body.client_id) || body.client_id < 0 ||
      !Number.isSafeInteger(body.requester_id) || body.requester_id < 1 ||
      ![0, 1, 2, 3, 4, 5].includes(body.requester_access_level)) throw new HttpError(403, 'invalid_identity');
  return body.client_id;
}
export function signTicket(config, clientId, exportId, partId, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ v: 1, c: clientId, e: exportId, p: partId,
    exp: Math.floor(now / 1000) + config.ticketTtl, jti: randomUUID() })).toString('base64url');
  return payload + '.' + createHmac('sha256', config.ticketSecret).update(payload).digest('base64url');
}
export function verifyTicket(config, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(ticket)) throw new HttpError(403, 'invalid_ticket');
  const [payload, digest] = ticket.split('.');
  if (![config.ticketSecret, ...config.previousTickets].map(secret =>
    equal(digest, createHmac('sha256', secret).update(payload).digest('base64url'))).some(Boolean)) throw new HttpError(403, 'invalid_ticket');
  let value;
  try { value = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { throw new HttpError(403, 'invalid_ticket'); }
  if (value.v !== 1 || !Number.isSafeInteger(value.c) || value.c < 0 || !UUID.test(value.e) || !UUID.test(value.p) ||
      !UUID.test(value.jti) || !Number.isSafeInteger(value.exp) || value.exp <= now / 1000 ||
      value.exp > now / 1000 + 300) throw new HttpError(403, 'expired_ticket');
  return value;
}
```


## export-service/src/cleanup.js → /opt/export-service/src/cleanup.js

Source: [export-service/src/cleanup.js](../export-service/src/cleanup.js). SHA-256 of this included code: `28d80670ab5b66bc9c02fff4847011a9583afab351f7ff7455185fa8e96e9c1a`.

```javascript
import fs from 'node:fs/promises';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { createLog } from './log.js';
import { verifyMount } from './storage.js';
import { jobRelative, resolveWithin, assertNoSymlinks } from './paths.js';
export async function cleanup(config, db, log) {
  await verifyMount(config);
  const { rows } = await db.query('SELECT id,client_id FROM export_jobs WHERE expires_at<=now() AND cleanup_at IS NULL ORDER BY expires_at LIMIT 100');
  for (const job of rows) {
    const lock = await db.connect();
    let locked = false;
    try {
      locked = (await lock.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked', ['export-job:' + job.id])).rows[0].locked;
      if (!locked) continue;
      const fresh = (await db.query('SELECT expires_at FROM export_jobs WHERE id=$1', [job.id])).rows[0];
      if (!fresh || new Date(fresh.expires_at) > new Date()) continue;
      await verifyMount(config);
      await db.query("UPDATE export_jobs SET status='expired',updated_at=now() WHERE id=$1", [job.id]);
      await db.query("UPDATE export_parts SET status='expired' WHERE export_id=$1", [job.id]);
      const relative = jobRelative(Number(job.client_id), job.id);
      const directory = resolveWithin(config.root, relative);
      try { await assertNoSymlinks(config.root, relative); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      // Target is generated from DB tenant/id, contained in verified mount, and protected by worker lock.
      await fs.rm(directory, { recursive: true, force: true });
      await db.query('UPDATE export_files SET artifact=NULL,local_path=NULL WHERE export_id=$1', [job.id]);
      await db.query('DELETE FROM export_chunks WHERE export_id=$1', [job.id]);
      await db.query('UPDATE export_jobs SET cleanup_at=now() WHERE id=$1', [job.id]);
      log.info({ exportId: job.id }, 'Expired export removed');
    } finally {
      if (locked) await lock.query('SELECT pg_advisory_unlock(hashtextextended($1,0))', ['export-job:' + job.id]);
      lock.release();
    }
  }
}
async function start() {
  process.umask(0o027);
  const config = loadConfig(), db = createDb(config), log = createLog(config);
  try { await cleanup(config, db, log); } finally { await db.end(); }
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) await start();
```


## export-service/src/config.js → /opt/export-service/src/config.js

Source: [export-service/src/config.js](../export-service/src/config.js). SHA-256 of this included code: `0bb07d61beb0c631b5c68be855d545cb00a50dc03462b0eb99040b3fdaeb5719`.

```javascript
function integer(env, key, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const value = Number(env[key] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${key}`);
  return value;
}
export function loadConfig(env = process.env) {
  const required = key => {
    const value = env[key];
    if (!value || value.startsWith('REPLACE')) throw new Error(`Missing ${key}`);
    return value;
  };
  const secret = key => {
    const value = required(key);
    if (value.length < 32) throw new Error(`Weak ${key}`);
    return value;
  };
  const internalToken = secret('INTERNAL_TOKEN');
  const hmacSecret = secret('HMAC_SECRET');
  const ticketSecret = secret('TICKET_SECRET');
  if (new Set([internalToken, hmacSecret, ticketSecret]).size !== 3) throw new Error('Secrets must be independent');
  for (const key of ['INTERNAL_TOKEN_PREVIOUS', 'HMAC_SECRET_PREVIOUS', 'TICKET_SECRET_PREVIOUS']) {
    if (env[key] && env[key].length < 32) throw new Error(`Weak ${key}`);
  }
  const publicUrl = new URL(required('PUBLIC_URL'));
  if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash || publicUrl.pathname !== '/') throw new Error('Invalid PUBLIC_URL');
  const root = env.EXPORT_ROOT || '/data/exports';
  if (root !== '/data/exports') throw new Error('EXPORT_ROOT must be /data/exports');
  if (env.HOST && env.HOST !== '127.0.0.1') throw new Error('HOST must be loopback');
  const dropboxAccessToken = required('DROPBOX_ACCESS_TOKEN');
  if (/\s/.test(dropboxAccessToken)) throw new Error('Invalid DROPBOX_ACCESS_TOKEN');
  return Object.freeze({
    host: env.HOST || '127.0.0.1', port: integer(env, 'PORT', 3100, 1, 65535),
    databaseUrl: required('DATABASE_URL'), redisUrl: required('REDIS_URL'),
    internalToken, hmacSecret, ticketSecret,
    previousTokens: env.INTERNAL_TOKEN_PREVIOUS ? [env.INTERNAL_TOKEN_PREVIOUS] : [],
    previousHmac: env.HMAC_SECRET_PREVIOUS ? [env.HMAC_SECRET_PREVIOUS] : [],
    previousTickets: env.TICKET_SECRET_PREVIOUS ? [env.TICKET_SECRET_PREVIOUS] : [],
    publicUrl: publicUrl.origin, root,
    mountUuid: required('EXPORT_MOUNT_UUID'),
    workers: integer(env, 'MAX_EXPORT_WORKERS', 1, 1, 1),
    concurrency: integer(env, 'DROPBOX_CONCURRENCY', 3, 1, 8),
    maxPartBytes: integer(env, 'MAX_PART_BYTES', 53687091200, 10485760),
    reserveBytes: integer(env, 'DISK_RESERVE_BYTES', 214748364800, 0),
    ttlHours: integer(env, 'EXPORT_TTL_HOURS', 72, 1, 720),
    ticketTtl: integer(env, 'TICKET_TTL_SECONDS', 120, 1, 300),
    maxFiles: integer(env, 'MAX_MANIFEST_FILES', 1000000),
    maxSourceBytes: integer(env, 'MAX_JOB_SOURCE_BYTES', 1649267441664),
    bodyLimit: integer(env, 'MAX_BODY_BYTES', 1048576, 1024, 1048576),
    artifactLimit: integer(env, 'MAX_ARTIFACT_CHUNK_BYTES', 131072, 1, 131072),
    pdfExecutablePath: env.PDF_EXECUTABLE_PATH || undefined,
    pdfAssetOrigins: (env.PDF_ASSET_ORIGINS || 'https://testseries.edugorilla.com,https://edugorilla.com').split(',').map(value => {
      const url = new URL(value.trim());
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('Invalid PDF_ASSET_ORIGINS');
      return url.origin;
    }),
    dropboxAccessToken,
    logLevel: env.LOG_LEVEL || 'info'
  });
}
```


## export-service/src/db.js → /opt/export-service/src/db.js

Source: [export-service/src/db.js](../export-service/src/db.js). SHA-256 of this included code: `7af5deebfc99bdaf30567b929af0b948d6e0357066cbb94c45b52b7f233900ff`.

```javascript
import pg from 'pg';
export function createDb(config) {
  // This URL must identify the independent export database only.
  return new pg.Pool({ connectionString: config.databaseUrl, max: 10,
    connectionTimeoutMillis: 5000, statement_timeout: 30000, idleTimeoutMillis: 30000 });
}
export async function transaction(db, fn) {
  const connection = await db.connect();
  try {
    await connection.query('BEGIN');
    const result = await fn(connection);
    await connection.query('COMMIT');
    return result;
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally { connection.release(); }
}
```


## export-service/src/dropbox.js → /opt/export-service/src/dropbox.js

Source: [export-service/src/dropbox.js](../export-service/src/dropbox.js). SHA-256 of this included code: `61ee6b42579f20a76314a5ca21e10e8d6a4b1c7cb5922bca0c09aba160ce2fbd`.

```javascript
import { Dropbox } from 'dropbox';
import { request } from 'undici';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { preflight } from './storage.js';
import { resolveWithin, assertNoSymlinks } from './paths.js';
export class SourceError extends Error {
  constructor(code, retryable = false, retryAfter = 0, diagnostics = {}) { super(code); this.code = code; this.retryable = retryable; this.retryAfter = retryAfter; this.diagnostics = diagnostics; }
}
export function retryDelay(error, attempt, random = Math.random) {
  return Math.max(error.retryAfter || 0, Math.min(60000, 1000 * 2 ** attempt) + Math.floor(random() * 500));
}
function sourcePath(file) {
  const path = file.dropbox_file_path;
  if (typeof path !== 'string' || !path.startsWith('/') || path.length > 4096 ||
      /[\\\x00-\x1f]/.test(path) || path.split('/').some(part => part === '.' || part === '..')) {
    throw new SourceError('dropbox_path_invalid');
  }
  return path;
}
export function sourceError(error) {
  if (error instanceof SourceError) return error;
  const status = error.status || error.statusCode;
  const retry = error.headers?.get?.('retry-after') || error.headers?.['retry-after'];
  const seconds = Number(retry);
  const retryAfter = Number.isFinite(seconds) ? seconds * 1000 : Math.max(0, Date.parse(retry) - Date.now()) || 0;
  let payload = error.error;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch { payload = null; } }
  const detail = payload?.error;
  const tag = value => typeof value === 'string' && /^[a-z_]{1,64}$/.test(value) ? value : undefined;
  const diagnostics = { httpStatus: Number.isInteger(status) ? status : undefined,
    errorTag: tag(detail?.['.tag']), pathError: tag(detail?.path?.['.tag']),
    networkCode: typeof (error.cause?.code || error.code) === 'string' ? error.cause?.code || error.code : undefined };
  if (status === 404 || (status === 409 && diagnostics.errorTag === 'path' && diagnostics.pathError === 'not_found')) return new SourceError('dropbox_file_missing', false, 0, diagnostics);
  if (status === 409) return new SourceError('dropbox_conflict', false, 0, diagnostics);
  if (status === 429) return new SourceError('dropbox_rate_limited', true, retryAfter, diagnostics);
  if (status === 401 || status === 403 || (status === 400 && (payload?.error === 'invalid_grant' || payload?.error === 'invalid_client'))) return new SourceError('dropbox_auth_failed', false, 0, diagnostics);
  return new SourceError('dropbox_unavailable', true, 0, diagnostics);
}
export async function retry(fn, attempts = 5, sleeper = sleep, onRetry = null) {
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); } catch (rawError) {
      const error = sourceError(rawError);
      if (!error.retryable || attempt + 1 >= attempts) throw error;
      const delay = retryDelay(error, attempt);
      onRetry?.(error, attempt + 1, delay);
      await sleeper(delay);
    }
  }
}
export async function streamToFile(body, expectedSize, temporary, destination) {
  let received = 0;
  const limiter = new Transform({ transform(chunk, encoding, callback) {
    received += chunk.length;
    callback(received > expectedSize ? new SourceError('size_mismatch') : null, chunk);
  } });
  try {
    await fsp.rm(temporary, { force: true });
    await pipeline(body, limiter, fs.createWriteStream(temporary,
      { flags: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode: 0o640 }));
    if (received !== expectedSize) throw new SourceError('size_mismatch', true);
    const handle = await fsp.open(temporary, 'r+');
    try { await handle.sync(); } finally { await handle.close(); }
    await fsp.rename(temporary, destination);
    return received;
  } catch (error) {
    body.destroy();
    await fsp.rm(temporary, { force: true });
    throw error;
  }
}
export class DropboxSource {
  constructor(config, log = null) {
    this.config = config;
    this.log = log;
    const boundedFetch = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
    this.client = new Dropbox({ accessToken: config.dropboxAccessToken, fetch: boundedFetch });
    this.gate = Promise.resolve();
    this.cooldownUntil = 0;
  }
  async limited(fn) {
    // Shared token bucket: start at most five SDK calls/sec, globally honor 429 cooldown.
    const previous = this.gate;
    let release;
    this.gate = new Promise(resolve => { release = resolve; });
    await previous;
    try { await sleep(Math.max(200, this.cooldownUntil - Date.now())); } finally { release(); }
    try { return await fn(); } catch (error) {
      const normalized = sourceError(error);
      if (normalized.code === 'dropbox_rate_limited') this.cooldownUntil = Date.now() + Math.max(1000, normalized.retryAfter);
      throw normalized;
    }
  }
  async metadata(file) {
    const path = sourcePath(file);
    const result = await retry(() => this.limited(() => this.client.filesGetMetadata({ path })), 5, sleep, this.retryLogger(file, 'metadata'));
    const metadata = result.result;
    if (metadata['.tag'] !== 'file' || typeof metadata.id !== 'string' || !metadata.id.startsWith('id:') ||
        typeof metadata.rev !== 'string' || !metadata.rev ||
        !Number.isSafeInteger(metadata.size) || metadata.size < 0) throw new SourceError('dropbox_metadata_invalid');
    return metadata;
  }
  retryLogger(file, stage) {
    return (error, attempt, delayMs) => this.log?.warn({ event: 'dropbox_operation_retry',
      exportId: file.export_id, exportFileId: file.id, stage, code: error.code,
      attempt, delayMs }, 'Transient Dropbox operation will retry');
  }
  async temporaryLink(file) {
    const result = await this.limited(() => this.client.filesGetTemporaryLink({ path: sourcePath(file) }));
    const metadata = result.result.metadata;
    // The ID returned by Dropbox pins identity; the source's stored ID is never a lookup reference.
    if (metadata.id !== file.metadata?.dropbox_resolved_id || metadata.size !== Number(file.file_size) ||
        metadata.rev !== file.metadata?.dropbox_rev) throw new SourceError('dropbox_file_changed');
    const link = new URL(result.result.link);
    if (link.protocol !== 'https:' || link.username || link.password ||
        !(link.hostname === 'dropboxusercontent.com' || link.hostname.endsWith('.dropboxusercontent.com'))) throw new SourceError('dropbox_link_invalid');
    return link;
  }
  async download(file, relative) {
    return retry(async () => {
      await preflight(this.config, Number(file.file_size));
      const destination = resolveWithin(this.config.root, relative);
      await assertNoSymlinks(this.config.root, relative.split('/').slice(0, -1).join('/'));
      const temporary = destination + '.part';
      const link = await this.temporaryLink(file);
      const response = await request(link, { maxRedirections: 0, headersTimeout: 30000, bodyTimeout: 60000,
        signal: AbortSignal.timeout(6 * 60 * 60 * 1000) });
      if (response.statusCode !== 200) {
        response.body.destroy();
        throw sourceError({ status: response.statusCode, headers: response.headers });
      }
      // A restart may leave .part; unlink removes a symlink itself, never its target.
      return streamToFile(response.body, Number(file.file_size), temporary, destination);
    }, 5, sleep, this.retryLogger(file, 'download'));
  }
}
```


## export-service/src/log.js → /opt/export-service/src/log.js

Source: [export-service/src/log.js](../export-service/src/log.js). SHA-256 of this included code: `c12b85e6ccbcdbd80062ece3422434923f4954af0dcc33bf823194ea8bc89b0f`.

```javascript
import pino from 'pino';
export function safeErrorCode(error) {
  if (typeof error?.code === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(error.code)) return error.code;
  const known = ['insufficient_disk', 'export_mount_unavailable', 'export_root_symlink',
    'unsafe_root', 'unsafe_directory', 'symlink_rejected', 'export_expired', 'export_limit',
    'artifact_size_mismatch', 'source_size_mismatch', 'part_limit_exceeded', 'all_sources_unavailable', 'export_busy'];
  return known.includes(error?.message) ? error.message : 'operation_failed';
}
export function createLog(config) {
  return pino({ level: config.logLevel,
    redact: { paths: ['req.headers', 'req.body', 'res.headers', '*.token', '*.signature',
      '*.accessToken', '*.dropboxAccessToken', '*.refreshToken', '*.clientSecret',
      '*.dropbox_file_path', '*.dropbox_file_id', '*.dropbox_resolved_id'], censor: '[redacted]' },
    serializers: { err: () => ({ message: 'Operation failed; consult state and error_code' }) }
  });
}
```


## export-service/src/packaging.js → /opt/export-service/src/packaging.js

Source: [export-service/src/packaging.js](../export-service/src/packaging.js). SHA-256 of this included code: `8982b253286005b5da426ffe79a26402dcf0386dcbaeedade1d7e9035e9b5158`.

```javascript
import archiver from 'archiver';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { randomUUID, createHash } from 'node:crypto';
import { jobRelative, resolveWithin, safeName, assertNoSymlinks } from './paths.js';
import { preflight, verifyMount } from './storage.js';
export const PART_OVERHEAD = 1048576;
// Two ZIP entries (source + metadata), including worst-case UTF-8 sanitized names.
export const ENTRY_OVERHEAD = 16384;
export function sliceLength(fileRemaining, partRemaining) {
  return Math.min(fileRemaining, Math.max(0, partRemaining - ENTRY_OVERHEAD));
}
const README = `Shaman export\nEach ZIP part is independently extractable. Extract every part into the same directory.\nNames include an immutable export file ID to prevent collisions. metadata/*.json maps IDs to original names.\nOversized media is split into numbered .segment-* entries; concatenate these entries in numerical order.\nTest Series PDFs contain questions, an answer key and solutions per language.
Legacy Users/Test Series data: concatenate *.ndjson.fragment-* in numerical order as binary bytes to obtain one UTF-8 NDJSON file.\nA fragment may end within a JSON record or Unicode sequence; concatenate BEFORE parsing.\nNever open user-supplied strings as spreadsheet formulas. Exported data is sensitive.\n`;
export async function packageFiles(config, repo, job, { mount = verifyMount, disk = preflight, log = null } = {}) {
  await mount(config);
  const relativeDir = jobRelative(Number(job.client_id), job.id) + '/parts';
  await assertNoSymlinks(config.root, relativeDir);
  await repo.db.query("UPDATE export_parts SET status='building' WHERE export_id=$1", [job.id]);
  let current = null, number = 0;
  async function openPart() {
    await disk(config, PART_OVERHEAD);
    const filename = `export-${job.dataset_key}-${job.id}-part-${String(++number).padStart(5, '0')}.zip`;
    const relative = relativeDir + '/' + filename;
    const destination = resolveWithin(config.root, relative);
    await fsp.rm(destination + '.part', { force: true });
    const archive = archiver('zip', { forceZip64: true, store: true });
    const digest = createHash('sha256');
    let size = 0;
    const meter = new Transform({ transform(chunk, encoding, callback) {
      size += chunk.length;
      if (size > config.maxPartBytes) return callback(new Error('part_limit_exceeded'));
      digest.update(chunk); callback(null, chunk);
    } });
    const output = fs.createWriteStream(destination + '.part', {
      flags: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode: 0o640 });
    const pumping = pipeline(archive, meter, output);
    // Attach an immediate rejection handler; errors are propagated again when finalizing.
    pumping.catch(() => archive.abort());
    archive.on('warning', error => archive.destroy(error));
    archive.append(README, { name: 'README.txt', date: new Date(job.created_at) });
    const part = (await repo.db.query(`INSERT INTO export_parts(id,export_id,client_id,part_number,filename,relative_path,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(export_id,part_number) DO UPDATE
      SET status='building',filename=EXCLUDED.filename,relative_path=EXCLUDED.relative_path,expires_at=EXCLUDED.expires_at RETURNING id`,
    [randomUUID(), job.id, job.client_id, number, filename, relative, job.expires_at])).rows[0];
    current = { archive, pumping, destination, partId: part.id, remaining: config.maxPartBytes - PART_OVERHEAD,
      getSize: () => size, digest };
    log?.info({ event: 'zip_part_started', exportId: job.id, partId: part.id, partNumber: number }, 'ZIP part started');
  }
  async function closePart() {
    if (!current) return;
    await current.archive.finalize();
    await current.pumping;
    const handle = await fsp.open(current.destination + '.part', 'r+');
    try { await handle.sync(); } finally { await handle.close(); }
    await mount(config);
    await fsp.rename(current.destination + '.part', current.destination);
    await repo.db.query("UPDATE export_parts SET status='ready',size_bytes=$2,sha256=$3 WHERE id=$1",
      [current.partId, current.getSize(), current.digest.digest('hex')]);
    log?.info({ event: 'zip_part_completed', exportId: job.id, partId: current.partId,
      partNumber: number, sizeBytes: current.getSize() }, 'ZIP part finalized');
    current = null;
  }
  try {
    await openPart(); // Empty datasets still receive a README ZIP.
    for await (const file of repo.files(job.id, 'ready')) {
      const source = await assertNoSymlinks(config.root, file.local_path);
      const stat = await fsp.stat(source);
      if (stat.size !== Number(file.file_size)) throw new Error('source_size_mismatch');
      const entry = file.folder_path.map(safeName).concat(`${file.id}-${safeName(file.file_name)}`).join('/');
      let offset = 0, segment = 0;
      const split = Number(file.file_size) > config.maxPartBytes - PART_OVERHEAD - ENTRY_OVERHEAD;
      do {
        if (current.remaining <= ENTRY_OVERHEAD) { await closePart(); await openPart(); }
        let length = sliceLength(Number(file.file_size) - offset, current.remaining);
        // Keep normal files together; split only files too large for an empty part.
        if (!split && length < Number(file.file_size)) {
          await closePart(); await openPart(); length = Number(file.file_size);
        }
        await disk(config, length + ENTRY_OVERHEAD);
        const name = split ? `${entry}.segment-${String(++segment).padStart(6, '0')}` : entry;
        const input = length === 0 ? Buffer.alloc(0) : fs.createReadStream(source, {
          start: offset, end: offset + length - 1, flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW });
        // Wait for each entry so Archiver never queues an unbounded number of streams.
        const finished = new Promise((resolve, reject) => {
          const onEntry = data => { if (data.name === name) { cleanup(); resolve(); } };
          const onError = error => { cleanup(); reject(error); };
          function cleanup() { current.archive.off('entry', onEntry); current.archive.off('error', onError); }
          current.archive.on('entry', onEntry); current.archive.once('error', onError);
        });
        current.archive.append(input, { name, date: new Date(job.created_at) });
        await finished;
        current.archive.append(JSON.stringify({ source_file_id: file.source_file_id, original_name: file.file_name,
          folder_path: file.folder_path, course_id: file.course_id, file_size: Number(file.file_size),
          segment: split ? segment : null, offset, length }) + '\n',
        { name: `metadata/${file.id}${split ? '-' + segment : ''}.json`, date: new Date(job.created_at) });
        current.remaining -= length + ENTRY_OVERHEAD;
        offset += length;
      } while (offset < Number(file.file_size));
    }
    await closePart();
    // Remove obsolete DB rows from a previous interrupted packaging attempt.
    await repo.db.query('DELETE FROM export_parts WHERE export_id=$1 AND part_number>$2', [job.id, number]);
    return number;
  } catch (error) {
    if (current) { current.archive.abort(); current.archive.destroy(error); await current.pumping.catch(() => {}); }
    throw error;
  }
}
```


## export-service/src/paths.js → /opt/export-service/src/paths.js

Source: [export-service/src/paths.js](../export-service/src/paths.js). SHA-256 of this included code: `438334665534bad8448b17aff4476c2e14c6b6aca25893022c2bd024d9450066`.

```javascript
import path from 'node:path';
import fs from 'node:fs/promises';
import { HttpError, UUID } from './auth.js';
export function segment(value) {
  if (typeof value !== 'string' || !value || value.length > 255 || value === '.' || value === '..' ||
      /[\\/\x00-\x1f\x7f]/.test(value)) throw new HttpError(400, 'invalid_path');
  return value;
}
export function safeName(value) {
  return String(value || 'Unnamed').normalize('NFC').replace(/[\\/\x00-\x1f\x7f:*?"<>|]/g, '_')
    .replace(/^\.+|[ .]+$/g, '').slice(0, 100) || 'Unnamed';
}
export function jobRelative(clientId, jobId) {
  if (!Number.isSafeInteger(clientId) || clientId < 0 || !UUID.test(jobId)) throw new HttpError(400, 'invalid_path');
  return `${clientId}/${jobId}`;
}
export function resolveWithin(root, relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative) || relative.includes('\\')) throw new HttpError(400, 'invalid_path');
  relative.split('/').forEach(segment);
  const target = path.resolve(root, relative);
  if (!target.startsWith(path.resolve(root) + path.sep)) throw new HttpError(400, 'invalid_path');
  return target;
}
export async function assertNoSymlinks(root, relative) {
  let current = root;
  for (const piece of [''].concat(relative.split('/'))) {
    if (piece) current = path.join(current, segment(piece));
    const stat = await fs.lstat(current);
    if (stat.isSymbolicLink()) throw new Error('symlink_rejected');
  }
  return resolveWithin(root, relative);
}
export async function makeDirectories(root, relative) {
  let current = root;
  const rootStat = await fs.lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('unsafe_root');
  for (const piece of relative.split('/')) {
    current = path.join(current, segment(piece));
    // Inherit the parent's setgid/group instead of explicitly setting SGID,
    // which systemd RestrictSUIDSGID correctly rejects with EPERM.
    try { await fs.mkdir(current, { mode: 0o750 }); } catch (error) { if (error.code !== 'EEXIST') throw error; }
    const stat = await fs.lstat(current);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('unsafe_directory');
  }
  return current;
}
```


## export-service/src/queue.js → /opt/export-service/src/queue.js

Source: [export-service/src/queue.js](../export-service/src/queue.js). SHA-256 of this included code: `aa2b6a9e6dc1675e2e2d267146f9586df3d34a7dc08a82fb2bbcdf9f56cb712b`.

```javascript
import Redis from 'ioredis';
import { Queue } from 'bullmq';
export const QUEUE = 'content-exports';
export function createRedis(config, worker = false) {
  return new Redis(config.redisUrl, { maxRetriesPerRequest: worker ? null : 1,
    connectTimeout: 5000, enableReadyCheck: true });
}
export function createQueue(redis) { return new Queue(QUEUE, { connection: redis }); }
export async function enqueue(queue, id) {
  // PostgreSQL queued state is the durable outbox. Redis can be rebuilt from it.
  const existing = await queue.getJob(id);
  if (existing && ['failed', 'completed'].includes(await existing.getState())) await existing.remove();
  await queue.add('export', { id }, { jobId: id, attempts: 4,
    backoff: { type: 'exponential', delay: 10000 }, removeOnComplete: 1000, removeOnFail: 1000 });
}
export async function recoverQueue(db, queue) {
  let cursor = '00000000-0000-0000-0000-000000000000';
  while (true) {
    const { rows } = await db.query("SELECT id FROM export_jobs WHERE status IN ('queued','downloading','packaging') AND id>$1 ORDER BY id LIMIT 500", [cursor]);
    if (!rows.length) return;
    for (const job of rows) await enqueue(queue, job.id);
    cursor = rows.at(-1).id;
  }
}
```


## export-service/src/repositories.js → /opt/export-service/src/repositories.js

Source: [export-service/src/repositories.js](../export-service/src/repositories.js). SHA-256 of this included code: `e14ba0fa36bcf60b443433c85a14cb17f975e14520b175e203963d1898c6d12d`.

```javascript
import { randomUUID, createHash } from 'node:crypto';
import { posix } from 'node:path';
import { transaction } from './db.js';
import { HttpError, UUID, identity } from './auth.js';
import { safeName } from './paths.js';
import { normalizeTest, languageName, testFolders } from './test-data.js';
import { mediaRecords, artifactFragments, sqlRows } from './upload.js';
export const ACTIVE = ['manifest_building', 'queued', 'downloading', 'packaging'];
export const LABELS = { users: 'Users', video_courses: 'Video Courses', live_classes: 'Live Class Recordings', e_library: 'E-Library', test_series: 'Test Series' };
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
  if (body.manifest_format !== 'sql_rows_json') { yield* mediaRecords(filename); return; }
  let index = 0;
  for await (const row of sqlRows(filename)) yield mediaRow(row, body.dataset_key, ++index);
}
export async function validateManifest(body, filename, config) {
  validateManifestHeader(body);
  let records = 0, bytes = 0;
  if (body.dataset_key === 'test_series' && body.manifest_format === 'sql_rows_json') {
    for await (const row of sqlRows(filename)) { normalizeTest(row); records++; }
    bytes = body.manifest_bytes;
  } else if (['users', 'test_series'].includes(body.dataset_key)) {
    for await (const fragment of artifactFragments(filename)) {
      records += fragment.reduce((sum, byte) => sum + (byte === 10 ? 1 : 0), 0);
      bytes += fragment.length;
    }
  } else {
    for await (const file of importedMedia(body, filename)) {
      validateFileAt(file, ++records);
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
      let count = 0, bytes = 0, records = 0;
      if (body.dataset_key === 'test_series' && body.manifest_format === 'sql_rows_json') {
        for await (const row of sqlRows(filename)) {
          records++;
          let test;
          try { test = normalizeTest(row); }
          catch (error) { if (error instanceof HttpError) error.diagnostics = { ...error.diagnostics, recordIndex: records }; throw error; }
          for (const language of test.languages) {
            const inserted = await db.query(`INSERT INTO export_files(id,export_id,client_id,source_file_id,source_kind,
              folder_path,file_name,file_size,artifact,metadata) VALUES($1,$2,$3,$4,'artifact',$5,$6,0,$7,$8)
              ON CONFLICT(export_id,source_file_id) DO NOTHING RETURNING id`,
            [randomUUID(), job.id, clientId, `test-${row.test_id}-language-${language}`,
              JSON.stringify(testFolders(row).map(safeName)), languageName(language) + '.pdf',
              Buffer.from(JSON.stringify(row)), JSON.stringify({ pdf_test: true, test_id: row.test_id,
                language_id: language, question_count: test.questionCount, pdf_warnings: test.warnings })]);
            count += inserted.rows.length;
          }
        }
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
          const inserted = await this.insertFile(db, job, validateFileAt(file, records));
          count += inserted.count; bytes += inserted.bytes;
        }
      }
      if (records !== body.source_record_count) throw new HttpError(400, 'manifest_count_mismatch', { expectedRecords: body.source_record_count, receivedRecords: records });
      if (bytes > this.config.maxSourceBytes) throw new HttpError(413, 'export_source_limit');
      // Whole-upload digest makes accepted retries deterministic without a schema change.
      await db.query('INSERT INTO export_chunks VALUES($1,0,$2)', [job.id, body.manifest_sha256]);
      const updated = (await db.query(`UPDATE export_jobs SET status='queued',file_count=$2,total_bytes=$3,
        chunk_count=1,updated_at=now(),expires_at=now()+($4 * interval '1 hour') WHERE id=$1 RETURNING *`,
      [job.id, count, bytes, this.config.ttlHours])).rows[0];
      return { created: true, job: updated };
    });
    return { ...result, job: await this.serialize(result.job),
      message: result.created ? 'Export requested.' : 'An export is already in progress.' };
  }
  async serialize(job) {
    const { rows: parts } = await this.db.query(`SELECT id,part_number,status,size_bytes,expires_at FROM export_parts WHERE export_id=$1 ORDER BY part_number`, [job.id]);
    const ready = ['completed', 'completed_with_warnings'].includes(job.status) && new Date(job.expires_at) > new Date();
    const progress = job.status.startsWith('completed') ? 100 : job.status === 'packaging' ? 90 :
      Math.floor(80 * (Number(job.downloaded_count) + Number(job.failed_count)) / Math.max(1, Number(job.file_count)));
    let eta = job.status.startsWith('completed') ? 0 : null;
    if (job.status === 'downloading' && this.redis) {
      try {
        const sample = JSON.parse(await this.redis.get(`export-progress:${job.id}`) || 'null');
        const done = Number(job.downloaded_count) + Number(job.failed_count);
        const delta = done - (sample?.baseline || 0);
        const elapsed = (Date.now() - (sample?.started || Date.now())) / 1000;
        if (sample?.phase === 'downloading' && delta >= 2 && elapsed >= 10) {
          // Count-based rough estimate with a packaging allowance. Not live byte throughput.
          eta = Math.ceil(elapsed / delta * Math.max(0, Number(job.file_count) - done) * 1.25);
        }
      } catch { /* A missing telemetry cache must not hide database status. */ }
    }
    return { id: job.id, dataset_key: job.dataset_key, dataset_label: job.dataset_label, status: job.status,
      created_at: job.created_at, completed_at: job.completed_at, expires_at: job.expires_at,
      progress_percent: progress, progress_text: `${job.downloaded_count}/${job.file_count} files ready; ${job.failed_count} unavailable`,
      estimated_remaining_seconds: eta, estimate_basis: eta === null ? null : 'approximate_file_rate',
      file_count: Number(job.file_count), downloaded_count: Number(job.downloaded_count), failed_count: Number(job.failed_count),
      downloaded_bytes: Number(job.downloaded_bytes), total_bytes: Number(job.total_bytes),
      failure_reason: job.error_code ? 'Export processing failed. Contact support with the export ID.' : null,
      parts: parts.map(part => ({ id: part.id, part_number: part.part_number, size_bytes: Number(part.size_bytes),
        can_download: ready && part.status === 'ready' && new Date(part.expires_at) > new Date() })) };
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
    body.files.forEach(validateFile);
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
      await this.ownedJob(db, id, body, requestId);
      await db.query("UPDATE export_jobs SET status='failed',error_code='transfer_failed',updated_at=now() WHERE id=$1 AND status='manifest_building'", [id]);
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
```


## export-service/src/server.js → /opt/export-service/src/server.js

Source: [export-service/src/server.js](../export-service/src/server.js). SHA-256 of this included code: `0f975ab9ae403b9afb2b9653021bf6ea3f1e6fb7c5f10bab8823d508493fd120`.

```javascript
import { loadConfig } from './config.js';
import { createLog } from './log.js';
import { createDb } from './db.js';
import { createRedis, createQueue } from './queue.js';
import { Repositories } from './repositories.js';
import { buildApp } from './app.js';
process.umask(0o027);
const config = loadConfig(), log = createLog(config), db = createDb(config), redis = createRedis(config), queue = createQueue(redis);
redis.on('error', () => log.error({ code: 'redis_unavailable' }, 'Redis unavailable'));
const app = buildApp({ config, log, db, redis, queue, repo: new Repositories(db, config, redis) });
await app.listen({ host: config.host, port: config.port });
let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  await app.close(); await queue.close(); await redis.quit(); await db.end();
});
```


## export-service/src/storage.js → /opt/export-service/src/storage.js

Source: [export-service/src/storage.js](../export-service/src/storage.js). SHA-256 of this included code: `18943f4c27c82b8cefa23143aa5de6094d26c74ac306d324f453e5d654d38c20`.

```javascript
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { assertNoSymlinks } from './paths.js';
const execute = promisify(execFile);
export async function verifyMount(config, executeCommand = execute) {
  const inspect = async target => {
    const { stdout } = await executeCommand('/usr/bin/findmnt', ['--json', '--target', target, '--output', 'UUID,TARGET,FSTYPE'], { timeout: 5000, maxBuffer: 16384 });
    return JSON.parse(stdout).filesystems?.[0];
  };
  // ProtectSystem=strict + ReadWritePaths creates a service-local bind mount
  // at the export root. Verify /data independently before accepting that view.
  const dataMount = await inspect('/data');
  const exportMount = await inspect(config.root);
  const expectedFilesystem = mount => mount?.uuid === config.mountUuid && mount?.fstype === 'ext4';
  if (!expectedFilesystem(dataMount) || dataMount.target !== '/data' ||
      !expectedFilesystem(exportMount) || !['/data', config.root].includes(exportMount.target)) {
    throw new Error('export_mount_unavailable');
  }
  if (await fs.realpath(config.root) !== config.root) throw new Error('export_root_symlink');
  return true;
}
export async function preflight(config, neededBytes, storage = fs, checkMount = verifyMount) {
  await checkMount(config);
  const stat = await storage.statfs(config.root, { bigint: true });
  const available = stat.bavail * stat.bsize;
  if (!Number.isSafeInteger(neededBytes) || neededBytes < 0 ||
      available < BigInt(neededBytes) + BigInt(config.reserveBytes)) throw new Error('insufficient_disk');
}
export async function authorizeStorage(config, relative) {
  await verifyMount(config);
  return assertNoSymlinks(config.root, relative);
}
```


## export-service/src/worker.js → /opt/export-service/src/worker.js

Source: [export-service/src/worker.js](../export-service/src/worker.js). SHA-256 of this included code: `862dfe726f4b3fad858581b6c9c4e85e8c699999e06181e78cc559b075a02403`.

```javascript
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
import { writeProcessingManifest } from './manifests.js';
import { TestPdfRenderer } from './test-pdf.js';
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
  let locked = false, pdfRenderer = null, pdfWarnings = false;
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
    if (repo.redis) await repo.redis.set(`export-progress:${id}`, JSON.stringify({ phase: 'downloading',
      started: Date.now(), baseline: Number(job.downloaded_count) + Number(job.failed_count) }), 'EX', config.ttlHours * 3600)
      .catch(() => {});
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
    await bounded(repo.files(id), job.dataset_key === 'test_series' ? 1 : config.concurrency, async file => {
      if (file.status === 'failed') return;
      if (file.metadata?.pdf_test && file.metadata.pdf_warnings?.length) pdfWarnings = true;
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
        if (file.metadata?.pdf_test) {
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
          pdfWarnings ||= rendered.warnings.length > 0;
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
    const expiry = new Date(Date.now() + config.ttlHours * 3600000);
    await repo.db.query(`UPDATE export_parts SET expires_at=$2 WHERE export_id=$1`, [id, expiry]);
    await repo.db.query(`UPDATE export_jobs SET status=$2,completed_at=now(),updated_at=now(),expires_at=$3,error_code=NULL WHERE id=$1`,
      [id, (Number(job.failed_count) || pdfWarnings) ? 'completed_with_warnings' : 'completed', expiry]);
    log?.info({ event: 'export_completed', exportId: id,
      status: (Number(job.failed_count) || pdfWarnings) ? 'completed_with_warnings' : 'completed' }, 'Export completed');
  } finally {
    await pdfRenderer?.close();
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
```


## export-service/scripts/acceptance.js → /opt/export-service/scripts/acceptance.js

Source: [export-service/scripts/acceptance.js](../export-service/scripts/acceptance.js). SHA-256 of this included code: `cfecec17cf3d967338c1aae62057bf828d89010c6fba98bd3c11ec5b4f0af066`.

```javascript
// Opt-in staging acceptance: creates a small synthetic Users export, never deletes storage.
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { signature } from '../src/auth.js';
if (process.env.EXPORT_STAGING_ACCEPTANCE !== 'yes') throw new Error('Set EXPORT_STAGING_ACCEPTANCE=yes on a staging server');
const base = process.env.EXPORT_ACCEPTANCE_INTERNAL_URL || 'http://127.0.0.1:3100';
const publicUrl = process.env.PUBLIC_URL;
if (!publicUrl || !process.env.INTERNAL_TOKEN || !process.env.HMAC_SECRET) throw new Error('Load staging service environment');
const context = { client_id: 9999001, requester_id: 1, requester_name: 'Staging acceptance', requester_access_level: 5 };
async function call(path, body, requestId = randomUUID(), expected = 200) {
  const raw = JSON.stringify(body), timestamp = new Date().toISOString(), nonce = randomUUID();
  const response = await fetch(base + path, { method: 'POST', body: raw, signal: AbortSignal.timeout(60000), headers: {
    'content-type': 'application/json', authorization: 'Bearer ' + process.env.INTERNAL_TOKEN,
    'x-request-id': requestId, 'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(process.env.HMAC_SECRET, timestamp, nonce, Buffer.from(raw)) } });
  assert.equal(response.status, expected, `Unexpected status on ${path}`);
  return response.json();
}
const requestId = randomUUID();
const manifest = { ...context, request_id: requestId, requested_at: new Date().toISOString(),
  dataset_key: 'users', dataset_label: 'Users', files: [] };
const first = await call('/internal/exports/create', manifest, requestId);
if (!first.created) throw new Error('Staging test tenant already has an active job; wait before running again');
const exportId = first.job.id;
assert.equal((await call('/internal/exports/create', manifest, requestId)).job.id, exportId);
const otherId = randomUUID();
assert.equal((await call('/internal/exports/create', { ...manifest, request_id: otherId }, otherId)).created, false);
for (let sequence = 0; sequence < 10; sequence++) {
  const artifact = Buffer.from(JSON.stringify({ id: sequence, text: 'x'.repeat(65536) }) + '\n').toString('base64');
  const body = { ...context, sequence, artifact_b64: artifact };
  await call(`/internal/exports/${exportId}/chunks`, body, requestId);
  if (!sequence) await call(`/internal/exports/${exportId}/chunks`, body, requestId);
}
await call(`/internal/exports/${exportId}/finalize`, { ...context, chunk_count: 10 }, requestId);
let job;
for (let poll = 0; poll < 60; poll++) {
  const status = await call('/internal/exports/status', context);
  job = [...status.active_jobs, ...status.previous_exports].find(value => value.id === exportId);
  if (job?.status === 'completed') break;
  if (job?.status === 'failed') throw new Error('Fixture export failed');
  await new Promise(resolve => setTimeout(resolve, 2000));
}
assert.equal(job?.status, 'completed');
const partId = job.parts[0].id;
await call(`/internal/exports/${exportId}/download-ticket`, { ...context, client_id: 9999002, part_id: partId }, randomUUID(), 404);
const { ticket } = await call(`/internal/exports/${exportId}/download-ticket`, { ...context, part_id: partId });
const url = publicUrl + '/api/v1/download/' + ticket;
const head = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30000) });
assert.equal(head.status, 200); assert.equal(head.headers.get('accept-ranges'), 'bytes');
const range = await fetch(url, { headers: { Range: 'bytes=0-1023' }, signal: AbortSignal.timeout(30000) });
assert.equal(range.status, 206); assert.match(range.headers.get('content-range'), /^bytes 0-1023\//);
assert.equal((await range.arrayBuffer()).byteLength, 1024);
const blocked = await fetch(publicUrl + `/__protected_exports/${context.client_id}/${exportId}/parts/part.zip`);
assert.equal(blocked.status, 404);
console.log(`Acceptance passed for export ${exportId}: ten files, idempotency, tenant rejection, ticket, HEAD, Range/206, protected path.`);
```


## export-service/scripts/migrate.js → /opt/export-service/scripts/migrate.js

Source: [export-service/scripts/migrate.js](../export-service/scripts/migrate.js). SHA-256 of this included code: `5ec408fc01b181845d72280edd619ddcd0eadde3c787259700f3c8c84d23f624`.

```javascript
import fs from 'node:fs/promises';
import { createDb } from '../src/db.js';
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must reference the independent export database');
const db = createDb({ databaseUrl });
try {
  // Operator invokes once on a new database; never run implicitly on API startup.
  await db.query(await fs.readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'));
  console.log('Export database migration 001 applied');
} finally { await db.end(); }
```


## export-service/scripts/reassemble.py → /opt/export-service/scripts/reassemble.py

Source: [export-service/scripts/reassemble.py](../export-service/scripts/reassemble.py). SHA-256 of this included code: `ea90c13970d6393262fc91fede0c520a18bcb068b4c0002918d731e3648aeaec`.

```python
"""Run on extracted ZIP parts. Group segments/fragments by their logical exported name."""
import argparse
from pathlib import Path
import re
import shutil

parser = argparse.ArgumentParser()
parser.add_argument('extracted_directory', type=Path)
args = parser.parse_args()
root = args.extracted_directory.resolve(strict=True)
groups = {}
for file in root.rglob('*'):
    if not file.is_file() or file.is_symlink():
        continue
    media = re.match(r'^(.*)\.segment-(\d+)$', file.name)
    structured = re.match(r'^[0-9a-f-]{36}-(.*\.ndjson)\.fragment-(\d+)$', file.name)
    match = media or structured
    if match:
        target = file.parent / match.group(1)
        groups.setdefault(target, []).append((int(match.group(2)), file))
for target, pieces in groups.items():
    if target.exists():
        raise RuntimeError('Output already exists: ' + str(target))
    ordered = sorted(pieces)
    if [number for number, _ in ordered] != list(range(1, len(ordered) + 1)):
        raise RuntimeError('Missing or duplicate segment: ' + str(target))
    with target.open('xb') as output:
        for _, file in ordered:
            with file.open('rb') as source:
                shutil.copyfileobj(source, output, 1024 * 1024)
    print(target)
```


## export-service/migrations/001_initial.sql → /opt/export-service/migrations/001_initial.sql

Source: [export-service/migrations/001_initial.sql](../export-service/migrations/001_initial.sql). SHA-256 of this included code: `d897f92a3282bed8b7c69213ddb4b4e3db2360140b242d7fa10850615873b210`.

```sql
-- Execute ONLY against the separate export database. Never against Shaman.
BEGIN;
CREATE TABLE export_jobs (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL UNIQUE,
  client_id bigint NOT NULL CHECK (client_id >= 0),
  requester_id bigint NOT NULL CHECK (requester_id > 0),
  requester_name text NOT NULL,
  requester_access_level integer NOT NULL CHECK (requester_access_level BETWEEN 0 AND 5),
  dataset_key text NOT NULL CHECK (dataset_key IN ('users','video_courses','live_classes','e_library','test_series')),
  dataset_label text NOT NULL,
  status text NOT NULL DEFAULT 'manifest_building' CHECK (status IN ('manifest_building','queued','downloading','packaging','completed','completed_with_warnings','failed','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  requested_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz NOT NULL,
  file_count bigint NOT NULL DEFAULT 0,
  downloaded_count bigint NOT NULL DEFAULT 0,
  failed_count bigint NOT NULL DEFAULT 0,
  total_bytes bigint NOT NULL DEFAULT 0,
  downloaded_bytes bigint NOT NULL DEFAULT 0,
  chunk_count integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  error_code text,
  cleanup_at timestamptz,
  UNIQUE(id,client_id)
);
CREATE UNIQUE INDEX export_one_active_client ON export_jobs(client_id)
  WHERE status IN ('manifest_building','queued','downloading','packaging');
CREATE INDEX export_jobs_history ON export_jobs(client_id,created_at DESC);
CREATE INDEX export_jobs_expiry ON export_jobs(expires_at) WHERE cleanup_at IS NULL;
CREATE TABLE export_files (
  id uuid PRIMARY KEY,
  export_id uuid NOT NULL,
  client_id bigint NOT NULL,
  source_file_id text NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('dropbox','artifact')),
  course_id bigint,
  course_name text,
  folder_path jsonb NOT NULL,
  file_name text NOT NULL,
  dropbox_file_path text,
  dropbox_file_id text,
  file_size bigint NOT NULL CHECK (file_size >= 0),
  metadata jsonb NOT NULL DEFAULT '{}',
  artifact bytea,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','failed')),
  local_path text,
  attempts integer NOT NULL DEFAULT 0,
  error_code text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(export_id,client_id) REFERENCES export_jobs(id,client_id) ON DELETE CASCADE,
  UNIQUE(export_id,source_file_id)
);
CREATE INDEX export_files_progress ON export_files(export_id,status,id);
CREATE TABLE export_parts (
  id uuid PRIMARY KEY,
  export_id uuid NOT NULL,
  client_id bigint NOT NULL,
  part_number integer NOT NULL CHECK (part_number > 0),
  status text NOT NULL DEFAULT 'building' CHECK (status IN ('building','ready','expired')),
  filename text NOT NULL,
  relative_path text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  sha256 text,
  expires_at timestamptz NOT NULL,
  FOREIGN KEY(export_id,client_id) REFERENCES export_jobs(id,client_id) ON DELETE CASCADE,
  UNIQUE(export_id,part_number)
);
-- Idempotent transfer receipts, atomically committed alongside their files.
CREATE TABLE export_chunks (
  export_id uuid NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
  sequence integer NOT NULL CHECK (sequence >= 0),
  sha256 text NOT NULL,
  PRIMARY KEY(export_id,sequence)
);
COMMIT;
```


## export-service/systemd/export-api.service → /opt/export-service/systemd/export-api.service

Source: [export-service/systemd/export-api.service](../export-service/systemd/export-api.service). SHA-256 of this included code: `19c1a6d022fc3ffad26de20131b6920e35a0d88084624e9d28f1969667c6fabe`.

```ini
[Unit]
Description=Shaman export HTTP API
After=network-online.target postgresql.service redis-server.service
Wants=network-online.target
RequiresMountsFor=/data/exports

[Service]
Type=simple
User=exportsrv
Group=export-download
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export.env
ExecStart=/opt/node/bin/node src/server.js
Restart=on-failure
RestartSec=5
TimeoutStopSec=60
UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
CapabilityBoundingSet=
ReadWritePaths=/data/exports /var/log/export-service
LimitNOFILE=65536
MemoryMax=2G
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```


## export-service/systemd/export-cleanup.service → /opt/export-service/systemd/export-cleanup.service

Source: [export-service/systemd/export-cleanup.service](../export-service/systemd/export-cleanup.service). SHA-256 of this included code: `f406b7aced3e45b8320c7f512452a6cd1df544583ebbf426cb8765a323f9408f`.

```ini
[Unit]
Description=Remove expired Shaman exports from verified export volume
After=postgresql.service
RequiresMountsFor=/data/exports

[Service]
Type=oneshot
User=exportsrv
Group=export-download
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export.env
ExecStart=/opt/node/bin/node src/cleanup.js
UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
CapabilityBoundingSet=
ReadWritePaths=/data/exports /var/log/export-service
MemoryMax=512M
StandardOutput=journal
StandardError=journal
```


## export-service/systemd/export-cleanup.timer → /opt/export-service/systemd/export-cleanup.timer

Source: [export-service/systemd/export-cleanup.timer](../export-service/systemd/export-cleanup.timer). SHA-256 of this included code: `3e75bd0f7522cd6c14b039b8e5b7206010171bce4549d373cff1449d73a787b7`.

```ini
[Unit]
Description=Periodic expired export cleanup

[Timer]
OnBootSec=5min
OnUnitActiveSec=15min
RandomizedDelaySec=60
Persistent=true
Unit=export-cleanup.service

[Install]
WantedBy=timers.target
```


## export-service/systemd/export-worker.service → /opt/export-service/systemd/export-worker.service

Source: [export-service/systemd/export-worker.service](../export-service/systemd/export-worker.service). SHA-256 of this included code: `7fb9510c41871674faf5cc617b2d4b5621203340c98c46153810ac821c41cd5b`.

```ini
[Unit]
Description=Shaman export queue worker
After=network-online.target postgresql.service redis-server.service
Wants=network-online.target
RequiresMountsFor=/data/exports

[Service]
Type=simple
User=exportsrv
Group=export-download
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export.env
ExecStart=/opt/node/bin/node src/worker.js
Restart=on-failure
RestartSec=10
TimeoutStopSec=300
KillSignal=SIGTERM
UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
CapabilityBoundingSet=
ReadWritePaths=/data/exports /var/log/export-service
LimitNOFILE=65536
MemoryMax=2G
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```


## export-service/nginx/export-service.conf → /opt/export-service/nginx/export-service.conf

Source: [export-service/nginx/export-service.conf](../export-service/nginx/export-service.conf). SHA-256 of this included code: `76b1d4cf5d8e65bef45818106eb62b1096ede906742d4cb35336a558b17b9241`.

```nginx
# Included inside nginx's http context. Replace domain, TLS paths, and Tornado IP.
limit_req_zone $binary_remote_addr zone=export_downloads:10m rate=10r/s;
limit_conn_zone $binary_remote_addr zone=export_connections:10m;

server {
    listen 80;
    server_name exports.example.com;
    location /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl;
    server_name exports.example.com;
    ssl_certificate /etc/letsencrypt/live/exports.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/exports.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    server_tokens off;
    client_max_body_size 1m;
    client_body_timeout 30s;
    keepalive_timeout 30s;
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options nosniff always;

    # Example fixed WireGuard address for Tornado. Replace with actual /32 or approved CIDR.
    location /internal/ {
        allow 10.66.0.2/32;
        deny all;
        limit_except POST { deny all; }
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_connect_timeout 5s;
        proxy_read_timeout 50s;
        proxy_send_timeout 50s;
        proxy_request_buffering on;
        proxy_buffering off;
        access_log off;
    }

    location /api/v1/download/ {
        limit_req zone=export_downloads burst=20 nodelay;
        limit_conn export_connections 10;
        limit_except GET { deny all; }
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_connect_timeout 5s;
        proxy_read_timeout 30s;
        proxy_buffering off;
        proxy_no_cache 1;
        proxy_cache_bypass 1;
        add_header Referrer-Policy no-referrer always;
        # Ticket is a bearer credential in the path: suppress access AND error URI logging.
        access_log off;
        error_log /dev/null;
    }

    location /__protected_exports/ {
        internal;
        alias /data/exports/;
        disable_symlinks on from=/data/exports;
        sendfile on;
        aio threads;
        tcp_nopush on;
        default_type application/octet-stream;
        # Nginx's static-file range filter supplies Accept-Ranges automatically.
        add_header Cache-Control "private, no-store" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Referrer-Policy no-referrer always;
        access_log off;
        error_log /dev/null;
    }

    # Probe locally on 127.0.0.1:3100; public health/status/storage routes are closed.
    location / { return 404; }
}
```


## export-service/test/api.test.js → /opt/export-service/test/api.test.js

Source: [export-service/test/api.test.js](../export-service/test/api.test.js). SHA-256 of this included code: `e47cdb92c40523411e7c6a3fd19a72dea9e4bdfa4ef9c6e5d3dbd72e76892337`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { buildApp } from '../src/app.js';
import { signature, HttpError } from '../src/auth.js';
const settings = { internalToken: 'a'.repeat(32), hmacSecret: 'b'.repeat(32), ticketSecret: 'c'.repeat(32),
  previousTokens: [], previousHmac: [], previousTickets: [], ticketTtl: 120, bodyLimit: 1048576 };
function headers(raw) {
  const timestamp = new Date().toISOString(), nonce = randomUUID();
  return { authorization: 'Bearer ' + settings.internalToken, 'content-type': 'application/json',
    'x-request-id': randomUUID(), 'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(settings.hmacSecret, timestamp, nonce, Buffer.from(raw)) };
}
test('real Fastify auth/parser/ticket flow rejects cross-tenant parts and expires tickets', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-api-'));
  const exportId = randomUUID(), partId = randomUUID(), filename = path.join(root, 'part.zip');
  await fs.writeFile(filename, 'zip');
  const nonces = new Set();
  const redis = { async set(key) { if (nonces.has(key)) return null; nonces.add(key); return 'OK'; },
    async incr() { return 1; }, async expire() {}, async ping() { return 'PONG'; }, async get() { return String(Date.now()); } };
  const part = { id: partId, export_id: exportId, relative_path: `123/${exportId}/parts/part.zip`, filename: 'part.zip', size_bytes: 3 };
  const app = buildApp({ config: settings, log: pino({ enabled: false }), redis,
    db: { async query() { return { rows: [] }; } }, queue: {}, mount: async () => true,
    storage: async () => filename,
    repo: { async status(client) { return { client }; }, async authorizedPart(client, exp, p) {
      if (client !== 123 || exp !== exportId || p !== partId) throw new HttpError(404, 'part_unavailable');
      return part;
    } } });
  try {
    const valid = { client_id: 123, requester_id: 456, requester_access_level: 5, part_id: partId };
    let raw = JSON.stringify(valid), signed = headers(raw);
    const url = `/internal/exports/${exportId}/download-ticket`;
    const response = await app.inject({ method: 'POST', url, payload: raw, headers: signed });
    assert.equal(response.statusCode, 200);
    const ticket = response.json().ticket;
    const download = await app.inject({ method: 'GET', url: '/api/v1/download/' + ticket });
    assert.equal(download.statusCode, 200);
    assert.equal(download.headers['x-accel-redirect'], '/__protected_exports/' + part.relative_path);
    assert.match(download.headers['content-disposition'], /attachment/);
    assert.equal((await app.inject({ method: 'HEAD', url: '/api/v1/download/' + ticket })).statusCode, 200);
    assert.equal((await app.inject({ method: 'POST', url, payload: raw, headers: signed })).statusCode, 409);
    raw = JSON.stringify({ ...valid, client_id: 999 });
    assert.equal((await app.inject({ method: 'POST', url, payload: raw, headers: headers(raw) })).statusCode, 404);
    raw = '{"client_id":123,"__proto__":{}}';
    assert.equal((await app.inject({ method: 'POST', url, payload: raw, headers: headers(raw) })).statusCode, 400);
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/download/' + ticket + 'tampered' })).statusCode, 403);
    assert.equal((await app.inject({ method: 'GET', url: '/__protected_exports/' + part.relative_path })).statusCode, 404);
    assert.equal((await app.inject({ method: 'POST', url: '/internal/exports/status', payload: '{}', headers: { 'content-type': 'application/json' } })).statusCode, 401);
  } finally { await app.close(); await fs.rm(root, { recursive: true, force: true }); }
});
```


## export-service/test/integration/repository.test.js → /opt/export-service/test/integration/repository.test.js

Source: [export-service/test/integration/repository.test.js](../export-service/test/integration/repository.test.js). SHA-256 of this included code: `1a18e6ea998be696daa579d77404ccc4b69a3508cf562a185258da454f27104f`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import pg from 'pg';
import { Repositories } from '../../src/repositories.js';
const databaseUrl = process.env.EXPORT_TEST_DATABASE_URL;
test('real PostgreSQL: migration, duplicate tabs, request/chunk idempotency, ownership and expiry',
  { skip: !databaseUrl ? 'Set EXPORT_TEST_DATABASE_URL to a disposable database ending in _export_test' : false }, async () => {
  if (!new URL(databaseUrl).pathname.endsWith('_export_test')) throw new Error('Refusing a non-test database');
  const schema = 'export_test_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString: databaseUrl });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const db = new pg.Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}`, max: 5 });
  const config = { maxFiles: 1000, maxSourceBytes: 10485760, artifactLimit: 131072, ttlHours: 72 };
  const repo = new Repositories(db, config), requestId = randomUUID();
  const context = { client_id: 123, requester_id: 456, requester_name: 'Test Admin', requester_access_level: 5 };
  const manifest = { ...context, request_id: requestId, requested_at: new Date().toISOString(),
    dataset_key: 'users', dataset_label: 'Users', files: [] };
  try {
    await db.query(await fs.readFile(new URL('../../migrations/001_initial.sql', import.meta.url), 'utf8'));
    const responses = await Promise.all([repo.create(manifest, requestId), repo.create(manifest, requestId)]);
    const first = responses[0];
    assert.equal(responses[1].job.id, first.job.id);
    assert.equal(first.created, true);
    assert.equal((await repo.create(manifest, requestId)).job.id, first.job.id);
    const duplicateId = randomUUID();
    assert.equal((await repo.create({ ...manifest, request_id: duplicateId }, duplicateId)).created, false);
    const jobs = (await db.query('SELECT count(*) FROM export_jobs')).rows[0]; assert.equal(Number(jobs.count), 1);
    const competing = await Promise.all([randomUUID(), randomUUID()].map(otherId =>
      repo.create({ ...manifest, client_id: 124, request_id: otherId }, otherId)));
    assert.equal(competing.filter(result => result.created).length, 1);
    const chunk = { ...context, sequence: 0, artifact_b64: Buffer.from('{"id":1}\n').toString('base64') };
    const raw = Buffer.from(JSON.stringify(chunk));
    await repo.chunk(first.job.id, chunk, requestId, raw);
    await repo.chunk(first.job.id, chunk, requestId, raw);
    await assert.rejects(repo.chunk(first.job.id, chunk, requestId, Buffer.from('{}')), { code: 'chunk_conflict' });
    await assert.rejects(repo.chunk(first.job.id, { ...chunk, client_id: 999 }, requestId, raw), { code: 'not_found' });
    await repo.finalize(first.job.id, { ...context, chunk_count: 1 }, requestId);
    await repo.finalize(first.job.id, { ...context, chunk_count: 1 }, requestId);
    const partId = randomUUID();
    await db.query(`UPDATE export_jobs SET status='completed' WHERE id=$1`, [first.job.id]);
    await db.query(`INSERT INTO export_parts(id,export_id,client_id,part_number,status,filename,relative_path,expires_at)
      VALUES($1,$2,123,1,'ready','part.zip','123/part.zip',now()+interval '1 hour')`, [partId, first.job.id]);
    assert.equal((await repo.authorizedPart(123, first.job.id, partId)).id, partId);
    await assert.rejects(repo.authorizedPart(999, first.job.id, partId), { code: 'part_unavailable' });
    await db.query("UPDATE export_parts SET expires_at=now()-interval '1 second' WHERE id=$1", [partId]);
    await assert.rejects(repo.authorizedPart(123, first.job.id, partId), { code: 'part_unavailable' });
    assert.equal((await repo.status(999)).previous_exports.length, 0);
  } finally {
    await db.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end();
  }
});
```


## export-service/test/packaging.test.js → /opt/export-service/test/packaging.test.js

Source: [export-service/test/packaging.test.js](../export-service/test/packaging.test.js). SHA-256 of this included code: `a1ab4feeba491b56443c383c10dfb6d5d490e7e0bcf3ebf57c23031c51f214b4`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { packageFiles } from '../src/packaging.js';
const execute = promisify(execFile);
test('actual ZIP64 archives split oversized media and preserve duplicate filenames', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-zip-'));
  const id = randomUUID(), directory = `123/${id}`;
  await fs.mkdir(path.join(root, directory, 'files'), { recursive: true });
  await fs.mkdir(path.join(root, directory, 'parts'));
  const files = [];
  for (const size of [12582912, 10, 10]) {
    const fileId = randomUUID(), localPath = `${directory}/files/${fileId}`;
    const handle = await fs.open(path.join(root, localPath), 'w');
    await handle.truncate(size); await handle.close();
    files.push({ id: fileId, file_size: size, folder_path: ['Courses', 'Same Name'], file_name: 'Same.mp4',
      local_path: localPath, source_file_id: fileId, course_id: 1 });
  }
  const records = [];
  const repo = { db: { async query(sql, args) {
    if (sql.startsWith('INSERT INTO export_parts')) { records.push({ id: args[0], relative: args[5] }); return { rows: [{ id: args[0] }] }; }
    return { rows: [] };
  } }, async *files() { yield* files; } };
  try {
    const count = await packageFiles({ root, maxPartBytes: 10485760 }, repo,
      { id, client_id: 123, dataset_key: 'video_courses', created_at: new Date(), expires_at: new Date(Date.now() + 3600000) },
      { mount: async () => true, disk: async () => true });
    assert.equal(count, 2);
    for (const part of records) {
      assert.ok((await fs.stat(path.join(root, part.relative))).size <= 10485760);
      const bytes = await fs.readFile(path.join(root, part.relative));
      assert.ok(bytes.includes(Buffer.from([0x50, 0x4b, 0x06, 0x06])), 'ZIP64 end record');
    }
    const { stdout } = await execute(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-c',
      'import sys,zipfile,json; zips=[zipfile.ZipFile(p) for p in sys.argv[1:]]; assert all(z.testzip() is None for z in zips); names=[n for z in zips for n in z.namelist() if n.startswith("Courses/")]; assert len(names)==len(set(names)); print(json.dumps(names))',
      ...records.map(p => path.join(root, p.relative))]);
    const names = JSON.parse(stdout);
    assert.equal(names.length, 4); assert.equal(names.filter(n => n.includes('.segment-')).length, 2);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
```


## export-service/test/security.test.js → /opt/export-service/test/security.test.js

Source: [export-service/test/security.test.js](../export-service/test/security.test.js). SHA-256 of this included code: `2ab48bc1eae886180e452c8f13c38c0d2a140de437cb37a1493ebb4b8100f509`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { authenticate, signature, signTicket, verifyTicket, identity } from '../src/auth.js';
import { resolveWithin, jobRelative, safeName } from '../src/paths.js';
import { validateFile } from '../src/repositories.js';
import { safeErrorCode } from '../src/log.js';
const config = { internalToken: 'a'.repeat(32), hmacSecret: 'b'.repeat(32), ticketSecret: 'c'.repeat(32),
  previousTokens: [], previousHmac: [], previousTickets: [], ticketTtl: 120 };
function redisStore() {
  const used = new Set();
  return { async set(key, value, ex, seconds, nx) { assert.equal(ex, 'EX'); assert.equal(seconds, 300); assert.equal(nx, 'NX');
    if (used.has(key)) return null; used.add(key); return 'OK'; } };
}
function signed(body = Buffer.from('{"client_id":123}'), settings = config, time = Date.now()) {
  const timestamp = new Date(time).toISOString(), nonce = randomUUID();
  return { rawBody: body, headers: { authorization: `Bearer ${settings.internalToken}`,
    'x-request-id': randomUUID(), 'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(settings.hmacSecret, timestamp, nonce, body) } };
}

test('worker diagnostics retain safe codes without exposing exception text or paths', () => {
  assert.equal(safeErrorCode({ code: 'EPERM', message: 'mkdir /private/path' }), 'EPERM');
  assert.equal(safeErrorCode({ code: '42P01', message: 'private SQL data' }), '42P01');
  assert.equal(safeErrorCode(new Error('insufficient_disk')), 'insufficient_disk');
  assert.equal(safeErrorCode(new Error('https://host/download/PRIVATE_TICKET')), 'operation_failed');
  assert.equal(safeErrorCode({ code: 'private/token' }), 'operation_failed');
});
test('valid signature is accepted once; Redis replay guard rejects reuse', async () => {
  const redis = redisStore(), request = signed();
  await authenticate(request, config, redis);
  await assert.rejects(authenticate(request, config, redis), { code: 'replayed_signature' });
});
test('body tampering, wrong bearer, old/future timestamps and non-UUID nonce are rejected', async () => {
  for (const alter of [r => { r.rawBody = Buffer.from('{}'); }, r => { r.headers.authorization = 'Bearer wrong'; },
    r => { r.headers['x-internal-export-nonce'] = 'bad'; }]) {
    const request = signed(); alter(request);
    await assert.rejects(authenticate(request, config, redisStore()));
  }
  for (const delta of [-301000, 301000]) await assert.rejects(authenticate(signed(undefined, config, Date.now() + delta), config, redisStore()));
});
test('current and previous independent bearer/HMAC keys support rotation', async () => {
  const old = { ...config, internalToken: 'd'.repeat(32), hmacSecret: 'e'.repeat(32) };
  await authenticate(signed(undefined, old), { ...config, previousTokens: [old.internalToken], previousHmac: [old.hmacSecret] }, redisStore());
});
test('tickets bind tenant, export, part, TTL and signature; previous ticket key works', () => {
  const exportId = randomUUID(), partId = randomUUID(), now = Date.now();
  const ticket = signTicket(config, 123, exportId, partId, now);
  assert.deepEqual({ ...verifyTicket(config, ticket, now), jti: null }, {
    v: 1, c: 123, e: exportId, p: partId, exp: Math.floor(now / 1000) + 120, jti: null });
  assert.throws(() => verifyTicket(config, ticket + 'x', now));
  assert.throws(() => verifyTicket(config, ticket, now + 121000));
  const old = { ...config, ticketSecret: 'f'.repeat(32) };
  assert.equal(verifyTicket({ ...config, previousTickets: [old.ticketSecret] }, signTicket(old, 123, exportId, partId, now), now).c, 123);
});
test('only explicit export roles and safe server tenant integers are accepted', () => {
  for (const role of [6, 7, 8, 9, 10, 11, 12]) assert.throws(() => identity({ client_id: 123, requester_id: 4, requester_access_level: role }));
  assert.throws(() => identity({ client_id: '123', requester_id: 4, requester_access_level: 5 }));
  assert.equal(identity({ client_id: 123, requester_id: 4, requester_access_level: 5 }), 123);
});
test('traversal, Windows paths and unsafe names cannot escape the root', () => {
  for (const relative of ['../x', '/etc/passwd', 'tenant/../x', 'a\\b', 'a//b', 'a/./b', 'a/\0b']) assert.throws(() => resolveWithin('/data/exports', relative));
  assert.throws(() => jobRelative(123, '../x'));
  assert.equal(safeName('../bad/name'), '_bad_name');
});
test('manifest rejects malformed Dropbox paths, IDs, byte sizes and folder arrays', () => {
  const good = { source_file_id: '1', file_name: 'file.mp4', folder_path: ['Video Courses'],
    dropbox_file_path: '/live/file.mp4', dropbox_file_id: 'id:abc123', file_size: 4 };
  validateFile(good);
  const { dropbox_file_id, ...pathOnly } = good;
  validateFile(pathOnly);
  validateFile({ ...pathOnly, dropbox_file_id: null });
  for (const extra of [{ dropbox_file_path: '/live/../secret' }, { dropbox_file_id: 'url' },
    { file_size: 1.5 }, { folder_path: 'name' }]) assert.throws(() => validateFile({ ...good, ...extra }));
});
```


## export-service/test/storage-streaming.test.js → /opt/export-service/test/storage-streaming.test.js

Source: [export-service/test/storage-streaming.test.js](../export-service/test/storage-streaming.test.js). SHA-256 of this included code: `3fcd6d1bafeff83582239b06da56a59b1196eade050b4f9e8640c85f7b709b29`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { verifyMount, preflight } from '../src/storage.js';
import { makeDirectories } from '../src/paths.js';
import { streamToFile, retry, SourceError, retryDelay } from '../src/dropbox.js';
import { bounded } from '../src/worker.js';
import { sliceLength, PART_OVERHEAD, ENTRY_OVERHEAD } from '../src/packaging.js';
test('mount verifier refuses wrong UUID, root-disk fallback and unexpected filesystem', async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-mount-')));
  try {
    const config = { root, mountUuid: 'configured-uuid' };
    const runner = data => async () => ({ stdout: JSON.stringify({ filesystems: [data] }) });
    await verifyMount(config, runner({ uuid: 'configured-uuid', target: '/data', fstype: 'ext4' }));
    for (const entry of [{ uuid: 'wrong', target: '/data', fstype: 'ext4' },
      { uuid: 'configured-uuid', target: '/', fstype: 'ext4' }, { uuid: 'configured-uuid', target: '/data', fstype: 'tmpfs' }]) {
      await assert.rejects(verifyMount(config, runner(entry)), /export_mount_unavailable/);
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('mount verifier accepts the systemd bind view only with a verified /data filesystem', async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-bind-mount-')));
  try {
    const config = { root, mountUuid: 'configured-uuid' };
    const data = { uuid: config.mountUuid, target: '/data', fstype: 'ext4' };
    const bind = { ...data, target: root };
    const runner = (parent, child) => async (command, args) => ({
      stdout: JSON.stringify({ filesystems: [args[2] === '/data' ? parent : child] })
    });
    await verifyMount(config, runner(data, bind));
    for (const [parent, child] of [
      [{ ...data, target: '/' }, bind],
      [{ ...data, uuid: 'wrong' }, bind],
      [{ ...data, fstype: 'tmpfs' }, bind],
      [data, { ...bind, uuid: 'wrong' }],
      [data, { ...bind, fstype: 'tmpfs' }],
      [data, { ...bind, target: '/unexpected' }],
      [null, bind], [data, null]
    ]) {
      await assert.rejects(verifyMount(config, runner(parent, child)), /export_mount_unavailable/);
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('directory creation works when explicit SUID/SGID modes are rejected', async t => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-dir-sandbox-')));
  const mkdir = fs.mkdir.bind(fs);
  const sandbox = t.mock.method(fs, 'mkdir', async (target, options) => {
    if ((options?.mode || 0) & 0o6000) throw Object.assign(new Error('operation not permitted'), { code: 'EPERM' });
    return mkdir(target, options);
  });
  try {
    const directory = await makeDirectories(root, '9999001/job/files');
    assert.equal(directory, path.join(root, '9999001/job/files'));
    assert.equal((await fs.stat(directory)).isDirectory(), true);
    assert.equal(await makeDirectories(root, '9999001/job/files'), directory);
    await fs.writeFile(path.join(root, 'not-a-directory'), 'x');
    await assert.rejects(makeDirectories(root, 'not-a-directory/child'), /unsafe_directory/);
  } finally {
    sandbox.mock.restore();
    await fs.rm(root, { recursive: true, force: true });
  }
});
test('disk reserve uses exact integer arithmetic and refuses insufficient space', async () => {
  const stat = { statfs: async () => ({ bavail: 100n, bsize: 4096n }) };
  const check = async () => true;
  await preflight({ root: '/data/exports', reserveBytes: 4096 }, 400000, stat, check);
  await assert.rejects(preflight({ root: '/data/exports', reserveBytes: 4096 }, 409600, stat, check), /insufficient_disk/);
});
for (const count of [1, 10]) test(`streams ${count} files, verifies bytes and atomically renames`, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-stream-'));
  try {
    for (let index = 0; index < count; index++) {
      const destination = path.join(root, String(index));
      const bytes = Buffer.from('payload-' + index);
      await streamToFile(Readable.from([bytes]), bytes.length, destination + '.part', destination);
      assert.deepEqual(await fs.readFile(destination), bytes);
      await assert.rejects(fs.stat(destination + '.part'), { code: 'ENOENT' });
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('large stream uses bounded 64 KiB chunks without materializing the file', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-large-'));
  try {
    const chunk = Buffer.alloc(65536, 42), count = 1024, size = chunk.length * count;
    async function* content() { for (let i = 0; i < count; i++) yield chunk; }
    const destination = path.join(root, 'large');
    assert.equal(await streamToFile(Readable.from(content()), size, destination + '.part', destination), size);
    assert.equal((await fs.stat(destination)).size, 67108864);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('truncated/oversized/interrupted downloads leave no final file; restart replaces .part', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-restart-'));
  try {
    const destination = path.join(root, 'file');
    for (const size of [1, 5]) {
      await assert.rejects(streamToFile(Readable.from([Buffer.from('abc')]), size, destination + '.part', destination), /size_mismatch/);
      await assert.rejects(fs.stat(destination), { code: 'ENOENT' });
    }
    async function* crash() { yield Buffer.from('a'); throw new Error('crash'); }
    await assert.rejects(streamToFile(Readable.from(crash()), 3, destination + '.part', destination));
    await fs.writeFile(destination + '.part', 'stale');
    await streamToFile(Readable.from([Buffer.from('abc')]), 3, destination + '.part', destination);
    assert.equal(await fs.readFile(destination, 'utf8'), 'abc');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('Retry-After takes precedence over backoff; missing source never retries', async () => {
  const rate = new SourceError('dropbox_rate_limited', true, 90000);
  assert.equal(retryDelay(rate, 0, () => 0), 90000);
  let calls = 0, delays = [];
  assert.equal(await retry(async () => { if (++calls < 3) throw rate; return 7; }, 5, async delay => delays.push(delay)), 7);
  assert.deepEqual(delays, [90000, 90000]);
  calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new SourceError('dropbox_file_missing'); }));
  assert.equal(calls, 1);
});
test('bounded pool never exceeds configured concurrency, drains before surfacing failure', async () => {
  let running = 0, peak = 0;
  await bounded(Array.from({ length: 10 }, (_, i) => i), 3, async () => {
    running++; peak = Math.max(peak, running);
    await new Promise(resolve => setTimeout(resolve, 5)); running--;
  });
  assert.equal(peak, 3); assert.equal(running, 0);
  await assert.rejects(bounded([1, 2, 3], 2, async i => { if (i === 2) throw new Error('failure'); }), /failure/);
});
test('ZIP planning accounts for ZIP64 metadata and splits files larger than a part', () => {
  const max = 53687091200;
  assert.equal(sliceLength(max + 1, max - PART_OVERHEAD), max - PART_OVERHEAD - ENTRY_OVERHEAD);
  assert.equal(sliceLength(10, 20000), 10);
  assert.equal(sliceLength(10, 1), 0);
});
```


## export-service/package.json → /opt/export-service/package.json

Source: [export-service/package.json](../export-service/package.json). SHA-256 of this included code: `6ea43dd0fb077b908792c06ebb0d5b710f59dfcf4fb19a0412221e18bd8e2344`.

```json
{
  "name": "shaman-export-service",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=24 <25"
  },
  "scripts": {
    "start": "node src/server.js",
    "worker": "node src/worker.js",
    "cleanup": "node src/cleanup.js",
    "test": "node --test test/*.test.js",
    "test:integration": "node --test test/integration/*.test.js",
    "migrate": "node scripts/migrate.js"
  },
  "dependencies": {
    "archiver": "^7.0.1",
    "bullmq": "^5.0.0",
    "cheerio": "1.2.0",
    "dropbox": "^10.34.0",
    "fastify": "^5.12.5",
    "ioredis": "^5.0.0",
    "mathjax-full": "3.2.2",
    "pg": "^8.0.0",
    "pino": "^9.0.0",
    "playwright": "1.64.0",
    "sanitize-html": "2.18.0",
    "undici": "^7.0.0"
  },
  "overrides": {
    "@xmldom/xmldom": "0.9.12"
  }
}
```


## export-service/.env.example → /opt/export-service/.env.example

Source: [export-service/.env.example](../export-service/.env.example). SHA-256 of this included code: `b7388a9a46f5209f70953a2413c6439cb34fd025f158457c2ac5fc22d28d713e`.

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3100
DATABASE_URL=postgresql://exportsrv:REPLACE@127.0.0.1:5443/exports
REDIS_URL=redis://127.0.0.1:6379/2
INTERNAL_TOKEN=REPLACE_WITH_SEPARATE_RANDOM_SECRET_AT_LEAST_32_CHARS
INTERNAL_TOKEN_PREVIOUS=
HMAC_SECRET=REPLACE_WITH_SEPARATE_RANDOM_SECRET_AT_LEAST_32_CHARS
HMAC_SECRET_PREVIOUS=
TICKET_SECRET=REPLACE_WITH_SEPARATE_RANDOM_SECRET_AT_LEAST_32_CHARS
TICKET_SECRET_PREVIOUS=
PUBLIC_URL=https://exports.example.com
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=REPLACE_WITH_VERIFIED_DATA_UUID
MAX_EXPORT_WORKERS=1
DROPBOX_CONCURRENCY=3
MAX_PART_BYTES=53687091200
DISK_RESERVE_BYTES=214748364800
EXPORT_TTL_HOURS=72
TICKET_TTL_SECONDS=120
MAX_MANIFEST_FILES=1000000
MAX_JOB_SOURCE_BYTES=1649267441664
MAX_BODY_BYTES=1048576
MAX_ARTIFACT_CHUNK_BYTES=131072
DROPBOX_APP_KEY=REPLACE
DROPBOX_APP_SECRET=REPLACE
DROPBOX_REFRESH_TOKEN=REPLACE
# Access-token-only alternative. Set a real token to auto-select this mode,
# or set DROPBOX_AUTH_MODE explicitly. Refresh credentials are then ignored.
# DROPBOX_AUTH_MODE=access_token
# DROPBOX_ACCESS_TOKEN=REPLACE
LOG_LEVEL=info
```


## export-service/.gitignore → /opt/export-service/.gitignore

Source: [export-service/.gitignore](../export-service/.gitignore). SHA-256 of this included code: `1d03680c2ac0b08d5014a181eba9a628094385a4f9d693fafe2855d3b419f074`.

```text
node_modules/
.env
coverage/
.npm-cache/
__pycache__/
```


## Replace the demo handler in handlers/wl_admin.py

Source: [handlers/wl_admin.py](../handlers/wl_admin.py). SHA-256 of this included code: `d035ac855915ba8213076d85f7c7ae4afc29fbb0e7248fbf0107351fd9ce0ec7`.

```python
class WLAdminContentExport(BaseHandler):
    """SQL manifest -> one signed upload -> export-server response, in this request."""

    DATASETS = {'users': 'Users', 'video_courses': 'Video Courses',
                'live_classes': 'Live Class Recordings', 'e_library': 'E-Library',
                'test_series': 'Test Series'}
    FEATURES = {'users': (), 'video_courses': ('ft_allow_video_course',),
                'live_classes': ('ft_allow_live_classes', 'ft_allow_live_class_recording'),
                'e_library': ('ft_allow_e_library',), 'test_series': ()}

    MEDIA_QUERIES = {
        'video_courses': """SELECT VC.id AS course_id, VC.course_name AS folder_name,
            CDV.id AS content_id, CDV.video_name AS file_name,
            CDV.dropbox_video_path AS dropbox_file_path,
            CDV.dropbox_video_file_id AS dropbox_file_id, CDV.dropbox_file_size,
            CDV.duration, CDV.study_material, CDV.active, CDV.linked_live_class_schedule_id
            FROM eg_video_courses VC
            INNER JOIN eg_video_course_and_video_mapping CVM ON CVM.course_id=VC.id
            INNER JOIN eg_video_courses_dropbox_videos CDV ON CDV.id=CVM.video_id
            WHERE VC.origin_wl_id=$1
            ORDER BY VC.course_name, CDV.video_name""",
        'live_classes': """SELECT LCC.id AS course_id, LCC.course_name AS folder_name,
            SLC.id AS schedule_id, SLC.lecture_name AS file_name,
            SLC.meeting_scheduled_date, SLC.recording_enabled,
            SLC.dropbox_recorded_video_path AS dropbox_file_path,
            SLC.dropbox_recorded_video_id AS dropbox_file_id, SLC.dropbox_file_size
            FROM eg_live_class_courses LCC
            INNER JOIN eg_zoom_scheduled_live_classes SLC ON SLC.course_id=LCC.id
            WHERE LCC.origin_wl_id=$1
            AND SLC.dropbox_recorded_video_path IS NOT NULL
            AND SLC.dropbox_recorded_video_id IS NOT NULL
            ORDER BY LCC.course_name, SLC.meeting_scheduled_date""",
        'e_library': """SELECT EBC.id AS course_id, EBC.course_name AS folder_name,
            CDEB.id AS content_id, CDEB.ebook_name AS file_name,
            CEBC.parent_name AS parent_folder_name,
            CDEB.dropbox_ebook_path AS dropbox_file_path,
            CDEB.dropbox_ebook_file_id AS dropbox_file_id,
            CDEB.dropbox_file_size, CDEB.active, CEBM.is_free
            FROM eg_ebook_courses EBC
            INNER JOIN eg_ebook_course_and_ebook_mapping CEBM ON CEBM.course_id=EBC.id
            INNER JOIN eg_ebook_courses_dropbox_ebooks CDEB ON CDEB.id=CEBM.ebook_id
            LEFT JOIN eg_ebook_course_classification CEBC ON CEBC.id=CEBM.parent_id
            WHERE EBC.origin_wl_id=$1
            ORDER BY EBC.course_name, CDEB.ebook_name"""
    }

    class ExportError(ValueError):
        pass

    def _context(self):
        client_id, requester_id, role = int(self.eg_hosttable_prefix), int(self.current_user), int(self.access_level)
        if client_id < 0 or requester_id < 1 or role not in (0, 1, 2, 3, 4, 5):
            raise self.ExportError('Export permission denied.')
        return {'client_id': client_id, 'requester_id': requester_id,
                'requester_name': str(self.current_user_name or '')[:255], 'requester_access_level': role}

    async def _allowed_datasets(self, client_id):
        import json
        async with self.settings['pool'].acquire() as connection:
            rows = await connection.fetch('SELECT meta_key FROM eg_whitelabel_client_features WHERE client_id=$1', client_id)
            total = await connection.fetchval("SELECT key_value FROM eg_cached_data_per_portal "
                                             "WHERE origin_wl_id=$1 AND key_name='total_tests'", client_id)
        enabled = {row['meta_key'] for row in rows}
        has_tests = bool(total and sum(json.loads(total).values()) > 0)
        return [key for key in self.DATASETS if all(flag in enabled for flag in self.FEATURES[key])
                and (key != 'test_series' or has_tests)]

    @staticmethod
    def _structured_query(dataset, client_id):
        if dataset == 'users':
            return '''SELECT id AS user_id, user_name, user_email, user_phone,
                      phone_verified, access_level, date_created
                      FROM eg_%d_users ORDER BY id''' % int(client_id), []
        return '''SELECT ET.id AS test_id, ET.test_name, ET.section_id, ET.qdata, ET.answer,
            ET.sect_data, ET.sol_passage, ETM.custom_features, ETM.lang_supported,
            ETM.has_passage, ETM.has_sol_passage, ETM.total_question_count,
            ETM.visibility, ETM.date_created, ETM.origin_wl_id AS client_id
            FROM eg_tests ET JOIN eg_test_meta ETM ON ETM.id=ET.id
            WHERE ETM.origin_wl_id=$1 ORDER BY ET.id''', [client_id]

    async def _build_manifest(self, dataset, client_id):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction(isolation='repeatable_read', readonly=True):
                if dataset in self.MEDIA_QUERIES:
                    query, args = self.MEDIA_QUERIES[dataset], [client_id]
                else:
                    query, args = self._structured_query(dataset, client_id)
                # PostgreSQL serializes its own values, preserving query keys, numeric
                # sizes, nulls and booleans. No file descriptor or path transformation.
                rows = await connection.fetch(
                    'SELECT row_to_json(record)::text AS export_record FROM (' + query + ') record', *args)
        return ('[' + ','.join(row['export_record'] for row in rows) + ']').encode('utf-8'), len(rows)

    @staticmethod
    def _event(event, **fields):
        import json
        import logging
        allowed = {'request_id', 'export_id', 'client_id', 'dataset', 'stage', 'manifest_bytes',
                   'record_count', 'manifest_sha256', 'manifest_file', 'http_status', 'error_code',
                   'field', 'reason', 'record_index', 'error_type', 'sqlstate'}
        fields = {key: value for key, value in fields.items() if key in allowed}
        logging.getLogger('shaman.export').info('export_event %s', json.dumps(dict(fields, event=event), sort_keys=True))

    @staticmethod
    def _config():
        import os
        from urllib.parse import urlsplit
        base = os.getenv('EXPORT_SERVICE_INTERNAL_URL', '').rstrip('/')
        public = os.getenv('EXPORT_SERVICE_PUBLIC_URL', '').rstrip('/')
        token, secret = os.getenv('EXPORT_INTERNAL_TOKEN', ''), os.getenv('EXPORT_HMAC_SECRET', '')
        for url in (base, public):
            value = urlsplit(url)
            if (value.scheme != 'https' or not value.netloc or value.username or value.password
                    or value.query or value.fragment or value.path not in ('', '/')):
                raise ValueError('Export service URL is not configured.')
        if len(token) < 32 or len(secret) < 32 or token == secret:
            raise ValueError('Export service credentials are not configured.')
        return base, public, token, secret

    @staticmethod
    def _save_manifest(request_id, manifest):
        import os
        import re
        import tempfile
        import time
        directory = os.path.abspath(os.getenv('EXPORT_MANIFEST_ROOT') or os.getenv('EXPORT_PREPARATION_ROOT')
                                    or os.path.join(tempfile.gettempdir(), 'shaman-export-manifests'))
        os.makedirs(directory, mode=0o700, exist_ok=True)
        if os.path.islink(directory):
            raise ValueError('Manifest directory must not be a symlink.')
        for name in os.listdir(directory):
            if re.fullmatch(r'[a-f0-9-]{36}\.(?:json|ndjson)', name):
                old = os.path.join(directory, name)
                if not os.path.islink(old) and os.path.getmtime(old) < time.time() - 72 * 3600:
                    os.unlink(old)
        filename = os.path.join(directory, request_id + '.json')
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
        with os.fdopen(os.open(filename, flags, 0o600), 'wb') as handle:
            handle.write(manifest)
            handle.flush()
            os.fsync(handle.fileno())
        return filename

    async def _request(self, path, body, manifest=None):
        import aiohttp
        import base64
        import hashlib
        import hmac
        import json
        import re
        from datetime import datetime, timezone
        from uuid import uuid4
        base, public, token, secret = self._config()
        raw = json.dumps(body, ensure_ascii=False, separators=(',', ':'), default=str).encode('utf-8')
        request_id = body.get('request_id') or str(uuid4())
        timestamp, nonce = datetime.now(timezone.utc).isoformat(), str(uuid4())
        digest = hmac.new(secret.encode('utf-8'), timestamp.encode() + b'.' + nonce.encode() + b'.' + raw, hashlib.sha256).hexdigest()
        headers = {'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json',
                   'X-Request-Id': request_id, 'X-Internal-Export-Timestamp': timestamp,
                   'X-Internal-Export-Nonce': nonce, 'X-Internal-Export-Signature': digest}
        payload = raw
        if manifest is not None:
            # The body is the exact query-result JSON array. Existing signed
            # metadata stays in this header; its hash binds the uploaded bytes.
            headers['X-Export-Manifest'] = base64.urlsafe_b64encode(raw).decode('ascii').rstrip('=')
            payload = manifest
        seconds = 1800 if manifest is not None else 45
        options = ({'timeout': aiohttp.ClientTimeout(total=seconds, connect=5, sock_read=seconds)}
                   if hasattr(aiohttp, 'ClientTimeout') else {'conn_timeout': 5, 'read_timeout': seconds})
        self._event('api_request_started', request_id=request_id, stage=path.rsplit('/', 1)[-1])
        async with aiohttp.ClientSession(**options) as session:
            async with session.post(base + path, data=payload, headers=headers, allow_redirects=False) as response:
                pieces, size = [], 0
                while True:
                    piece = await response.content.read(65536)
                    if not piece:
                        break
                    size += len(piece)
                    if size > 1048576:
                        raise self.ExportError('Export server response is too large.')
                    pieces.append(piece)
                try:
                    result = json.loads(b''.join(pieces).decode('utf-8'))
                except (ValueError, UnicodeError):
                    result = {}
                if not isinstance(result, dict):
                    result = {}
                safe = lambda value: value if isinstance(value, str) and re.fullmatch(r'[A-Za-z0-9_]{1,64}', value) else None
                code = safe(result.get('error')) or 'upstream_http_%s' % response.status
                row = result.get('recordIndex')
                self._event('api_response', request_id=request_id, http_status=response.status,
                            error_code=code if response.status >= 400 else None,
                            field=safe(result.get('field')), reason=safe(result.get('reason')),
                            record_index=row if type(row) is int else None)
                if response.status >= 400:
                    detail = '; '.join(value for value in (safe(result.get('field')), safe(result.get('reason')),
                                                          'record %s' % row if type(row) is int else None) if value)
                    raise self.ExportError('Export server rejected the request (%s%s). Refresh status before retrying.' %
                                           (code, '; ' + detail if detail else ''))
                if not result:
                    raise self.ExportError('Invalid export server response.')
                return result

    @userAccessByRole
    async def get(self):
        self.set_header('Cache-Control', 'private, no-store')
        try:
            context = self._context()
            if self.get_argument('action', '') != 'get_status':
                raise self.ExportError('Invalid export action.')
            result = await self._request('/internal/exports/status', context)
            result['allowed_datasets'] = await self._allowed_datasets(context['client_id'])
            return self.write_api_response(result)
        except Exception as error:
            self._event('status_failed', error_type=type(error).__name__, sqlstate=getattr(error, 'sqlstate', None))
            return self.write_api_response('', False, str(error) if isinstance(error, self.ExportError) else 'Unable to load export status.')

    @userAccessByRole
    async def post(self):
        import hashlib
        import re
        from datetime import datetime, timezone
        from uuid import UUID, uuid4
        self.set_header('Cache-Control', 'private, no-store')
        request_id, stage = str(uuid4()), 'permission_check'
        try:
            context = self._context()
            if self.request.headers.get('X-Requested-With') != 'XMLHttpRequest':
                raise self.ExportError('Invalid export request origin.')
            origin = self.request.headers.get('Origin')
            if origin and origin != '%s://%s' % (self.request.protocol, self.request.host):
                raise self.ExportError('Invalid export request origin.')
            action = self.get_body_argument('action', '')
            if action == 'create_export':
                dataset = self.get_body_argument('dataset_key', '')
                if dataset not in self.DATASETS or dataset not in await self._allowed_datasets(context['client_id']):
                    raise self.ExportError('This export dataset is not enabled.')
                if dataset == 'test_series':
                    stage = 'test_support_check'
                    async with self.settings['pool'].acquire() as connection:
                        has_passages = await connection.fetchval(
                            'SELECT EXISTS(SELECT 1 FROM eg_test_meta WHERE origin_wl_id=$1 '
                            'AND (has_passage OR has_sol_passage))', context['client_id'])
                    if has_passages:
                        self._event('test_pdf_not_supported', request_id=request_id,
                                    client_id=context['client_id'], reason='passage_tests_not_supported')
                        raise self.ExportError('This client includes passage-based tests. The current PDF converter '
                                               'does not support those tests yet; no export job was created.')
                stage = 'manifest_query'
                self._event('manifest_started', request_id=request_id, client_id=context['client_id'], dataset=dataset)
                manifest, count = await self._build_manifest(dataset, context['client_id'])
                if not count:
                    self._event('manifest_empty', request_id=request_id, client_id=context['client_id'], dataset=dataset)
                    raise self.ExportError('No records are available for %s in this client.' % self.DATASETS[dataset])
                filename = self._save_manifest(request_id, manifest)
                digest = hashlib.sha256(manifest).hexdigest()
                self._event('manifest_ready', request_id=request_id, manifest_bytes=len(manifest),
                            record_count=count, manifest_sha256=digest, manifest_file=filename)
                body = dict(context, request_id=request_id, requested_at=datetime.now(timezone.utc).isoformat(),
                            dataset_key=dataset, manifest_bytes=len(manifest), manifest_sha256=digest,
                            source_record_count=count)
                stage = 'manifest_upload'
                result = await self._request('/internal/exports/create-upload', body, manifest)
                self._event('export_response_received', request_id=request_id, export_id=result.get('job', {}).get('id'))
                return self.write_api_response(result)
            if action == 'get_download_url':
                export_id = str(UUID(self.get_body_argument('export_id')))
                part_id = str(UUID(self.get_body_argument('part_id')))
                result = await self._request('/internal/exports/%s/download-ticket' % export_id,
                                             dict(context, part_id=part_id))
                ticket = result.get('ticket', '')
                if not isinstance(ticket, str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,4096}', ticket):
                    raise self.ExportError('Invalid download ticket.')
                return self.write_api_response({'url': self._config()[1] + '/api/v1/download/' + ticket})
            raise self.ExportError('Invalid export action.')
        except Exception as error:
            self._event('export_request_failed', request_id=request_id, stage=stage,
                        error_type=type(error).__name__, sqlstate=getattr(error, 'sqlstate', None))
            return self.write_api_response('', False, str(error) if isinstance(error, self.ExportError)
                                           else 'Export request failed. Check logs using request ID %s.' % request_id)
```


## Dashboard export JavaScript in static/js/wl_admin/homepage.js

Source: [static/js/wl_admin/homepage.js](../static/js/wl_admin/homepage.js). SHA-256 of this included code: `98390862f69f77c9de2c93e118aaa452fbcb041348fde0212ef7a9e7b8b9d041`.

```javascript
const WL_ADMIN_EXPORT_URL = '/wl_admin/content_export';
let wlAdminExportStatusTimer = null;
let wlAdminExportRequestInFlight = false;
let wlAdminExportCreating = false;
let wlAdminExportCanCreate = false;
let wlAdminExportFeatures = null;
function requestWLAdminExport(options) {
    // Export polling must not trigger Pace's dashboard overlay or jQuery global loaders.
    const send = () => $.ajax(Object.assign({}, options, { global: false }));
    return window.Pace && typeof window.Pace.ignore === 'function'
        ? window.Pace.ignore(send) : send();
}

function setWLAdminExportRefreshing(busy) {
    $('#wl_export_refresh').prop('disabled', busy)
        .attr('aria-label', busy ? 'Refreshing export status' : 'Refresh export status');
    $('#wl_export_refresh .fa').toggleClass('fa-spin', busy);
    $('#wl_admin_export_panel').attr('aria-busy', busy ? 'true' : 'false');
}

function traceWLAdminExport(event, details = {}) {
    try {
        if (window.sessionStorage.getItem('wlExportDebug') !== '1') return;
    } catch (_) { return; }
    // Callers supply only stages, opaque IDs, counts and status. Never log a URL/ticket or response body.
    console.debug('[WL export]', new Date().toISOString(), event, details);
}
const wlAdminExportDatasets = {
    users: ['Users', []],
    video_courses: ['Video Courses', ['ft_allow_video_course']],
    live_classes: ['Live Class Recordings', ['ft_allow_live_classes', 'ft_allow_live_class_recording']],
    e_library: ['E-Library', ['ft_allow_e_library']],
    test_series: ['Test Series', ['ft_allow_test_series']]
};

function initWLAdminContentExports() {
    if (!$('#wl_admin_export_panel').length) {
        return;
    }

    $('.js-content-export').on('click', function() {
        createWLAdminContentExport(this);
    });
    $('#wl_export_refresh').on('click', refreshWLAdminContentExportStatus);
    $('#wl_export_dataset').on('change', updateWLAdminExportSelection);

    requestWLAdminExport({ url: '/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features',
        method: 'GET', dataType: 'json' })
        .done(function(response) {
            if (response.status && response.result) {
                wlAdminExportFeatures = response.result.data;
                if (!(wlAdminExportFeatures.allowed_urls || []).includes(WL_ADMIN_EXPORT_URL)) {
                    $('#wl_admin_export_panel').hide();
                    return;
                }
                refreshWLAdminContentExportStatus();
            }
        }).fail(function() {
            $('#wl_export_panel_message').text('Unable to load export permissions. Refresh the page.');
        });
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            stopWLAdminContentExportPolling();
        } else if (wlAdminExportFeatures) {
            refreshWLAdminContentExportStatus();
        }
    });
    window.addEventListener('pagehide', stopWLAdminContentExportPolling);
}

function refreshWLAdminContentExportStatus() {
    if (wlAdminExportRequestInFlight || document.hidden) {
        return;
    }

    wlAdminExportRequestInFlight = true;
    setWLAdminExportRefreshing(true);
    traceWLAdminExport('status_requested');

    requestWLAdminExport({ url: `${WL_ADMIN_EXPORT_URL}?action=get_status`, method: 'GET', dataType: 'json' })
    .done(function(response) {
        const data = response && response.status && response.result ? response.result.data : null;

        if (!data) {
            traceWLAdminExport('status_rejected');
            $('#wl_export_panel_message').text(
                response && response.msg ? response.msg : 'Unable to load export status.'
            );
            return;
        }

        renderWLAdminContentExportStatus(data);
        $('#wl_export_last_checked').text('Last checked: ' + new Date().toLocaleTimeString('en-IN'));
    }).fail(function(xhr) {
        traceWLAdminExport('status_http_failed', { httpStatus: xhr.status });
        $('#wl_export_panel_message').text('Unable to load export status. Please refresh the page.');
    }).always(function() {
        wlAdminExportRequestInFlight = false;
        setWLAdminExportRefreshing(false);
    });
}

function createWLAdminContentExport(buttonElement) {
    const $button = $(buttonElement);
    const datasetKey = $('#wl_export_dataset').val();

    if (!datasetKey || $button.prop('disabled') || wlAdminExportCreating) {
        return;
    }

    // Immediate UI feedback. Tornado/database locking is the authoritative
    // duplicate protection when several browser tabs submit together.
    $('.js-content-export').prop('disabled', true);
    wlAdminExportCreating = true;
    traceWLAdminExport('create_requested', { dataset: datasetKey });
    $('#wl_export_panel_message').text('Creating export job...');

    requestWLAdminExport({ url: WL_ADMIN_EXPORT_URL, method: 'POST', dataType: 'json',
        data: { action: 'create_export', dataset_key: datasetKey }
    }).done(function(response) {
        const data = response && response.status && response.result ? response.result.data : null;

        if (!data) {
            traceWLAdminExport('create_rejected');
            $('#wl_export_panel_message').text(
                response && response.msg ? response.msg : 'Unable to create export job.'
            );
            refreshWLAdminContentExportStatus();
            return;
        }

        traceWLAdminExport('create_received', { exportId: data.job && data.job.id,
            status: data.job && data.job.status, created: data.created });
        $('#wl_export_panel_message').text(data.message || 'Export job updated.');
        refreshWLAdminContentExportStatus();
    }).fail(function() {
        $('#wl_export_panel_message').text('Export submission was interrupted. Checking status before retry.');
    }).always(function() {
        wlAdminExportCreating = false;
        refreshWLAdminContentExportStatus();
    });
}

function updateWLAdminExportSelection() {
    const selected = $('#wl_export_dataset').val();
    const enabled = wlAdminExportCanCreate && !wlAdminExportCreating && Boolean(selected);
    $('.js-content-export').prop('disabled', !enabled);
    if (wlAdminExportCanCreate && !wlAdminExportCreating) {
        $('#wl_export_panel_message').text(enabled
            ? 'Create a secure export of your selected client data.'
            : 'Choose a dataset before creating an export.');
    }
}

function renderWLAdminContentExportStatus(data) {
    const activeJobs = data.active_jobs || [];
    const previousExports = data.previous_exports || [];
    traceWLAdminExport('status_received', { canCreate: Boolean(data.can_create_export),
        active: activeJobs.map(job => ({ exportId: job.id, status: job.status,
            fileCount: job.file_count, downloadedCount: job.downloaded_count })),
        historyCount: previousExports.length });
    const selected = $('#wl_export_dataset').val();
    const allowed = (data.allowed_datasets || []).filter(function(key) {
        return wlAdminExportDatasets[key] && wlAdminExportFeatures &&
            wlAdminExportDatasets[key][1].every(flag => Boolean(wlAdminExportFeatures[flag]));
    });
    const $select = $('#wl_export_dataset').empty();
    $select.append($('<option>').val('').text('Select dataset...').prop('disabled', true));
    allowed.forEach(key => $select.append($('<option>').val(key).text(wlAdminExportDatasets[key][0])));
    $select.val(allowed.includes(selected) ? selected : '');
    const canCreateExport = Boolean(data.can_create_export) && allowed.length > 0 && !wlAdminExportCreating;
    wlAdminExportCanCreate = Boolean(data.can_create_export) && allowed.length > 0;
    $select.prop('disabled', !canCreateExport);

    updateWLAdminExportSelection();

    if (!canCreateExport) {
        $('#wl_export_panel_message').text(
            data.disabled_reason || 'An export is already in progress.'
        );
    }

    if (activeJobs.length) {
        const job = activeJobs[0];
        const progress = Math.max(0, Math.min(100, parseInt(job.progress_percent || 0, 10)));

        $('#wl_export_active_job').show();
        $('#wl_export_active_title').text(
            `${job.dataset_label}: ${formatWLAdminExportStatus(job.status)}`
        );
        $('#wl_export_active_progress')
            .css('width', `${progress}%`)
            .attr('aria-valuenow', progress);
        const eta = job.estimated_remaining_seconds;
        const preparing = ['preparing', 'submitting', 'submission_pending', 'manifest_building'].includes(job.status);
        const estimate = eta != null ? `About ${Math.max(1, Math.ceil(eta / 60))} minutes remaining`
            : job.status === 'queued' ? 'Waiting for worker'
            : job.status === 'packaging' ? 'Finishing' : 'Estimated time: Calculating';
        $('#wl_export_active_text').text(preparing
            ? `${formatWLAdminExportStatus(job.status)}. Click Refresh to check progress.`
            : `${progress}% complete · ${estimate}`);

        startWLAdminContentExportPolling();
    } else {
        $('#wl_export_active_job').hide();
        stopWLAdminContentExportPolling();
    }

    renderWLAdminContentExportHistory(previousExports);
}

function renderWLAdminContentExportHistory(exportsData) {
    const $container = $('#wl_export_history_container');
    const $body = $('#wl_export_history');
    $body.empty();

    if (!exportsData.length) {
        $container.hide();
        return;
    }

    exportsData.forEach(function(job) {
        const $row = $('<tr>');
        const createdAt = formatWLAdminExportDate(job.created_at);

        $row.append(
            $('<td>').append(
                $('<div>').addClass('font-weight-bold').text(job.dataset_label),
                $('<div>').addClass('text-muted').text(createdAt)
            )
        );

        const $parts = $('<td>');
        (job.parts || []).forEach(function(part) {
            const $download = $('<button>').attr('type', 'button')
                .addClass('btn btn-outline-primary btn-sm mr-1 mb-1')
                .text(job.parts.length === 1 ? 'Download export' : `Download part ${part.part_number}`)
                .attr('data-download-url', part.download_url || '')
                .prop('disabled', !part.can_download || !part.download_url);
            $download.on('click', function() {
                if (part.download_url && Date.parse(part.download_url_expires_at) > Date.now() + 5000) {
                    window.location.assign(part.download_url);
                    return;
                }
                $download.prop('disabled', true);
                requestWLAdminExport({ url: `${WL_ADMIN_EXPORT_URL}?action=get_status`, method: 'GET', dataType: 'json'
                }).done(function(response) {
                    const data = response && response.status && response.result ? response.result.data : null;
                    const refreshedJob = data && (data.previous_exports || []).find(item => item.id === job.id);
                    const refreshedPart = refreshedJob && (refreshedJob.parts || []).find(item => item.id === part.id);
                    if (refreshedPart && refreshedPart.can_download && refreshedPart.download_url) {
                        Object.assign(part, refreshedPart);
                        window.location.assign(part.download_url);
                    } else {
                        $('#wl_export_panel_message').text('Download is unavailable. Refresh export status.');
                    }
                }).fail(function() {
                    $('#wl_export_panel_message').text('Unable to authorize download. Refresh and try again.');
                }).always(function() { $download.prop('disabled', !part.can_download); });
            });
            $parts.append($download);
        });
        $row.append($parts);

        $row.append(
            $('<td>').addClass('text-right').append(
                $('<div>').text(formatWLAdminExportStatus(job.status)),
                job.failure_reason ? $('<div>').addClass('text-danger').text(job.failure_reason) : ''
            )
        );

        $body.append($row);
    });

    $container.show();
}

function startWLAdminContentExportPolling() {
    // Status is now refreshed explicitly by the user, not on a recurring timer.
    stopWLAdminContentExportPolling();
}

function stopWLAdminContentExportPolling() {
    if (wlAdminExportStatusTimer === null) {
        return;
    }

    window.clearInterval(wlAdminExportStatusTimer);
    wlAdminExportStatusTimer = null;
    traceWLAdminExport('polling_stopped');
}

function formatWLAdminExportStatus(status) {
    const labels = {
        preparing: 'Preparing export data',
        submitting: 'Submitting export',
        submission_pending: 'Submission interrupted; refresh to retry',
        queued: 'Queued',
        manifest_building: 'Preparing file list',
        submitted_to_worker: 'Submitted to export worker',
        waiting_for_worker: 'Waiting for worker',
        downloading: 'Downloading files',
        packaging: 'Creating ZIP',
        completed: 'Completed',
        completed_with_warnings: 'Completed with warnings',
        failed: 'Failed',
        cancelled: 'Cancelled',
        expired: 'Expired'
    };

    return labels[status] || status;
}

function formatWLAdminExportSize(bytes) {
    return `${(Number(bytes) / 1073741824).toFixed(2)} GiB`;
}

function formatWLAdminExportDate(dateString) {
    if (!dateString) {
        return '';
    }

    const date = new Date(dateString);
    return Number.isNaN(date.getTime()) ? dateString : date.toLocaleString('en-IN');
}
```


## Dashboard panel in template/wl_admin/homepage.html

Source: [template/wl_admin/homepage.html](../template/wl_admin/homepage.html). SHA-256 of this included code: `77469b3ef085b0b610a06e1263a1c03c22e5b59db61bea603a81db792bdc44cf`.

```html
        <div class="card mt-3" id="wl_admin_export_panel">
            <div class="card-header d-flex align-items-center justify-content-between">
                <strong>Data Exports</strong>
                <button type="button" id="wl_export_refresh" class="btn btn-outline-secondary btn-sm"
                        title="Refresh export status" aria-label="Refresh export status">
                    <i class="fa fa-refresh" aria-hidden="true"></i>
                </button>
            </div>
            <div class="card-body">
                <p class="small text-muted mb-2" id="wl_export_panel_message">
                    Create a secure export of your data.
                </p>
                <div class="small text-muted mb-2" id="wl_export_last_checked" aria-live="polite"></div>

                <div id="wl_export_active_job" class="mb-3" style="display: none;">
                    <div class="small font-weight-bold" id="wl_export_active_title"></div>
                    <div class="progress mt-1" style="height: 8px;">
                        <div id="wl_export_active_progress" class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" style="width: 0%;"></div>
                    </div>
                    <div class="small text-muted mt-1" id="wl_export_active_text"></div>
                </div>

                <div class="wl-export-actions">
                    <label class="small" for="wl_export_dataset">Dataset</label>
                    <select id="wl_export_dataset" class="form-control form-control-sm mb-2" disabled aria-label="Export dataset"></select>
                    <button type="button" class="btn btn-outline-primary btn-sm js-content-export" disabled>Create export</button>
                </div>

                <div class="mt-3" id="wl_export_history_container" style="display: none;">
                    <div class="small font-weight-bold mb-1">Your Previous Exports</div>
                    <div class="table-responsive">
                        <table class="table table-sm mb-0">
                            <tbody id="wl_export_history"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
```


## Existing route and initialization (retained)

`app.py` already contains this route; no additional route is required:

```python
(r"/wl_admin/content_export", handlers.wl_admin.WLAdminContentExport),
```

The existing homepage initialization calls `initWLAdminContentExports()` after document ready. `USER_LEVEL_5` already contains `('WLAdminContentExport', {'get', 'post'})`, and role levels 0–5 use that mapping. The new explicit allow-list is implemented in `handlers/services/content_export.py`. The BaseHandler context and GenericHandler feature endpoint remain the project's authority.

## export-service/src/upload.js

Source: [export-service/src/upload.js](../export-service/src/upload.js). SHA-256 of this included code: `c5f825c9d5dea67f81b38ec4bcb39fe34fb89dee267ead4bee044cb85bb5a46a`.

```javascript
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { TextDecoder } from 'node:util';
import { HttpError, identity, UUID } from './auth.js';
import { makeDirectories, resolveWithin, assertNoSymlinks } from './paths.js';
import { preflight } from './storage.js';

// Authenticate the small signed envelope before consuming an unlimited-size stream.
export function uploadEnvelope(request) {
  const encoded = request.headers['x-export-manifest'];
  if (typeof encoded !== 'string' || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new HttpError(400, 'invalid_manifest');
  request.rawBody = Buffer.from(encoded, 'base64url');
  let body;
  try {
    body = JSON.parse(request.rawBody.toString('utf8'), (key, value) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
      return value;
    });
  } catch { throw new HttpError(400, 'invalid_manifest'); }
  identity(body);
  if (!UUID.test(body.request_id || '') || body.request_id !== request.headers['x-request-id'] ||
      !/^[a-f0-9]{64}$/.test(body.manifest_sha256 || '') ||
      !Number.isSafeInteger(body.manifest_bytes) || body.manifest_bytes < 0 ||
      !Number.isSafeInteger(body.source_record_count) || body.source_record_count < 0) {
    throw new HttpError(400, 'invalid_manifest');
  }
  return body;
}

export async function receiveManifest(request, config, checkSpace = preflight) {
  const body = request.body;
  await checkSpace(config, body.manifest_bytes);
  await makeDirectories(config.root, '.uploads');
  const relative = `.uploads/${randomUUID()}.ndjson`;
  await assertNoSymlinks(config.root, '.uploads');
  const filename = resolveWithin(config.root, relative);
  const handle = await fs.open(filename, 'wx', 0o600);
  const digest = createHash('sha256');
  let bytes = 0, checked = 0;
  try {
    for await (const buffer of request.manifestStream) {
      bytes += buffer.length;
      if (bytes > body.manifest_bytes) throw new HttpError(400, 'manifest_length_mismatch', { expectedBytes: body.manifest_bytes, receivedBytes: bytes });
      digest.update(buffer);
      let offset = 0;
      while (offset < buffer.length) offset += (await handle.write(buffer, offset, buffer.length - offset)).bytesWritten;
      if (bytes - checked >= 67108864) {
        await checkSpace(config, 0);
        checked = bytes;
      }
    }
    if (bytes !== body.manifest_bytes) throw new HttpError(400, 'manifest_length_mismatch', { expectedBytes: body.manifest_bytes, receivedBytes: bytes });
    if (digest.digest('hex') !== body.manifest_sha256) throw new HttpError(400, 'manifest_digest_mismatch', { field: 'manifest_sha256', reason: 'received_bytes_hash_mismatch' });
    await handle.sync();
    return filename;
  } catch (error) {
    await fs.unlink(filename).catch(() => {});
    throw error;
  } finally { await handle.close(); }
}

// Media descriptors are small records. This is a per-record validation bound,
// not a total manifest upload limit. Structured data is handled as binary fragments.
export async function* mediaRecords(filename) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let pending = '', recordIndex = 0;
  for await (const buffer of createReadStream(filename)) {
    try { pending += decoder.decode(buffer, { stream: true }); }
    catch { throw new HttpError(400, 'invalid_manifest_encoding', { field: 'encoding', reason: 'invalid_utf8', recordIndex: recordIndex + 1 }); }
    let newline;
    while ((newline = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, newline);
      pending = pending.slice(newline + 1);
      recordIndex++;
      if (!line || Buffer.byteLength(line) > 1048576) throw new HttpError(400, 'invalid_manifest_record', { recordIndex, field: 'record', reason: 'empty_or_oversized_record' });
      try {
        yield JSON.parse(line, (key, value) => {
          if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
          return value;
        });
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, 'invalid_manifest_record', { recordIndex, field: 'record', reason: 'invalid_json_or_prototype_key' });
      }
    }
    if (Buffer.byteLength(pending) > 1048576) throw new HttpError(400, 'invalid_manifest_record', { recordIndex: recordIndex + 1, field: 'record', reason: 'oversized_record' });
  }
  try { pending += decoder.decode(); }
  catch { throw new HttpError(400, 'invalid_manifest_encoding', { field: 'encoding', reason: 'invalid_utf8' }); }
  if (pending) throw new HttpError(400, 'manifest_missing_newline', { recordIndex: recordIndex + 1, field: 'record', reason: 'final_newline_required' });
}

export async function* artifactFragments(filename) {
  // The stream highWaterMark bounds memory; these are internal storage pieces,
  // never separate HTTP calls and never a limit on total upload size.
  yield* createReadStream(filename, { highWaterMark: 131072 });
}

// Parse one complete SQL-row JSON array incrementally, without a total-size cap.
export async function* sqlRows(filename) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let state = 'start', text = '', depth = 0, quoted = false, escaped = false;
  let allowEnd = true, recordIndex = 0;
  const invalid = reason => new HttpError(400, 'invalid_manifest_record',
    { field: 'record', reason, recordIndex: recordIndex + 1 });
  async function* consume(chunk) {
    for (const char of chunk) {
      if (state === 'record') {
        text += char;
        if (quoted) {
          if (escaped) escaped = false;
          else if (char === '\\') escaped = true;
          else if (char === '"') quoted = false;
        } else {
          if (char === '"') quoted = true;
          else if (char === '{' || char === '[') depth++;
          else if (char === '}' || char === ']') depth--;
        }
        if (depth === 0) {
          let row;
          try {
            row = JSON.parse(text, (key, value) => {
              if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
              return value;
            });
          } catch { throw invalid('invalid_json_or_prototype_key'); }
          recordIndex++;
          text = '';
          state = 'delimiter';
          yield row;
        }
        continue;
      }
      if (/[ \t\r\n]/.test(char)) continue;
      if (state === 'start' && char === '[') { state = 'value'; continue; }
      if (state === 'value') {
        if (char === ']' && allowEnd) { state = 'end'; continue; }
        if (char === '{') { text = '{'; depth = 1; state = 'record'; continue; }
      }
      if (state === 'delimiter') {
        if (char === ',') { state = 'value'; allowEnd = false; continue; }
        if (char === ']') { state = 'end'; continue; }
      }
      throw invalid('expected_json_object_array');
    }
  }
  for await (const buffer of createReadStream(filename)) {
    let chunk;
    try { chunk = decoder.decode(buffer, { stream: true }); }
    catch { throw invalid('invalid_utf8'); }
    yield* consume(chunk);
  }
  let tail;
  try { tail = decoder.decode(); } catch { throw invalid('invalid_utf8'); }
  yield* consume(tail);
  if (state !== 'end') throw invalid('incomplete_json_array');
}
```

## scripts/estimate_export_manifest.py

Source: [scripts/estimate_export_manifest.py](../scripts/estimate_export_manifest.py). SHA-256 of this included code: `3f20b2933a0980c9b1c045914a41057b7962bbec81e563074589b9a60b1d6856`.

```python
"""Read-only source export measurement. Never calls Node or Dropbox."""
import argparse
import ast
import asyncio
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import time
from decimal import Decimal

ROOT = Path(__file__).resolve().parents[1]
DATASET_KEYS = ('users', 'test_series', 'video_courses', 'live_classes', 'e_library')

def source_helpers():
    # Read the self-contained handler without importing legacy application startup.
    path = ROOT / 'handlers/wl_admin.py'
    tree = ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
    selected = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == 'WLAdminContentExport')
    namespace = {'BaseHandler': object, 'userAccessByRole': lambda method: method}
    module = ast.Module(body=[selected], type_ignores=[])
    exec(compile(module, str(path), 'exec'), namespace)
    handler = namespace['WLAdminContentExport']
    return {'DATASETS': handler.DATASETS, 'MEDIA_QUERIES': handler.MEDIA_QUERIES,
            'ExportError': handler.ExportError, 'structured_query': handler._structured_query,
            'handler_class': handler}


class ManifestWriter:
    def __init__(self, path, limit):
        self.handle = os.fdopen(os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb')
        self.limit = limit
        self.size = 0
        self.digest = hashlib.sha256()

    def write(self, data):
        if self.size + len(data) > self.limit:
            raise RuntimeError('Manifest exceeds --max-manifest-bytes')
        self.handle.write(data)
        self.size += len(data)
        self.digest.update(data)

    def close(self):
        if not self.handle.closed:
            self.handle.flush()
            os.fsync(self.handle.fileno())
            self.handle.close()


async def build_manifest(connection, dataset, client_id, path, max_bytes, max_records):
    helpers = source_helpers()
    writer = ManifestWriter(path, max_bytes)
    records = 0
    reported_media_mb = Decimal('0')
    start = time.monotonic()
    try:
        writer.write(b'[')
        async with connection.transaction(isolation='repeatable_read', readonly=True):
            if dataset in helpers['MEDIA_QUERIES']:
                query, arguments = helpers['MEDIA_QUERIES'][dataset], [client_id]
            else:
                query, arguments = helpers['structured_query'](dataset, client_id)
            query = 'SELECT row_to_json(record)::text AS export_record FROM (' + query + ') record'
            async for row in connection.cursor(query, *arguments, prefetch=50):
                if records >= max_records:
                    raise RuntimeError('Manifest exceeds --max-records')
                raw = row['export_record']
                if records:
                    writer.write(b',')
                writer.write(raw.encode('utf-8'))
                records += 1
                if dataset in helpers['MEDIA_QUERIES']:
                    item = json.loads(raw, parse_float=Decimal)
                    reported_media_mb += Decimal(str(item.get('dropbox_file_size') or 0))
        writer.write(b']')
    finally:
        writer.close()
    return {
        'client_id': client_id, 'dataset_key': dataset,
        'format': 'UTF-8 JSON array, exact SQL rows',
        'source_record_count': records, 'manifest_bytes': writer.size,
        'manifest_mib': round(writer.size / 1048576, 3),
        'manifest_sha256': writer.digest.hexdigest(),
        'referenced_media_mb': float(reported_media_mb) if dataset in helpers['MEDIA_QUERIES'] else None,
        'elapsed_seconds': round(time.monotonic() - start, 3),
        'notes': 'Query values are unchanged. Reported sizes are DB values in MB, not live Dropbox sizes.'
    }


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--client-id', type=int, required=True)
    parser.add_argument('--dataset', choices=DATASET_KEYS, default='video_courses',
                        help='Dataset to measure; defaults to video_courses')
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env')
    parser.add_argument('--output-dir', type=Path, help='Parent directory; creates a unique private subdirectory')
    parser.add_argument('--timeout-seconds', type=int, default=1800)
    parser.add_argument('--max-manifest-bytes', type=int, default=1073741824,
                        help='Local file cap; default 1 GiB, not an API upload setting')
    parser.add_argument('--max-records', type=int, default=1000000)
    args = parser.parse_args()
    if args.client_id < 0 or min(args.timeout_seconds, args.max_manifest_bytes, args.max_records) < 1:
        parser.error('Client ID must be nonnegative; limits must be positive')
    return args


async def run(args):
    import asyncpg
    from dotenv import load_dotenv
    if not args.env_file.is_file():
        raise RuntimeError('Environment file does not exist')
    # Existing environment takes precedence, matching settings.py's load_dotenv().
    load_dotenv(str(args.env_file))
    required = ('DB_USER', 'DB_PASS', 'DB_HOST', 'DB_NAME', 'DB_PORT')
    if any(not os.getenv(key) for key in required):
        raise RuntimeError('Missing DB_* configuration for Tornado source database')
    if args.output_dir:
        args.output_dir.mkdir(parents=True, exist_ok=True)
    directory = Path(tempfile.mkdtemp(prefix='export-manifest-',
                                    dir=str(args.output_dir) if args.output_dir else None))
    manifest = directory / 'manifest.json'
    connection = None
    try:
        print('Reading Tornado source database; no export job or Dropbox request will be created.', flush=True)
        connection = await asyncpg.connect(
            host=os.environ['DB_HOST'], port=int(os.environ['DB_PORT']),
            user=os.environ['DB_USER'], password=os.environ['DB_PASS'],
            database=os.environ['DB_NAME'], timeout=15,
            server_settings={'default_transaction_read_only': 'on',
                             'application_name': 'export_manifest_measurement'})
        summary = await asyncio.wait_for(build_manifest(
            connection, args.dataset, args.client_id, manifest,
            args.max_manifest_bytes, args.max_records), args.timeout_seconds)
        if manifest.stat().st_size != summary['manifest_bytes']:
            raise RuntimeError('Manifest file size mismatch')
        summary['manifest_path'] = str(manifest.resolve())
        summary_path = directory / 'summary.json'
        with os.fdopen(os.open(str(summary_path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w',
                       encoding='utf-8') as handle:
            json.dump(summary, handle, indent=2, ensure_ascii=False)
            handle.write('\n')
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        print('Summary saved to: {}'.format(summary_path))
    except BaseException:
        # Only this invocation's newly created output, never an existing export directory.
        if manifest.exists():
            manifest.unlink()
        if directory.exists() and not any(directory.iterdir()):
            directory.rmdir()
        raise
    finally:
        if connection is not None:
            await connection.close()


if __name__ == '__main__':
    args = arguments()
    os.umask(0o077)
    try:
        asyncio.get_event_loop().run_until_complete(run(args))
    except KeyboardInterrupt:
        print('Cancelled.', file=sys.stderr)
        sys.exit(130)
    except Exception as error:
        # Do not print exception bodies or tracebacks: they can contain source values/credentials.
        code = getattr(error, 'sqlstate', None)
        print('Measurement failed: {}{}'.format(type(error).__name__,
              ' (SQLSTATE {})'.format(code) if code else ''), file=sys.stderr)
        if isinstance(error, RuntimeError):
            print(str(error), file=sys.stderr)
        sys.exit(1)
```

## scripts/export_preparation_status.py

Source: [scripts/export_preparation_status.py](../scripts/export_preparation_status.py). SHA-256 of this included code: `7040faa81b19153913b0f2aa631136653049f85e462cea1f649297b33ab0ec36`.

```python
"""Read local Tornado preparation state without importing/starting the application."""
import argparse
import json
import os
from pathlib import Path
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--client-id', type=int, required=True)
parser.add_argument('--root', type=Path,
                    default=Path(os.getenv('EXPORT_PREPARATION_ROOT',
                                           str(Path(tempfile.gettempdir()) / 'shaman-export-preparations'))))
args = parser.parse_args()
if args.client_id < 0:
    parser.error('Client ID must be nonnegative')
path = args.root / ('client-{}.json'.format(args.client_id))
if not path.exists():
    print('No local preparation state for this client.')
else:
    with path.open(encoding='utf-8') as handle:
        state = json.load(handle)
    fields = ('request_id', 'dataset', 'phase', 'pid', 'created_at', 'updated_at', 'manifest_bytes',
              'source_record_count', 'source_bytes', 'export_id', 'failure_reason')
    print(json.dumps({key: state.get(key) for key in fields}, indent=2))
    manifest = Path(state['manifest_path'])
    print('Current local spool bytes:', manifest.stat().st_size if manifest.is_file() else 0)
```

## export-service/scripts/job-status.js

Source: [export-service/scripts/job-status.js](../export-service/scripts/job-status.js). SHA-256 of this included code: `051873a5721acf93cb63a4f38c9e1ee6b56fd4b70b7ea93ca9aae1e527888609`.

```javascript
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { createRedis } from '../src/queue.js';
import { UUID } from '../src/auth.js';
import { Repositories } from '../src/repositories.js';
const id = process.argv[2];
if (id && !UUID.test(id)) throw new Error('Supply a valid job UUID or no argument');
const config = loadConfig(), db = createDb(config), redis = createRedis(config);
const repo = new Repositories(db, config, redis);
try {
  const { rows } = await db.query(`SELECT id,client_id,dataset_key,status,chunk_count,file_count,
    downloaded_count,failed_count,total_bytes,downloaded_bytes,attempts,created_at,updated_at,
    completed_at,expires_at,error_code FROM export_jobs
    WHERE ${id ? 'id=$1' : "status IN ('manifest_building','queued','downloading','packaging')"}
    ORDER BY created_at`, id ? [id] : []);
  for (const job of rows) {
    const files = await db.query(`SELECT status,count(*) AS entries,coalesce(sum(file_size),0) AS bytes
      FROM export_files WHERE export_id=$1 GROUP BY status`, [job.id]);
    const parts = await db.query(`SELECT id,part_number,status,size_bytes,expires_at
      FROM export_parts WHERE export_id=$1 ORDER BY part_number`, [job.id]);
    let telemetry = null;
    try { telemetry = JSON.parse(await redis.get(`export-progress:${job.id}`) || 'null'); } catch {}
    const progress = await repo.serialize(job);
    console.log(JSON.stringify({ job, progress_percent: progress.progress_percent,
      estimated_remaining_seconds: progress.estimated_remaining_seconds,
      files: files.rows, parts: parts.rows, telemetry }, null, 2));
  }
  if (!rows.length) console.log('No matching export jobs. Tornado preparation is local until upload acceptance.');
} finally { await redis.quit(); await db.end(); }
```

## export-service/scripts/reset-export-test.sql

Source: [export-service/scripts/reset-export-test.sql](../export-service/scripts/reset-export-test.sql). SHA-256 of this included code: `c0d20eab45f321a349bf2daa9f75a3a651044781b077c2c7d291194987c21660`.

```sql
-- Operator-requested reset, not a migration. Run only after stopping API/worker/cleanup.
-- Deliberately refuses every database except the separate exports_test database.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'exports_test' THEN
    RAISE EXCEPTION 'Refusing reset outside exports_test';
  END IF;
END $$;
TRUNCATE TABLE public.export_chunks, public.export_parts,
               public.export_files, public.export_jobs;
COMMIT;
```

## export-service/nginx/exports-public-443.conf

Source: [export-service/nginx/exports-public-443.conf](../export-service/nginx/exports-public-443.conf). SHA-256 of this included code: `e5e6d5e76142d99b889ccc2d9068d71245c601fa5cf1fa66fbfceca9a40007fe`.

```nginx
# Install in /etc/nginx/sites-available/exports after obtaining the certificate.
# Keep the Cloudflare A record DNS only: these allow rules use the actual TCP source IP.
# Current user-selected policy: no IP restriction on internal POST requests.
# Node still requires its Bearer token and valid HMAC signature.
# Later uncomment BOTH allow lines AND the location-level deny line with real IPs.
limit_req_zone $binary_remote_addr zone=export_downloads:10m rate=10r/s;
limit_conn_zone $binary_remote_addr zone=export_connections:10m;

server {
    listen 80;
    server_name exports.edugorilla.org;
    location / { return 301 https://exports.edugorilla.org$request_uri; }
}

server {
    listen 443 ssl;
    server_name exports.edugorilla.org;
    ssl_certificate /etc/letsencrypt/live/exports.edugorilla.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/exports.edugorilla.org/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    server_tokens off;
    client_max_body_size 1m;
    client_body_timeout 30s;
    keepalive_timeout 30s;
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options nosniff always;

    location /internal/ {
        # Unlimited manifest upload length; Node streams and authenticates it.
        # Other JSON routes retain Node's existing per-request body limit.
        client_max_body_size 0;
        client_body_timeout 1800s;
        # allow REPLACE_PRODUCTION_EGRESS_IP/32;
        # allow REPLACE_DEVELOPMENT_EGRESS_IP/32;
        # deny all;
        limit_except POST { deny all; }
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_connect_timeout 5s;
        proxy_read_timeout 1800s;
        proxy_send_timeout 1800s;
        proxy_request_buffering off;
        proxy_buffering off;
        access_log off;
    }

    location /api/v1/download/ {
        limit_req zone=export_downloads burst=20 nodelay;
        limit_conn export_connections 10;
        limit_except GET { deny all; }
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_connect_timeout 5s;
        proxy_read_timeout 30s;
        proxy_buffering off;
        proxy_no_cache 1;
        proxy_cache_bypass 1;
        add_header Referrer-Policy no-referrer always;
        # Ticket is a bearer credential in the URI. Suppress URI-bearing logs.
        access_log off;
        error_log /dev/null;
    }

    location /__protected_exports/ {
        internal;
        alias /data/exports/;
        disable_symlinks on from=/data/exports;
        sendfile on;
        aio threads;
        tcp_nopush on;
        default_type application/octet-stream;
        # Nginx's static-file range filter supplies Accept-Ranges automatically.
        add_header Cache-Control "private, no-store" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Referrer-Policy no-referrer always;
        access_log off;
        error_log /dev/null;
    }

    location / { return 404; }
}
```

## export-service/test/upload.test.js

Source: [export-service/test/upload.test.js](../export-service/test/upload.test.js). SHA-256 of this included code: `8d239114a08194eaa303c8929767ff32d33925b31672661f423513dc87c41a95`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import pino from 'pino';
import { buildApp } from '../src/app.js';
import { signature, HttpError } from '../src/auth.js';
import { receiveManifest, mediaRecords, artifactFragments } from '../src/upload.js';
import { Repositories } from '../src/repositories.js';

const config = { internalToken: 'a'.repeat(32), hmacSecret: 'b'.repeat(32), ticketSecret: 'c'.repeat(32),
  previousTokens: [], previousHmac: [], previousTickets: [], bodyLimit: 1048576, ticketTtl: 120,
  publicUrl: 'https://exports.example.com', ttlHours: 72, maxSourceBytes: 2 ** 40 };
const descriptor = { source_file_id: 'video:1', file_size: 100, file_name: 'Lesson.mp4',
  folder_path: ['Course'], dropbox_file_path: '/video.mp4',
  course_id: 1, course_name: 'Course' };
function envelope(payload, fields = {}) {
  return { client_id: 123, requester_id: 456, requester_name: 'Admin', requester_access_level: 1,
    dataset_key: 'video_courses', requested_at: new Date().toISOString(), request_id: randomUUID(),
    manifest_bytes: Buffer.byteLength(payload), manifest_sha256: createHash('sha256').update(payload).digest('hex'),
    source_record_count: payload.split('\n').length - 1, ...fields };
}
function headers(body) {
  const raw = Buffer.from(JSON.stringify(body)), timestamp = new Date().toISOString(), nonce = randomUUID();
  return { authorization: 'Bearer ' + config.internalToken, 'content-type': 'application/x-ndjson',
    'x-export-manifest': raw.toString('base64url'), 'x-request-id': body.request_id,
    'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(config.hmacSecret, timestamp, nonce, raw) };
}

test('single authenticated upload exceeds legacy body limit, verifies hash and removes spool', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'manifest-upload-'));
  const seen = new Set();
  let imported = 0;
  const redis = { async set(key) { if (seen.has(key)) return null; seen.add(key); return 'OK'; },
    async incr() { return 1; }, async expire() {} };
  const app = buildApp({ config: { ...config, root }, log: pino({ enabled: false }), redis, db: {},
    queue: { async getJob() { return null; }, async add() {} },
    upload: (request, settings) => receiveManifest(request, settings, async () => {}),
    checkSpace: async () => {},
    repo: { async importManifest(body, filename) {
      let records = 0;
      for await (const item of mediaRecords(filename)) {
        assert.equal(item.dropbox_file_path, '/video.mp4');
        assert.equal(item.dropbox_file_id, undefined);
        records++;
      }
      assert.equal(records, body.source_record_count);
      imported++;
      return { created: true, job: { id: randomUUID(), status: 'queued' } };
    } } });
  const payload = (JSON.stringify(descriptor) + '\n').repeat(8000);
  assert.ok(Buffer.byteLength(payload) > config.bodyLimit);
  try {
    let result = await app.inject({ method: 'POST', url: '/internal/exports/create-upload', payload,
      headers: { ...headers(envelope(payload)), authorization: 'Bearer wrong' } });
    assert.equal(result.statusCode, 401);
    result = await app.inject({ method: 'POST', url: '/internal/exports/create-upload', payload,
      headers: headers(envelope(payload, { manifest_sha256: '0'.repeat(64) })) });
    assert.equal(result.statusCode, 400);
    assert.equal(imported, 0);
    const signed = headers(envelope(payload));
    result = await app.inject({ method: 'POST', url: '/internal/exports/create-upload', payload, headers: signed });
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(result.json().job.status, 'queued');
    assert.equal(imported, 1);
    assert.deepEqual(await fs.readdir(path.join(root, '.uploads')), []);
    result = await app.inject({ method: 'POST', url: '/internal/exports/create-upload', payload, headers: signed });
    assert.equal(result.statusCode, 409);
  } finally { await app.close(); await fs.rm(root, { recursive: true, force: true }); }
});

test('atomic manifest import rolls back count mismatch and verifies retry digest', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'manifest-import-'));
  const id = randomUUID(), queries = [];
  let receipt, previous;
  const db = { async connect() { return { query: db.query, release() {} }; },
    async query(sql, args) {
      queries.push(sql);
      if (sql.startsWith('SELECT * FROM export_jobs WHERE request_id')) return { rows: previous ? [previous] : [] };
      if (sql.startsWith('SELECT sha256')) return { rows: receipt ? [{ sha256: receipt }] : [] };
      if (sql.startsWith('SELECT * FROM export_jobs WHERE client_id')) return { rows: [] };
      if (sql.startsWith('INSERT INTO export_jobs')) return { rows: [{ id, client_id: 123 }] };
      if (sql.startsWith('INSERT INTO export_files')) return { rows: [{ file_size: 100 }] };
      if (sql.startsWith('UPDATE export_jobs')) return { rows: [{ id, status: 'queued', file_count: args[1] }] };
      return { rows: [] };
    } };
  const repo = new Repositories(db, config);
  repo.serialize = async job => job;
  try {
    const filename = path.join(root, 'manifest.ndjson');
    const payload = JSON.stringify(descriptor) + '\n';
    await fs.writeFile(filename, payload);
    const body = envelope(payload);
    const result = await repo.importManifest(body, filename);
    assert.equal(result.job.status, 'queued');
    assert.ok(queries.includes('COMMIT'));
    await assert.rejects(repo.importManifest({ ...body, source_record_count: 2 }, filename),
      error => error instanceof HttpError && error.code === 'manifest_count_mismatch');
    assert.equal(queries.at(-1), 'ROLLBACK');
    previous = { id, client_id: 123, requester_id: 456, dataset_key: 'video_courses', status: 'queued' };
    receipt = body.manifest_sha256;
    assert.equal((await repo.importManifest(body, filename)).job.id, id);
    await assert.rejects(repo.importManifest({ ...body, manifest_sha256: '0'.repeat(64) }, filename),
      error => error.code === 'request_id_conflict');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('status ETA uses current attempt samples and hides estimates until enough data', async () => {
  const repo = new Repositories({ async query() { return { rows: [] }; } }, config,
    { async get() { return JSON.stringify({ phase: 'downloading', started: Date.now() - 20000, baseline: 0 }); } });
  const job = { id: randomUUID(), status: 'downloading', file_count: 10, downloaded_count: 4,
    failed_count: 0, total_bytes: 1000, downloaded_bytes: 400, expires_at: new Date(Date.now() + 60000) };
  let data = await repo.serialize(job);
  assert.equal(data.progress_percent, 32);
  assert.ok(data.estimated_remaining_seconds >= 37 && data.estimated_remaining_seconds <= 40);
  data = await repo.serialize({ ...job, downloaded_count: 1 });
  assert.equal(data.estimated_remaining_seconds, null);
  data = await repo.serialize({ ...job, status: 'packaging' });
  assert.equal(data.progress_percent, 90);
  assert.equal(data.estimated_remaining_seconds, null);
});

test('structured fragments preserve bytes across UTF-8/JSON boundaries, including empty datasets', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'artifact-upload-'));
  try {
    const file = path.join(root, 'data.ndjson');
    const bytes = Buffer.from(JSON.stringify({ text: 'विवेक'.repeat(30000) }) + '\n');
    await fs.writeFile(file, bytes);
    const fragments = [];
    for await (const fragment of artifactFragments(file)) { assert.ok(fragment.length <= 131072); fragments.push(fragment); }
    assert.deepEqual(Buffer.concat(fragments), bytes);
    await fs.writeFile(file, '');
    let count = 0;
    for await (const ignored of artifactFragments(file)) count++;
    assert.equal(count, 0);
    await fs.writeFile(file, '{"constructor": {}}\n');
    await assert.rejects(async () => { for await (const ignored of mediaRecords(file)) {} },
      error => error.code === 'invalid_manifest_record');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
```

## export-service/test/dropbox-auth.test.js

Source: [export-service/test/dropbox-auth.test.js](../export-service/test/dropbox-auth.test.js). SHA-256 of this included code: `2851980396d4fb974133c2dfc770736058e8d860d750e4702a8f0cfad33e31fa`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { DropboxSource } from '../src/dropbox.js';

const base = { INTERNAL_TOKEN: 'a'.repeat(32), HMAC_SECRET: 'b'.repeat(32), TICKET_SECRET: 'c'.repeat(32),
  DATABASE_URL: 'postgresql://local/exports_test', REDIS_URL: 'redis://127.0.0.1/3',
  PUBLIC_URL: 'https://exports.example.com', EXPORT_MOUNT_UUID: 'test-uuid' };

test('access token alone configures the SDK without refresh/app credentials or OAuth calls', async () => {
  const config = loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'test-access-token',
    DROPBOX_APP_KEY: 'REPLACE', DROPBOX_APP_SECRET: 'REPLACE', DROPBOX_REFRESH_TOKEN: 'bad-refresh-token' });
  assert.equal(config.dropboxRefresh, undefined);
  assert.equal(config.dropboxKey, undefined);
  const source = new DropboxSource(config);
  assert.equal(source.client.auth.getAccessToken(), 'test-access-token');
  assert.equal(source.client.auth.getRefreshToken(), undefined);
  const calls = [];
  source.client.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ '.tag': 'file', id: 'id:ABC', size: 100, rev: 'abc' }),
      { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const metadata = await source.metadata({ dropbox_file_path: '/video.mp4', dropbox_file_id: 'id:STALE' });
  assert.equal(metadata.size, 100);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /files\/get_metadata$/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-access-token');
  assert.deepEqual(JSON.parse(calls[0].options.body), { path: '/video.mp4' });
});

test('refresh credentials cannot replace a missing access token', () => {
  assert.throws(() => loadConfig({ ...base, DROPBOX_APP_KEY: 'key',
    DROPBOX_APP_SECRET: 'secret', DROPBOX_REFRESH_TOKEN: 'refresh' }), /Missing DROPBOX_ACCESS_TOKEN/);
});

test('missing token and malformed token fail without exposing credentials', () => {
  assert.throws(() => loadConfig({ ...base, DROPBOX_AUTH_MODE: 'access_token' }), /Missing DROPBOX_ACCESS_TOKEN/);
  assert.throws(() => loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'REPLACE_TOKEN' }), /Missing DROPBOX_ACCESS_TOKEN/);
  assert.throws(() => loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'secret with whitespace' }),
    error => error.message === 'Invalid DROPBOX_ACCESS_TOKEN');
});
```

## export-service/scripts/diagnose-job.js

Source: [export-service/scripts/diagnose-job.js](../export-service/scripts/diagnose-job.js). SHA-256 of this included code: `9b38d3d4381d0f811afa74516d6736d0725d1aab2466478f8aef334d646b3deb`.

```javascript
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
```

## export-service/test/diagnose-job.test.js

Source: [export-service/test/diagnose-job.test.js](../export-service/test/diagnose-job.test.js). SHA-256 of this included code: `323b42060a809c7d668319b187fe901224f0bc4086200ac4af985fa30dd70cd4`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { errorDetail, probeReference } from '../scripts/diagnose-job.js';

const file = { dropbox_file_id: 'id:OLD', dropbox_file_path: '/private/book.pdf',
  file_size: '12', metadata: { dropbox_rev: 'old' } };
test('diagnostic preserves Dropbox error tags while excluding secrets and source references', async () => {
  const error = { status: 409, error: JSON.stringify({ error: { '.tag': 'path',
    path: { '.tag': 'not_found' } }, error_summary: '/private/book.pdf TOKEN' }) };
  const report = await probeReference({ filesGetMetadata: async () => { throw error; } }, file, 'stored_id', async () => {});
  assert.equal(report.pathError, 'not_found');
  assert.equal(report.httpStatus, 409);
  assert.equal(JSON.stringify(report).includes('private'), false);
  assert.equal(JSON.stringify(report).includes('TOKEN'), false);
  assert.equal(errorDetail({ error: { error: { '.tag': 'secret / invalid' } } }).errorTag, null);
});
test('path success detects stale stored ID and revision without revealing download URL', async () => {
  const metadata = { '.tag': 'file', id: 'id:NEW', rev: 'new', size: 40, path_lower: file.dropbox_file_path };
  const calls = [];
  const client = { filesGetMetadata: async ({ path }) => { calls.push(path); return { result: metadata }; },
    filesGetTemporaryLink: async ({ path }) => { calls.push(path); return { result: { metadata, link: 'https://secret-download' } }; } };
  const report = await probeReference(client, file, 'stored_path', async () => {});
  assert.deepEqual(calls, [file.dropbox_file_path, file.dropbox_file_path]);
  assert.equal(report.matchesStoredId, false);
  assert.equal(report.matchesPinnedRevision, false);
  assert.equal(report.temporaryLink.sameId, true);
  assert.equal(JSON.stringify(report).includes('secret-download'), false);
});
test('diagnostic distinguishes folders and temporary-link permission failure', async () => {
  let client = { filesGetMetadata: async () => ({ result: { '.tag': 'folder' } }) };
  assert.equal((await probeReference(client, file, 'stored_path', async () => {})).reason, 'reference_is_not_file');
  client = { filesGetMetadata: async () => ({ result: { '.tag': 'file', id: 'id:OLD', size: 12 } }),
    filesGetTemporaryLink: async () => { throw { status: 403, error: { error: { '.tag': 'missing_scope' } } }; } };
  const report = await probeReference(client, file, 'stored_id', async () => {});
  assert.equal(report.result, 'PASS');
  assert.equal(report.temporaryLink.httpStatus, 403);
  assert.equal(report.temporaryLink.errorTag, 'missing_scope');
});
```

## tests/test_export_manifest_paths.py

Source: [tests/test_export_manifest_paths.py](../tests/test_export_manifest_paths.py). SHA-256 of this included code: `556e75024fcffff83f2dd15441586d5039934209ebffd4d06c2ddaaad91281f7`.

```python
"""Verify the real media builder needs paths but no base configuration or file IDs."""
import asyncio
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('manifest_paths_under_test', ROOT / 'scripts/estimate_export_manifest.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class Connection:
    def transaction(self, **kwargs):
        assert kwargs == {'isolation': 'repeatable_read', 'readonly': True}
        return self

    async def __aenter__(self): return self
    async def __aexit__(self, *args): pass

    async def fetchval(self, *args):
        raise AssertionError('Media export must not load a Dropbox /Apps base')

    async def cursor(self, query, client_id, **kwargs):
        assert client_id == 1
        assert 'origin_wl_id=$1' in query
        assert 'dropbox_file_id' not in query
        yield {'course_id': 10, 'content_id': 24, 'course_name': 'Course',
               'folder_name': 'Uncategorized', 'file_name': 'Book',
               'dropbox_file_path': '/static/media/wl_client/251995/book.pdf',
               'dropbox_file_size': 2}


class ManifestPathsTests(unittest.TestCase):
    def test_all_media_datasets_emit_source_path_without_id_or_apps_prefix(self):
        with tempfile.TemporaryDirectory() as directory:
            for dataset in ('e_library', 'video_courses', 'live_classes'):
                path = Path(directory) / (dataset + '.ndjson')
                result = asyncio.run(builder.build_manifest(Connection(), dataset, 1, path, 1048576, 10))
                item = json.loads(path.read_text(encoding='utf-8'))
                self.assertEqual(item['dropbox_file_path'], '/static/media/wl_client/251995/book.pdf')
                self.assertNotIn('dropbox_file_id', item)
                self.assertEqual(item['file_size'], 2097152)
                self.assertEqual(result['source_record_count'], 1)
                self.assertEqual(result['manifest_bytes'], path.stat().st_size)


if __name__ == '__main__': unittest.main()
```

## export-service/test/dropbox-path.test.js

Source: [export-service/test/dropbox-path.test.js](../export-service/test/dropbox-path.test.js). SHA-256 of this included code: `c983cf71b6af75b869abfbdfc85bfb0fc230fb07f11982891e88cb8c65dd3335`.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { DropboxSource } from '../src/dropbox.js';

function fixture() {
  const source = new DropboxSource({ dropboxMode: 'access_token', dropboxAccessToken: 'test-token' });
  const calls = [];
  source.limited = fn => fn();
  source.client.filesGetMetadata = async body => {
    calls.push({ operation: 'metadata', ...body });
    return { result: { '.tag': 'file', id: 'id:RESOLVED', rev: 'rev1', size: 25 } };
  };
  source.client.filesGetTemporaryLink = async body => {
    calls.push({ operation: 'temporary_link', ...body });
    return { result: { link: 'https://dl.dropboxusercontent.com/file',
      metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25 } } };
  };
  return { source, calls };
}

test('metadata and link requests use the exact path despite a stale or absent source ID', async () => {
  for (const storedId of ['id:STALE', undefined]) {
    const { source, calls } = fixture();
    const file = { dropbox_file_path: '/static/media/a book.pdf', dropbox_file_id: storedId };
    const metadata = await source.metadata(file);
    file.file_size = metadata.size;
    file.metadata = { dropbox_resolved_id: metadata.id, dropbox_rev: metadata.rev };
    const link = await source.temporaryLink(file);
    assert.equal(link.protocol, 'https:');
    assert.deepEqual(calls, [
      { operation: 'metadata', path: file.dropbox_file_path },
      { operation: 'temporary_link', path: file.dropbox_file_path }
    ]);
  }
});

test('path replacement, revision changes and byte-size changes are rejected before streaming', async () => {
  for (const mismatch of [{ id: 'id:REPLACEMENT' }, { rev: 'rev2' }, { size: 26 }]) {
    const { source } = fixture();
    source.client.filesGetTemporaryLink = async () => ({ result: {
      link: 'https://dl.dropboxusercontent.com/file',
      metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25, ...mismatch }
    } });
    const file = { dropbox_file_path: '/file.pdf', file_size: 25,
      metadata: { dropbox_resolved_id: 'id:RESOLVED', dropbox_rev: 'rev1' } };
    await assert.rejects(source.temporaryLink(file), error => error.code === 'dropbox_file_changed');
  }
});

test('path mode rejects unsafe references and non-Dropbox temporary URLs', async () => {
  const { source, calls } = fixture();
  for (const path of [undefined, 'id:ABC', '/a/../b', '/a\\b', '/a\0b']) {
    await assert.rejects(source.metadata({ dropbox_file_path: path }), error => error.code === 'dropbox_path_invalid');
  }
  assert.equal(calls.length, 0);
  source.client.filesGetTemporaryLink = async () => ({ result: { link: 'https://example.com/file',
    metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25 } } });
  await assert.rejects(source.temporaryLink({ dropbox_file_path: '/file.pdf', file_size: 25,
    metadata: { dropbox_resolved_id: 'id:RESOLVED', dropbox_rev: 'rev1' } }),
    error => error.code === 'dropbox_link_invalid');
});
```

## export-service/src/release.js

SHA-256: 338459ca8bc7a1a6bd29516230a85dbecb794ef641a99996d190f2194561235d

```javascript
import { validateFile } from './repositories.js';
export const RELEASE = 'test-pdf-20261012-v3';
export function releaseContract() {
  validateFile({ source_file_id: 'release-probe', file_name: 'probe.pdf', folder_path: ['Probe'],
    dropbox_file_path: '/static/media/probe.pdf', file_size: 0 });
  return { release: RELEASE, dropboxLookup: 'dropbox_file_path', storedDropboxIdRequired: false, mediaUploadFormat: 'sql_rows_json', dropboxAuth: 'access_token', testSeriesFormat: 'pdf_per_language' };
}
```

## export-service/scripts/verify-upload.js

SHA-256: 8c514c2b3521b22bcbe3105c90ea6402422886589f31575bf37d7f8619bb890b

```javascript
// A deployment/format check only: retains tiny diagnostic manifests, creates no export jobs.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { openAsBlob, createReadStream } from 'node:fs';
import { loadConfig } from '../src/config.js';
import { signature } from '../src/auth.js';
import { RELEASE } from '../src/release.js';

async function main() {
  const config = loadConfig();
  const readiness = await fetch('http://127.0.0.1:3100/ready', { signal: AbortSignal.timeout(10000) });
  const ready = await readiness.json();
  assert.equal(readiness.status, 200, 'API/worker readiness failed');
  assert.equal(ready.release, RELEASE, 'API still runs an older release');
  assert.equal(ready.workerRelease, RELEASE, 'Worker still runs an older release');
  assert.equal(ready.storedDropboxIdRequired, false);
  console.log('PASS: API and worker run', RELEASE);
  const base = process.argv.includes('--https') ? config.publicUrl : 'http://127.0.0.1:3100';
  const cases = [];
  for (const invalid of [false, true]) {
    const descriptor = { course_id: 1, content_id: 1, folder_name: 'Probe',
      file_name: invalid ? 'x'.repeat(256) : 'probe.pdf',
      dropbox_file_path: '/static/media/probe.pdf', dropbox_file_size: 0 };
    const manifest = Buffer.from(JSON.stringify([descriptor]));
    cases.push({ invalid, manifest, bytes: manifest.length, digest: createHash('sha256').update(manifest).digest('hex'),
      records: 1, dataset: 'e_library', client: 9999003, json: true });
  }
  const args = process.argv.slice(2);
  const manifestIndex = args.indexOf('--manifest'), summaryIndex = args.indexOf('--summary');
  if (manifestIndex >= 0 || summaryIndex >= 0) {
    assert.ok(manifestIndex >= 0 && summaryIndex >= 0, 'Supply both --manifest and --summary');
    const filename = args[manifestIndex + 1], summary = JSON.parse(await fs.readFile(args[summaryIndex + 1], 'utf8'));
    const digest = createHash('sha256');
    for await (const chunk of createReadStream(filename)) digest.update(chunk);
    const hash = digest.digest('hex'), manifest = await openAsBlob(filename);
    assert.equal(hash, summary.manifest_sha256); assert.equal(manifest.size, summary.manifest_bytes);
    cases.push({ invalid: false, realManifest: true, manifest, bytes: manifest.size, digest: hash,
      records: summary.source_record_count, dataset: summary.dataset_key, client: summary.client_id,
      json: summary.format === 'UTF-8 JSON array, exact SQL rows' });
  }
  for (const item of cases) {
    const { invalid, manifest } = item;
    const body = { client_id: item.client, requester_id: 1, requester_name: 'Deployment probe',
      requester_access_level: 5, request_id: randomUUID(), requested_at: new Date().toISOString(),
      dataset_key: item.dataset, manifest_bytes: item.bytes,
      manifest_sha256: item.digest, source_record_count: item.records };
    const raw = Buffer.from(JSON.stringify(body)), timestamp = new Date().toISOString(), nonce = randomUUID();
    const response = await fetch(base + '/internal/exports/validate-upload', { method: 'POST', body: manifest,
      redirect: 'error', signal: AbortSignal.timeout(30000), headers: {
        'content-type': item.json ? 'application/json' : 'application/x-ndjson', authorization: 'Bearer ' + config.internalToken,
        'x-request-id': body.request_id, 'x-export-manifest': raw.toString('base64url'),
        'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
        'x-internal-export-signature': signature(config.hmacSecret, timestamp, nonce, raw) } });
    const result = await response.json();
    assert.equal(response.status, invalid ? 400 : 200);
    if (invalid) {
      assert.equal(result.error, 'invalid_file'); assert.equal(result.field, 'file_name');
      assert.equal(result.reason, 'too_long'); assert.equal(result.recordIndex, 1);
      console.log('PASS: Rejection identifies invalid_file / file_name / too_long / record 1');
    } else {
      assert.equal(result.job_created, false); assert.equal(result.recordCount, item.records);
      console.log('PASS: ' + (item.realManifest ? 'Actual Tornado' : 'Path-only probe') + ' manifest accepted; ' + item.records + ' records; no job created');
      console.log('RETAINED_MANIFEST=' + result.manifest_file);
    }
  }
}
main().catch(error => { console.error('FAIL:', error.name, 'Deployment/validation check did not pass; inspect API logs.'); process.exitCode = 1; });
```

## export-service/test/raw-media.test.js

SHA-256: 72a95f01fc27e58802e8693900fb2d822f3fe104b2be6209a1c387f8e0cdd775

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import pino from 'pino';
import { sqlRows, receiveManifest } from '../src/upload.js';
import { validateManifest, mediaRow, downloadName, Repositories } from '../src/repositories.js';
import { buildApp } from '../src/app.js';
import { signature } from '../src/auth.js';

const row = { course_id: 10, content_id: 24, folder_name: 'Course',
  file_name: 'Book.pdf', parent_folder_name: null, dropbox_file_path: '/static/media/book.pdf',
  dropbox_file_id: 'this stored ID is never used', dropbox_file_size: 2.5,
  active: true, study_material: { text: 'braces {[]}, quote " and हिन्दी', enabled: false } };
const config = { internalToken: 'a'.repeat(32), hmacSecret: 'b'.repeat(32),
  previousTokens: [], previousHmac: [], bodyLimit: 1024, ttlHours: 72, maxSourceBytes: 2 ** 40 };
function envelope(payload, dataset_key = 'e_library', source_record_count = 1) {
  return { client_id: 1, requester_id: 2, requester_name: 'Admin', requester_access_level: 5,
    dataset_key, requested_at: new Date().toISOString(), request_id: randomUUID(),
    manifest_bytes: Buffer.byteLength(payload), manifest_sha256: createHash('sha256').update(payload).digest('hex'),
    source_record_count, manifest_format: 'untrusted' };
}
function headers(body) {
  const raw = Buffer.from(JSON.stringify(body)), timestamp = new Date().toISOString(), nonce = randomUUID();
  return { authorization: 'Bearer ' + config.internalToken, 'content-type': 'application/json',
    'x-export-manifest': raw.toString('base64url'), 'x-request-id': body.request_id,
    'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(config.hmacSecret, timestamp, nonce, raw) };
}
test('SQL-row array streams across buffers and rejects incomplete or malformed JSON', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'raw-rows-'));
  const filename = path.join(root, 'manifest.json');
  try {
    const long = { ...row, study_material: 'हिन्दी'.repeat(20000) };
    await fs.writeFile(filename, JSON.stringify([row, long]));
    const actual = [];
    for await (const item of sqlRows(filename)) actual.push(item);
    assert.deepEqual(actual, [row, long]);
    for (const invalid of ['[{}', '[{},]', '[null]', '[{}] {}', '{}', '[{"__proto__":{}}]', '[{"a":}]']) {
      await fs.writeFile(filename, invalid);
      await assert.rejects(async () => { for await (const ignored of sqlRows(filename)) {} },
        error => error.code === 'invalid_manifest_record');
    }
    await fs.writeFile(filename, '[]');
    let count = 0;
    for await (const ignored of sqlRows(filename)) count++;
    assert.equal(count, 0);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('all three media datasets map exact paths and ignore stored IDs', () => {
  for (const dataset of ['video_courses', 'live_classes', 'e_library']) {
    const input = dataset === 'live_classes' ? { ...row, schedule_id: 99 } : row;
    const result = mediaRow(input, dataset, 1);
    assert.equal(result.dropbox_file_path, row.dropbox_file_path);
    assert.equal(result.dropbox_file_id, undefined);
    assert.equal(result.file_size, 2621440);
    assert.deepEqual(result.metadata.source_row, input);
    assert.deepEqual(result.folder_path, [dataset === 'e_library' ? 'E-Library' :
      dataset === 'video_courses' ? 'Video Courses' : 'Live Class Recordings', 'Course']);
  }
});
test('signed JSON upload exceeds ordinary API cap and imports through the real repository', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'raw-upload-'));
  const inserted = [], jobId = randomUUID();
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, args) {
    if (sql.startsWith('INSERT INTO export_jobs')) return { rows: [{ id: jobId, client_id: 1 }] };
    if (sql.startsWith('INSERT INTO export_files')) { inserted.push(args); return { rows: [{ file_size: args[10] }] }; }
    if (sql.startsWith('UPDATE export_jobs')) return { rows: [{ id: jobId, status: 'queued' }] };
    return { rows: [] };
  } };
  const repo = new Repositories(db, config); repo.serialize = async job => job;
  const settings = { ...config, root };
  const app = buildApp({ config: settings, log: pino({ enabled: false }), db,
    redis: { async set() { return 'OK'; }, async incr() { return 1; }, async expire() {} },
    queue: { async getJob() { return null; }, async add() {} }, repo,
    checkSpace: async () => {}, upload: (request, cfg) => receiveManifest(request, cfg, async () => {}) });
  const payload = JSON.stringify([{ ...row, study_material: 'x'.repeat(2000) }]);
  const body = envelope(payload);
  try {
    const response = await app.inject({ method: 'POST', url: '/internal/exports/create-upload', payload, headers: headers(body) });
    assert.equal(response.statusCode, 200, response.body);
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0][8], row.dropbox_file_path);
    assert.equal(inserted[0][9], null);
    assert.equal(inserted[0][10], 2621440);
    const archive = path.join(root, '.manifests', (await fs.readdir(path.join(root, '.manifests')))[0]);
    assert.equal(await fs.readFile(archive, 'utf8'), payload);
    const invalid = await app.inject({ method: 'POST', url: '/internal/exports/validate-upload', payload,
      headers: headers({ ...envelope(payload), manifest_sha256: '0'.repeat(64) }) });
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalid.json().error, 'manifest_digest_mismatch');
    const filename = path.join(root, 'test.json');
    await fs.writeFile(filename, payload);
    await assert.rejects(validateManifest({ ...body, manifest_format: 'sql_rows_json', source_record_count: 2 }, filename, config),
      error => error.code === 'manifest_count_mismatch');
  } finally { await app.close(); await fs.rm(root, { recursive: true, force: true }); }
});

test('ZIP filenames use actual source extensions while preserving incoming rows', () => {
  for (const extension of ['.webm', '.mp4', '.pdf', '.epub']) {
    assert.equal(downloadName('Lecture 1', '/folder/6333' + extension), 'Lecture 1' + extension);
    assert.equal(downloadName('Lecture 1.2', '/folder/6333' + extension), 'Lecture 1.2' + extension);
    assert.equal(downloadName('Lecture' + extension.toUpperCase(), '/folder/6333' + extension), 'Lecture' + extension.toUpperCase());
  }
  assert.equal(downloadName('Lecture.mp4', '/recording.webm'), 'Lecture.webm');
  const input = { ...row, file_name: 'Lecture', dropbox_file_path: '/static/media/6333.webm', schedule_id: 6111 };
  const mapped = mediaRow(input, 'live_classes', 1);
  assert.equal(mapped.file_name, 'Lecture.webm');
  assert.equal(input.file_name, 'Lecture');
  assert.equal(mapped.metadata.source_row.file_name, 'Lecture');
  assert.equal(mapped.dropbox_file_path, input.dropbox_file_path);
});
```

## export-service/src/test-data.js

SHA-256: 5116d93d6cacbf15ab26c358c95fc1265b6a218fb007900686a127c3a0dc1fda

```javascript
import { HttpError } from './auth.js';

export const LANGUAGE_NAMES = { '1': 'English', '2': 'Hindi' };
function invalid(field, reason) { throw new HttpError(400, 'invalid_test_record', { field, reason }); }
function parsed(value, field) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { invalid(field, 'invalid_json'); }
}
export function normalizeTest(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) invalid('record', 'expected_object');
  if (!Number.isSafeInteger(row.test_id)) invalid('test_id', 'integer_required');
  if (row.has_passage || row.has_sol_passage) invalid('qdata', 'passage_tests_not_supported');
  if (typeof row.test_name !== 'string' || !row.test_name.trim()) invalid('test_name', 'required_text');
  const qdata = parsed(row.qdata, 'qdata'), answers = parsed(row.answer, 'answer');
  if (!Array.isArray(qdata?.sec_details) || !qdata.sec_details.length) invalid('qdata', 'sections_required');
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) invalid('answer', 'expected_object');
  const supplied = parsed(row.lang_supported, 'lang_supported');
  const actualLanguages = [...new Set(qdata.sec_details.flatMap(s => (s.sec_questions || []).flatMap(q => Object.keys(q.que || {}))))];
  const languages = Array.isArray(supplied) ? [...new Set(supplied.map(String))] : actualLanguages;
  if (!languages.length || languages.some(id => !/^[0-9]{1,3}$/.test(id))) invalid('lang_supported', 'invalid_language_ids');
  let questionCount = 0;
  const seenSections = new Set();
  for (const section of qdata.sec_details) {
    if (typeof section.sec_id !== 'string' || !section.sec_id || seenSections.has(section.sec_id)) invalid('qdata', 'invalid_section_id');
    seenSections.add(section.sec_id);
    if (!Array.isArray(section.sec_questions)) invalid('qdata', 'questions_required');
    const seenQuestions = new Set();
    for (const question of section.sec_questions) {
      if (question.qtmpl !== 1) invalid('qtmpl', 'unsupported_question_template');
      if (typeof question.qid !== 'string' || seenQuestions.has(question.qid)) invalid('qdata', 'invalid_question_id');
      seenQuestions.add(question.qid);
      for (const language of languages) {
        const content = question.que?.[language], solution = answers[section.sec_id]?.[question.qid]?.[language];
        if (typeof content?.q_string !== 'string' || !Array.isArray(content.q_option) || !content.q_option.length ||
            content.q_option.some(option => typeof option !== 'string')) invalid('qdata', 'missing_language_or_options');
        if (!Array.isArray(solution) || !Array.isArray(solution[0]) || solution[0].length !== content.q_option.length ||
            solution[0].some(flag => flag !== 0 && flag !== 1) || !solution[0].some(Boolean) || typeof solution[1] !== 'string')
          invalid('answer', 'missing_or_invalid_answer');
      }
      questionCount++;
    }
  }
  if (!questionCount) invalid('qdata', 'empty_test');
  const warnings = [];
  if (row.total_question_count != null && Number(row.total_question_count) !== questionCount)
    warnings.push({ code: 'question_count_mismatch', declared: Number(row.total_question_count), actual: questionCount });
  return { row, sections: qdata.sec_details, answers, languages, questionCount, warnings };
}
export function languageName(id) { return LANGUAGE_NAMES[id] || 'Language ' + id; }
export function testFolders(row) {
  return ['Test Series', 'Section ' + (row.section_id ?? 'Unspecified'), row.test_name + ' [' + row.test_id + ']'];
}
```

## export-service/src/test-pdf.js

SHA-256: 4d584f1bbaba33e425c3fdfab1cab48e324129fa89533ca32d29b6caae2d1556

```javascript
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { MathML } from 'mathjax-full/js/input/mathml.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { normalizeTest, languageName } from './test-data.js';

export class PdfError extends Error {
  constructor(code, diagnostics = {}) { super(code); this.code = code; this.diagnostics = diagnostics; }
}
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const equations = mathjax.document('', { InputJax: [new TeX({ packages: AllPackages.filter(name => !['html', 'require', 'autoload'].includes(name)) }), new MathML()],
  OutputJax: new SVG({ fontCache: 'none' }) });
const escape = text => String(text ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export class TestPdfRenderer {
  constructor(config = {}, log = null) {
    this.config = config; this.log = log; this.browser = null;
    this.origins = new Set(config.pdfAssetOrigins || ['https://testseries.edugorilla.com', 'https://edugorilla.com']);
    this.images = new Map(); this.cacheBytes = 0;
  }
  async image(source) {
    let url;
    try { url = new URL(source, 'https://testseries.edugorilla.com'); }
    catch { throw new PdfError('pdf_asset_invalid'); }
    if (url.protocol !== 'https:' || url.username || url.password || !this.origins.has(url.origin)) throw new PdfError('pdf_asset_denied');
    if (this.images.has(url.href)) return this.images.get(url.href);
    const task = (async () => {
      let response;
      try { response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) }); }
      catch { throw new PdfError('pdf_asset_unavailable'); }
      if (!response.ok) throw new PdfError(response.status === 404 ? 'pdf_asset_missing' :
        [401, 403].includes(response.status) ? 'pdf_asset_denied' : 'pdf_asset_unavailable', { httpStatus: response.status });
      const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
      if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(type)) throw new PdfError('pdf_asset_invalid');
      const bytes = Buffer.from(await response.arrayBuffer());
      const magic = bytes.subarray(0, 12);
      const valid = type === 'image/png' ? magic.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
        type === 'image/jpeg' ? magic[0] === 255 && magic[1] === 216 :
        type === 'image/gif' ? /^GIF8[79]a/.test(magic.toString()) : magic.toString('ascii', 0, 4) === 'RIFF' && magic.toString('ascii', 8, 12) === 'WEBP';
      if (!valid) throw new PdfError('pdf_asset_invalid');
      this.cacheBytes += bytes.length;
      return 'data:' + type + ';base64,' + bytes.toString('base64');
    })();
    this.images.set(url.href, task);
    try { return await task; } catch (error) { this.images.delete(url.href); throw error; }
  }
  equation(source, format = 'TeX', display = true) {
    try {
      const svg = adaptor.outerHTML(equations.convert(source, { format, display }));
      if (svg.includes('data-mjx-error')) throw new Error('bad_equation');
      return svg;
    } catch { throw new PdfError('pdf_equation_invalid'); }
  }
  async html(fragment) {
    const $ = load(fragment, {}, false), math = [];
    const replace = (element, source, format = 'TeX', display = true) => {
      const index = math.push(this.equation(source, format, display)) - 1;
      $(element).replaceWith('<span data-export-math="' + index + '"></span>');
    };
    // Preserve equation source, discard stale browser-generated MathJax markup.
    $('script').each((_, element) => {
      const type = ($(element).attr('type') || '').toLowerCase();
      if (type.startsWith('math/tex')) replace(element, $(element).text(), 'TeX', type.includes('display'));
      else $(element).remove();
    });
    $('.MathJax_Preview, .MathJax, .MathJax_Display').remove();
    $('math').each((_, element) => replace(element, $.html(element), 'MathML', false));
    $('div,p,span').each((_, element) => {
      const node = $(element);
      if (node.find('[data-export-math],img,svg').length || node.children().not('br').length) return;
      const text = node.text().trim();
      if (/^\\begin\{(?:equation|align|array)\}/.test(text) && /\\end\{(?:equation|align|array)\}$/.test(text)) replace(element, text);
    });
    for (const element of $('img').toArray()) {
      const source = $(element).attr('src');
      if (!source) throw new PdfError('pdf_asset_invalid');
      $(element).attr('src', await this.image(source));
    }
    let clean = sanitizeHtml($.html(), { allowedTags: ['p','div','span','br','b','strong','i','em','u','s','sub','sup',
      'table','thead','tbody','tr','th','td','ul','ol','li','img','blockquote'],
      allowedAttributes: { span: ['data-export-math'], img: ['src','alt'], td: ['colspan','rowspan'], th: ['colspan','rowspan'] },
      allowedSchemes: ['data'], allowedSchemesByTag: { img: ['data'] } });
    clean = clean.replace(/<span data-export-math="(\d+)"><\/span>/g, (_, index) => math[Number(index)]);
    return clean;
  }
  async document(test, language) {
    let questions = '', solutions = '', keys = '', number = 0;
    for (const section of test.sections) {
      const title = section.sec_name?.[language] || 'Section';
      questions += '<h2>' + escape(title) + '</h2>';
      solutions += '<h2>' + escape(title) + '</h2>';
      for (const question of section.sec_questions) {
        number++;
        const content = question.que[language], answer = test.answers[section.sec_id][question.qid][language];
        const correct = answer[0].flatMap((flag, index) => flag ? [String.fromCharCode(65 + index)] : []).join(', ');
        questions += '<article><h3>Question ' + number + '<span class="marks">Marks: ' + escape(question.max_marks) +
          ' | Negative: ' + escape(question.neg_marks) + '</span></h3><div>' + await this.html(content.q_string) + '</div><ol class="options" type="A">';
        for (const option of content.q_option) questions += '<li>' + await this.html(option) + '</li>';
        questions += '</ol></article>';
        keys += '<tr><td>' + number + '</td><td>' + correct + '</td></tr>';
        solutions += '<article><h3>Question ' + number + ' - Answer: ' + correct + '</h3>' + await this.html(answer[1]) + '</article>';
      }
    }
    const warning = test.warnings.length ? '<div class="notice">Source metadata lists ' + escape(test.row.total_question_count) +
      ' questions. This PDF contains the ' + test.questionCount + ' question records present in the supplied data.</div>' : '';
    return '<!doctype html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src \'none\'">' +
      '<style>@page{size:A4}body{font-family:"Noto Sans Devanagari","Nirmala UI","Noto Sans",Arial,sans-serif;font-size:11px;line-height:1.65;color:#172233;margin:0}' +
      'h1{font-size:24px;line-height:1.35;margin:0 0 10px}h2{font-size:17px;border-bottom:1px solid #cbd5e1;padding-bottom:7px;margin:24px 0 14px;break-after:avoid}' +
      'h3{font-size:12px;margin:18px 0 8px;break-after:avoid}.subtitle{color:#526277;margin-bottom:20px}.marks{float:right;font-size:10px;font-weight:normal}' +
      '.notice{border-left:3px solid #b7791f;padding:9px 12px;background:#fff7e6;margin:14px 0}article{margin-bottom:18px}.options{padding-left:24px}.options li{padding:3px 0;break-inside:avoid}' +
      'img{max-width:100%;max-height:290px;object-fit:contain}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #d5dce5;padding:5px 10px}' +
      'mjx-container svg{max-width:100%;height:auto}mjx-container[display="true"]{display:block;margin:8px 0;max-width:100%}.new-page{break-before:page}p{margin:5px 0}</style></head><body>' +
      '<h1>' + escape(test.row.test_name) + '</h1><div class="subtitle">Test ' + test.row.test_id + ' | ' + escape(languageName(language)) +
      ' | ' + test.questionCount + ' questions | Section ' + escape(test.row.section_id) + '</div>' + warning + questions +
      '<div class="new-page"><h1>Answer key</h1><table><thead><tr><th>Question</th><th>Correct option</th></tr></thead><tbody>' + keys + '</tbody></table></div>' +
      '<div class="new-page"><h1>Solutions</h1>' + solutions + '</div></body></html>';
  }
  async render(row, language, filename) {
    const test = normalizeTest(row);
    if (!test.languages.includes(language)) throw new PdfError('pdf_language_invalid');
    if (!this.browser) {
      const { chromium } = await import('playwright');
      try {
        this.browser = await chromium.launch({ headless: true, chromiumSandbox: process.platform === 'linux',
          ...(this.config.pdfExecutablePath ? { executablePath: this.config.pdfExecutablePath } : {}) });
      } catch { throw new PdfError('pdf_browser_unavailable'); }
    }
    const context = await this.browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', route => route.abort());
    try {
      await page.setContent(await this.document(test, language), { waitUntil: 'load', timeout: 30000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      await page.pdf({ path: filename, format: 'A4', printBackground: true, displayHeaderFooter: true,
        headerTemplate: '<span></span>', footerTemplate: '<div style="font-family:Arial;font-size:9px;width:100%;text-align:center;color:#64748b">Test ' +
          row.test_id + ' - ' + escape(languageName(language)) + ' | <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
        margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' } });
      const bytes = (await fs.stat(filename)).size;
      return { bytes, questionCount: test.questionCount, warnings: test.warnings };
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw new PdfError('pdf_render_failed');
    } finally {
      await context.close().catch(() => {});
      if (this.cacheBytes > 100 * 1024 * 1024) { this.images.clear(); this.cacheBytes = 0; }
    }
  }
  async close() { await this.browser?.close().catch(() => {}); this.browser = null; this.images.clear(); }
}
```

## export-service/scripts/render-test-pdfs.js

SHA-256: 38f4c299baab2c34bb992f9131f414a7845fd4a49ec79af629146621348d6b89

```javascript
// Render a saved SQL response/row array locally; no export job or DB writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TestPdfRenderer } from '../src/test-pdf.js';
import { normalizeTest, languageName, testFolders } from '../src/test-data.js';
import { safeName } from '../src/paths.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const value = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const input = value('--input', path.join(root, 'export-service/local-tests/test-series-905/response.json'));
const output = path.resolve(value('--output-dir', path.join(root, 'output/pdf/test-87440')));
const renderer = new TestPdfRenderer({ pdfExecutablePath: value('--browser', process.env.PDF_EXECUTABLE_PATH) });
try {
  const response = JSON.parse((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
  const data = Array.isArray(response) ? { rows: response } :
    typeof response.result?.data === 'string' ? JSON.parse(response.result.data) : response.result?.data || response;
  if (!Array.isArray(data.rows)) throw new Error('Expected test rows');
  const results = [];
  for (const row of data.rows) {
    const test = normalizeTest(row);
    for (const language of test.languages) {
      const directory = path.join(output, ...testFolders(row).map(safeName));
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      const filename = path.join(directory, languageName(language) + '.pdf');
      console.log('RENDER test=' + row.test_id + ' language=' + languageName(language) + ' questions=' + test.questionCount);
      const result = await renderer.render(row, language, filename);
      results.push({ test_id: row.test_id, language, filename, ...result });
      console.log('PDF=' + filename + ' BYTES=' + result.bytes + ' WARNINGS=' + result.warnings.length);
    }
  }
  await fs.writeFile(path.join(output, 'render-summary.json'), JSON.stringify(results, null, 2), { mode: 0o600 });
} catch (error) {
  console.error('FAIL:', error.code || error.name, error.diagnostics || {});
  process.exitCode = 1;
} finally { await renderer.close(); }
```

## export-service/scripts/test-client-export.js

SHA-256: 4b63e3b19a2ec25d00e5892d85f301a4ac9df5ae6c541930968cd3b9af1b2ad1

```javascript
// Standalone client-905 E-Library test. No source DB, migrations or Dropbox token needed here.
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID, createHash, createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error('Missing ' + name);
  return args[index + 1];
}
function integer(value, name, min = 1) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min) throw new Error('Invalid ' + name);
  return number;
}
async function save(filename, value) {
  await fs.writeFile(filename, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
}
export function prepare(response, dataset = 'e_library') {
  const data = typeof response.result?.data === 'string' ? JSON.parse(response.result.data) : response.result?.data;
  if (!Array.isArray(data?.rows)) throw new Error('Expected result.data.rows in the saved response');
  if (!data.rows.length) throw new Error('No source rows to export');
  if (dataset === 'test_series') return data.rows;
  return data.rows.map((row, index) => {
    const mb = row.dropbox_file_size == null ? null : Number(row.dropbox_file_size);
    if (mb !== null && (!Number.isFinite(mb) || mb < 0)) throw new Error('Invalid MB value at row ' + (index + 1));
    if (typeof row.dropbox_file_path !== 'string' || !row.dropbox_file_path.startsWith('/'))
      throw new Error('Invalid source path at row ' + (index + 1));
    // The supplied query aliases differ from the deployed query. Adapt names
    // locally; preserve the source response separately and every path exactly.
    const { course_name, folder_name, ...rest } = row;
    if (typeof course_name !== 'string') throw new Error('Missing course_name at row ' + (index + 1));
    return { ...rest, folder_name: course_name, parent_folder_name: folder_name,
      dropbox_file_size: mb };
  });
}
export async function main() {
  const clientId = integer(option('--client-id', 905), 'client-id', 0);
  const requesterId = integer(option('--requester-id', 6076501), 'requester-id');
  const level = integer(option('--requester-level', 4), 'requester-level', 0);
  if (level > 5) throw new Error('Invalid requester-level');
  const dataset = option('--dataset', 'e_library');
  if (!['e_library', 'test_series'].includes(dataset)) throw new Error('Supported datasets: e_library, test_series');
  const testFolder = dataset === 'test_series' ? 'test-series-905' : 'ebook-client-905';
  const requestId = randomUUID();
  const input = path.resolve(option('--input', path.join(root, 'local-tests', testFolder, 'response.json')));
  const output = path.resolve(option('--output-dir', path.join(root, 'local-tests', testFolder, 'runs', requestId)));
  await fs.mkdir(output, { recursive: true, mode: 0o700 });
  const response = JSON.parse((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
  const rows = prepare(response, dataset);
  const payload = Buffer.from(JSON.stringify(rows));
  const manifestFile = path.join(output, 'sent-manifest.json');
  await fs.writeFile(manifestFile, payload, { mode: 0o600 });
  console.log('SOURCE_ROWS=' + rows.length);
  console.log('CLIENT_ID=' + clientId + ' REQUESTER_ID=' + requesterId);
  console.log('REQUEST_ID=' + requestId);
  console.log('SENT_MANIFEST=' + manifestFile);
  console.log('OUTPUT_DIR=' + output);
  if (args.includes('--dry-run')) { console.log('DRY RUN: no requests sent.'); return; }

  const base = new URL(option('--url', process.env.EXPORT_SERVICE_INTERNAL_URL || process.env.PUBLIC_URL || 'https://exports.edugorilla.org'));
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/')
    throw new Error('Use an HTTPS export server origin');
  const token = process.env.EXPORT_INTERNAL_TOKEN || process.env.INTERNAL_TOKEN;
  const secret = process.env.EXPORT_HMAC_SECRET || process.env.HMAC_SECRET;
  if (!token || !secret || token.length < 32 || secret.length < 32) throw new Error('Missing export Bearer/HMAC credentials in the environment');
  const context = { client_id: clientId, requester_id: requesterId,
    requester_name: option('--requester-name', response.result?.user?.name || 'Export test'), requester_access_level: level };
  async function post(route, body, upload) {
    const raw = Buffer.from(JSON.stringify(body));
    const timestamp = new Date().toISOString(), nonce = randomUUID();
    const signature = createHmac('sha256', secret).update(timestamp + '.' + nonce + '.').update(raw).digest('hex');
    const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token,
      'X-Request-Id': body.request_id || randomUUID(), 'X-Internal-Export-Timestamp': timestamp,
      'X-Internal-Export-Nonce': nonce, 'X-Internal-Export-Signature': signature };
    if (upload) headers['X-Export-Manifest'] = raw.toString('base64url');
    const res = await fetch(new URL(route, base), { method: 'POST', headers, body: upload || raw,
      redirect: 'error', signal: AbortSignal.timeout(120000) });
    console.log('POST ' + route + ' -> HTTP ' + res.status);
    const result = await res.json();
    if (!res.ok) {
      const code = typeof result.error === 'string' && /^[a-z0-9_]+$/.test(result.error) ? result.error : 'request_failed';
      throw new Error('Export server rejected request: ' + code);
    }
    return result;
  }

  const envelope = { ...context, request_id: requestId, requested_at: new Date().toISOString(), dataset_key: dataset,
    manifest_bytes: payload.length, manifest_sha256: createHash('sha256').update(payload).digest('hex'), source_record_count: rows.length };
  await save(path.join(output, 'request-metadata.json'), envelope);
  const created = await post('/internal/exports/create-upload', envelope, payload);
  await save(path.join(output, 'create-response.json'), created);
  if (!created.created || !created.job?.id) throw new Error('No new job created: this client may already have an active export. See create-response.json.');
  const exportId = created.job.id;
  console.log('EXPORT_ID=' + exportId);
  console.log('Export requested. The worker creates the ZIP asynchronously.');
  const deadline = Date.now() + integer(option('--wait-seconds', 3600), 'wait-seconds') * 1000;
  const interval = integer(option('--poll-seconds', 5), 'poll-seconds') * 1000;
  let completed;
  while (Date.now() < deadline) {
    // The existing server status endpoint is POST, not GET.
    const status = await post('/internal/exports/status', context);
    await save(path.join(output, 'status-response.json'), status);
    const job = [...(status.active_jobs || []), ...(status.previous_exports || [])].find(job => job.id === exportId);
    if (!job) throw new Error('Created job absent from status; keep the saved export ID for diagnosis');
    console.log('STATUS=' + job.status + ' PROGRESS=' + job.progress_percent + '% READY=' + job.downloaded_count +
      '/' + job.file_count + ' FAILED=' + job.failed_count + ' BYTES=' + job.downloaded_bytes + '/' + job.total_bytes);
    if (job.status === 'failed' || job.status === 'expired') throw new Error('Export ' + job.status + '; check worker logs for export ' + exportId);
    if (['completed', 'completed_with_warnings'].includes(job.status)) { completed = job; break; }
    await sleep(interval);
  }
  if (!completed) throw new Error('Wait timed out; the job continues on the server. See saved export ID.');
  if (!completed.parts?.length) throw new Error('Completed export has no ZIP parts');
  // Obtain a fresh ticket immediately before each GET, so earlier large parts
  // do not exhaust later parts' short download-link lifetimes.
  for (const [index, part] of completed.parts.entries()) {
    const ticket = await post('/internal/exports/' + exportId + '/download-ticket', { ...context, part_id: part.id });
    if (typeof ticket.ticket !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(ticket.ticket)) throw new Error('Invalid download ticket');
    const url = new URL('/api/v1/download/' + ticket.ticket, base);
    const filename = path.join(output, 'export-' + exportId + '-part-' + (index + 1) + '.zip');
    const temporary = filename + '.part';
    console.log('GET ZIP part ' + (index + 1) + ' (signed URL withheld)');
    try {
      const download = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6 * 3600000) });
      if (!download.ok || !download.body) throw new Error('ZIP download HTTP ' + download.status);
      await pipeline(Readable.fromWeb(download.body), createWriteStream(temporary, { flags: 'wx', mode: 0o600 }));
      const size = (await fs.stat(temporary)).size;
      if (Number.isFinite(Number(part.size_bytes)) && size !== Number(part.size_bytes)) throw new Error('ZIP byte-size mismatch');
      await fs.rename(temporary, filename);
      console.log('DOWNLOADED=' + filename + ' BYTES=' + size);
    } catch (error) { await fs.rm(temporary, { force: true }); throw error; }
  }
  console.log('DONE: ' + completed.status + '; downloaded all ZIP parts.');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => {
  // Do not dump fetch exception causes: they may contain ticket URLs.
  const message = typeof error.message === 'string' && !/Bearer|https?:\/\//i.test(error.message)
    ? error.message : 'Request failed; inspect the saved responses and server logs.';
  console.error('FAIL: ' + message);
  process.exitCode = 1;
});
```

## export-service/test/test-pdf.test.js

SHA-256: 3a044e1b9ff0739aac5a613aa3b042863f306aed628c6932c5e89b07bd36720b

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { normalizeTest } from '../src/test-data.js';
import { TestPdfRenderer } from '../src/test-pdf.js';
import { Repositories, validateManifest } from '../src/repositories.js';

function fixture() {
  return { test_id: 1, test_name: 'Test', section_id: 2, total_question_count: 2, lang_supported: '["1","2"]',
    qdata: JSON.stringify({ sec_details: [{ sec_id: 'internal', sec_name: { '1': 'Section', '2': 'Section' }, sec_questions: [
      { qid: 'question', qtmpl: 1, max_marks: 2, neg_marks: 0.5,
        que: { '1': { q_string: '<b>Question</b>', q_option: ['One', 'Two'] },
          '2': { q_string: 'प्रश्न', q_option: ['एक', 'दो'] } } }
    ] }] }),
    answer: JSON.stringify({ internal: { question: { '1': [[0,1], '<p>Solution</p>'], '2': [[0,1], '<p>उत्तर</p>'] } } }) };
}
test('test normalization matches answers by section/qid and reports declared-count mismatch', () => {
  const row = fixture(), normalized = normalizeTest(row);
  assert.deepEqual(normalized.languages, ['1', '2']);
  assert.equal(normalized.questionCount, 1);
  assert.equal(normalized.answers.internal.question['1'][0][1], 1);
  assert.deepEqual(normalized.warnings, [{ code: 'question_count_mismatch', declared: 2, actual: 1 }]);
  for (const broken of [{ ...row, answer: '{}' }, { ...row, qdata: '{broken' },
    { ...row, lang_supported: '["3"]' }, { ...row, has_passage: true }]) assert.throws(() => normalizeTest(broken), error => error.code === 'invalid_test_record');
  const qdata = JSON.parse(row.qdata); qdata.sec_details[0].sec_questions[0].qtmpl = 99;
  assert.throws(() => normalizeTest({ ...row, qdata }), error => error.diagnostics.reason === 'unsupported_question_template');
});
test('PDF HTML strips scripts/event handlers and regenerates TeX/MathML as SVG', async () => {
  const renderer = new TestPdfRenderer();
  const html = await renderer.html('<script>alert(1)</script><b onclick="evil()">text</b>' +
    '<span class="MathJax">STALE_LAYOUT</span><script type="math/tex">\\frac{1}{2}</script>' +
    '<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi><mo>+</mo><mn>1</mn></math>');
  assert.ok(html.includes('<svg'));
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('onclick'));
  assert.ok(!html.includes('STALE_LAYOUT'));
  assert.ok(!html.includes('data-export-math'));
  await assert.rejects(renderer.html('<img src="http://127.0.0.1/private">'), error => error.code === 'pdf_asset_denied');
  const document = await renderer.document(normalizeTest(fixture()), '2');
  assert.ok(document.includes('प्रश्न')); assert.ok(document.includes('Answer: B'));
  assert.ok(document.includes('Source metadata lists 2 questions'));
});
test('JSON test upload imports one artifact per language and counts source rows separately', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-pdf-import-'));
  const filename = path.join(root, 'tests.json'), inserted = [], statements = [], jobId = randomUUID();
  const settings = { ttlHours: 72, maxSourceBytes: 2 ** 40 };
  const row = fixture(), payload = JSON.stringify([row]);
  const body = { client_id: 905, requester_id: 6076501, requester_access_level: 4, requester_name: 'Admin',
    dataset_key: 'test_series', requested_at: new Date().toISOString(), request_id: randomUUID(),
    source_record_count: 1, manifest_bytes: Buffer.byteLength(payload), manifest_sha256: 'a'.repeat(64), manifest_format: 'sql_rows_json' };
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, values) {
    statements.push(sql);
    if (sql.startsWith('INSERT INTO export_jobs')) return { rows: [{ id: jobId, client_id: 905 }] };
    if (sql.startsWith('INSERT INTO export_files')) { inserted.push(values); return { rows: [{ id: values[0] }] }; }
    if (sql.startsWith('UPDATE export_jobs')) return { rows: [{ id: jobId, file_count: values[1], status: 'queued' }] };
    return { rows: [] };
  } };
  const repo = new Repositories(db, settings); repo.serialize = async job => job;
  try {
    await fs.writeFile(filename, payload);
    assert.equal((await validateManifest(body, filename, settings)).recordCount, 1);
    const result = await repo.importManifest(body, filename);
    assert.equal(result.job.file_count, 2);
    assert.deepEqual(inserted.map(values => values[5]), ['English.pdf', 'Hindi.pdf']);
    assert.deepEqual(JSON.parse(inserted[0][6].toString()), row);
    assert.equal(JSON.parse(inserted[0][7]).pdf_test, true);
    assert.ok(statements.includes('COMMIT'));
    await assert.rejects(repo.importManifest({ ...body, source_record_count: 2 }, filename), error => error.code === 'manifest_count_mismatch');
    assert.equal(statements.at(-1), 'ROLLBACK');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
```
