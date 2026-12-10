import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { randomUUID, createHash } from 'node:crypto';
import pino from 'pino';
import { buildApp } from '../src/app.js';
import { signature } from '../src/auth.js';
import { receiveManifest } from '../src/upload.js';
import { RELEASE } from '../src/release.js';
import { validateFileAt } from '../src/repositories.js';
import { cleanupManifests, writeProcessingManifest } from '../src/manifests.js';
import { sourceError } from '../src/dropbox.js';
import { terminalFailure } from '../src/worker.js';

const config = { internalToken: 'a'.repeat(32), hmacSecret: 'b'.repeat(32), ticketSecret: 'c'.repeat(32),
  previousTokens: [], previousHmac: [], previousTickets: [], bodyLimit: 1048576,
  maxSourceBytes: 2 ** 40, publicUrl: 'https://exports.example.com' };
const good = { source_file_id: 'ebook:24', file_size: 0, file_name: 'Book.pdf', folder_path: ['E-Library'],
  dropbox_file_path: '/static/media/book.pdf' };
function uploadRequest(descriptors, route = '/internal/exports/validate-upload') {
  const payload = descriptors.map(row => JSON.stringify(row)).join('\n') + '\n';
  const body = { client_id: 1, requester_id: 1, requester_access_level: 5, requester_name: 'Operator',
    request_id: randomUUID(), requested_at: new Date().toISOString(), dataset_key: 'e_library',
    source_record_count: descriptors.length, manifest_bytes: Buffer.byteLength(payload),
    manifest_sha256: createHash('sha256').update(payload).digest('hex') };
  const raw = Buffer.from(JSON.stringify(body)), timestamp = new Date().toISOString(), nonce = randomUUID();
  return { body, request: { method: 'POST', url: route, payload, headers: {
    authorization: 'Bearer ' + config.internalToken, 'content-type': 'application/x-ndjson',
    'x-export-manifest': raw.toString('base64url'), 'x-request-id': body.request_id,
    'x-internal-export-timestamp': timestamp, 'x-internal-export-nonce': nonce,
    'x-internal-export-signature': signature(config.hmacSecret, timestamp, nonce, raw) } } };
}

test('path-only validation retains exact bytes, reports row/field failures and never creates jobs', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'upload-diagnostics-'));
  let output = '', queued = 0, imported = 0;
  const destination = new Writable({ write(chunk, encoding, callback) { output += chunk; callback(); } });
  const app = buildApp({ config: { ...config, root }, log: pino({ level: 'info' }, destination),
    db: {}, redis: { async set() { return 'OK'; }, async incr() { return 1; }, async expire() {} },
    queue: { async add() { queued++; } }, repo: { async importManifest() { imported++; } },
    checkSpace: async () => {}, upload: (request, settings) => receiveManifest(request, settings, async () => {}) });
  try {
    const success = uploadRequest([good]);
    let response = await app.inject(success.request);
    assert.equal(response.statusCode, 200, response.body);
    assert.equal(response.json().job_created, false);
    const archived = path.join(root, response.json().manifest_file);
    assert.equal(await fs.readFile(archived, 'utf8'), success.request.payload);
    assert.equal(createHash('sha256').update(await fs.readFile(archived)).digest('hex'), success.body.manifest_sha256);
    const bad = uploadRequest([good, { ...good, file_name: 'PRIVATE_FILENAME'.repeat(30) }]);
    response = await app.inject(bad.request);
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error, 'invalid_file');
    assert.equal(response.json().field, 'file_name');
    assert.equal(response.json().reason, 'too_long');
    assert.equal(response.json().recordIndex, 2);
    assert.equal(response.json().stage, 'manifest_validation');
    assert.equal(response.json().request_id, bad.body.request_id);
    assert.deepEqual(response.json().diagnostic, {
      request_id: bad.body.request_id, source: 'export_server',
      stage: 'manifest_validation', error_code: 'invalid_file',
      field: 'file_name', reason: 'too_long', record_index: 2
    });
    assert.equal(imported, 0); assert.equal(queued, 0);
    assert.equal((await fs.readdir(path.join(root, '.manifests'))).length, 2);
    assert.equal(output.includes('manifest_received'), true);
    assert.equal(output.includes('api_operation_failed'), true);
    assert.equal(output.includes('PRIVATE_FILENAME'), false);
    assert.equal(output.includes(config.internalToken), false);
    assert.deepEqual(await fs.readdir(path.join(root, '.uploads')), []);
  } finally { await app.close(); await fs.rm(root, { recursive: true, force: true }); }
});

test('readiness refuses mismatched worker release and accepts the matching path-only contract', async () => {
  let workerRelease = 'old-worker';
  const app = buildApp({ config, log: pino({ enabled: false }), mount: async () => {},
    db: { async query() {} }, redis: { async ping() {}, async get(key) {
      return key === 'export-worker-release' ? workerRelease : String(Date.now()); } }, queue: {}, repo: {} });
  try {
    let response = await app.inject({ method: 'GET', url: '/ready' });
    assert.equal(response.statusCode, 503);
    assert.equal(response.json().error, 'deployment_mismatch');
    workerRelease = RELEASE;
    response = await app.inject({ method: 'GET', url: '/ready' });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().storedDropboxIdRequired, false);
  } finally { await app.close(); }
});

test('processing snapshot records the actual path and resolved bytes without requiring stored IDs', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'processing-snapshot-'));
  const job = { id: randomUUID(), client_id: 1 };
  try {
    const repo = { async *files() { yield { ...good, id: randomUUID(), source_kind: 'dropbox',
      file_size: 123, status: 'pending', metadata: { dropbox_rev: 'rev1' } }; } };
    const saved = await writeProcessingManifest({ root }, repo, job);
    const row = JSON.parse(await fs.readFile(path.join(root, saved.relative), 'utf8'));
    assert.equal(row.dropbox_file_path, good.dropbox_file_path);
    assert.equal(row.actual_or_declared_bytes, 123);
    assert.equal(row.dropbox_file_id, undefined);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('archive cleanup preserves active job copies and expires rejected copies after 24 hours', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'archive-expiry-'));
  await fs.mkdir(path.join(root, '.manifests'));
  const accepted = randomUUID(), rejected = randomUUID();
  const now = Date.now();
  try {
    for (const id of [accepted, rejected]) {
      const filename = path.join(root, '.manifests', id + '-' + 'a'.repeat(64) + '.ndjson');
      await fs.writeFile(filename, '{}\n'); await fs.utimes(filename, new Date(now - 2 * 86400000), new Date(now - 2 * 86400000));
    }
    const db = { async query(sql, args) { return { rows: args[0] === accepted ? [{ expires_at: new Date(now + 86400000) }] : [] }; } };
    await cleanupManifests({ root }, db, null, now);
    assert.equal((await fs.readdir(path.join(root, '.manifests'))).length, 1);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('permanent failures stop retries and Dropbox conflicts retain the actual reason', () => {
  let error = sourceError({ status: 409, error: { error: { '.tag': 'path', path: { '.tag': 'not_found' } } } });
  assert.equal(error.code, 'dropbox_file_missing');
  error = sourceError({ status: 409, error: { error: { '.tag': 'not_allowed' } } });
  assert.equal(error.code, 'dropbox_conflict');
  assert.equal(error.diagnostics.errorTag, 'not_allowed');
  assert.equal(terminalFailure(error), true);
  assert.equal(terminalFailure(new Error('all_sources_unavailable')), true);
  assert.equal(terminalFailure(sourceError({ status: 503 })), false);
  assert.throws(() => validateFileAt({ ...good, file_size: -1 }, 4), error => error.diagnostics.recordIndex === 4);
});
