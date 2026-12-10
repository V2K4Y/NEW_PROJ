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

test('signed Test Series batch uploads stream JSON beyond the normal body limit', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-series-upload-'));
  const payload = JSON.stringify([{ test_id: 7, qdata: 'x'.repeat(config.bodyLimit) }]);
  const body = envelope(payload, { dataset_key: 'test_series', export_id: randomUUID(), sequence: 0, source_record_count: 1 });
  let imported = 0;
  const app = buildApp({ config: { ...config, root }, log: pino({ enabled: false }), db: {}, queue: {},
    redis: { async set() { return 'OK'; }, async incr() { return 1; }, async expire() {} },
    upload: (request, settings) => receiveManifest(request, settings, async () => {}),
    checkSpace: async () => {},
    repo: { async importTestSeriesChunk(envelope, filename) {
      assert.equal(envelope.export_id, body.export_id);
      assert.equal(envelope.manifest_format, 'sql_rows_json');
      assert.equal(await fs.readFile(filename, 'utf8'), payload);
      imported++;
      return { accepted: true };
    } },
  });
  try {
    const post = fields => app.inject({ method: 'POST', url: '/internal/exports/test-series-chunk', payload,
      headers: { ...headers(fields), 'content-type': 'application/json' } });
    assert.ok(Buffer.byteLength(payload) > config.bodyLimit);
    const wrongDigest = await post({ ...body, manifest_sha256: '0'.repeat(64) });
    assert.equal(wrongDigest.statusCode, 400, wrongDigest.body);
    assert.equal(imported, 0);
    const accepted = await post(body);
    assert.equal(accepted.statusCode, 200, accepted.body);
    assert.deepEqual(accepted.json(), { accepted: true });
    assert.equal(imported, 1);
    assert.deepEqual(await fs.readdir(path.join(root, '.uploads')), []);
  } finally { await app.close(); await fs.rm(root, { recursive: true, force: true }); }
});

test('the Test Series reservation route only reserves an empty Test Series job', async () => {
  let reserved = 0;
  const app = buildApp({ config, log: pino({ enabled: false }), db: {}, queue: {},
    redis: { async set() { return 'OK'; }, async incr() { return 1; }, async expire() {} },
    repo: { async create(body, requestId) {
      reserved++;
      assert.equal(requestId, body.request_id);
      return { created: true, job: { id: randomUUID(), status: 'manifest_building' } };
    } },
  });
  const body = { client_id: 123, requester_id: 456, requester_name: 'Admin', requester_access_level: 1,
    dataset_key: 'test_series', requested_at: new Date().toISOString(), request_id: randomUUID(), files: [] };
  try {
    const unauthenticated = await app.inject({ method: 'POST', url: '/internal/exports/test-series-create',
      payload: '{}', headers: { 'content-type': 'application/json' } });
    assert.equal(unauthenticated.statusCode, 401);
    const post = fields => {
      const { 'x-export-manifest': ignored, ...signed } = headers(fields);
      return app.inject({ method: 'POST', url: '/internal/exports/test-series-create', payload: JSON.stringify(fields),
        headers: { ...signed, 'content-type': 'application/json' } });
    };
    assert.equal((await post({ ...body, dataset_key: 'e_library' })).statusCode, 400);
    assert.equal((await post({ ...body, files: [{}] })).statusCode, 400);
    const result = await post(body);
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(result.json().job.status, 'manifest_building');
    assert.equal(reserved, 1);
  } finally { await app.close(); }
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

test('failed status includes the worker stage and grouped file failure causes', async () => {
  const job = { id: randomUUID(), request_id: randomUUID(), status: 'failed', error_code: 'all_sources_unavailable',
    file_count: 58, downloaded_count: 0, failed_count: 58, total_bytes: 1000, downloaded_bytes: 0,
    expires_at: new Date(Date.now() + 60000) };
  const repo = new Repositories({ async query(sql) {
    if (sql.includes('FROM export_parts')) return { rows: [] };
    if (sql.includes('FROM export_files')) return { rows: [{ error_code: 'dropbox_file_missing', record_count: 58 }] };
    return { rows: [] };
  } }, config);
  const data = await repo.serialize(job);
  assert.deepEqual(data.diagnostic, { request_id: job.request_id, source: 'export_server',
    stage: 'source_processing', error_code: 'all_sources_unavailable', reason: 'source_records_failed',
    file_failures: [{ error_code: 'dropbox_file_missing', record_count: 58 }] });
});

test('a Test Series abort preserves the transfer failure in job status', async () => {
  const job = { id: randomUUID(), request_id: randomUUID(), client_id: 123, requester_id: 456,
    dataset_key: 'test_series', status: 'manifest_building', file_count: 0, downloaded_count: 0, failed_count: 0,
    expires_at: new Date(Date.now() + 60000) };
  const db = { async connect() { return { query: db.query, release() {} }; },
    async query(sql, args) {
      if (sql.startsWith('SELECT * FROM export_jobs')) return { rows: [job] };
      if (sql.startsWith("UPDATE export_jobs SET status='failed'")) {
        job.status = 'failed';
        job.error_code = args[1];
      }
      return { rows: [] };
    },
  };
  const repo = new Repositories(db, config);
  const identity = { client_id: 123, requester_id: 456, requester_access_level: 1 };
  await repo.abort(job.id, identity, job.request_id);
  assert.equal((await repo.serialize(job)).diagnostic.stage, 'manifest_transfer');
  job.status = 'manifest_building';
  await repo.abort(job.id, { ...identity, transfer_failure: {
    source: 'export_server', stage: 'manifest_import', code: 'invalid_test_record',
    field: 'qdata', reason: 'missing_question_language', record_index: 3,
    chunk_sequence: 2, test_id: 87440,
  } }, job.request_id);
  assert.deepEqual((await repo.serialize(job)).diagnostic, {
    request_id: job.request_id, source: 'export_server', stage: 'manifest_import',
    error_code: 'invalid_test_record', reason: 'missing_question_language', field: 'qdata',
    record_index: 3, chunk_sequence: 2, test_id: 87440, file_failures: [],
  });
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
