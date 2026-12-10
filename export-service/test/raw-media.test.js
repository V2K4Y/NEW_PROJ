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

test('null and blank paths are skipped while manifest counts, bytes and record indices remain correct', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'null-media-'));
  const filename = path.join(root, 'manifest.json');
  const inserted = [], updates = [];
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, args) {
    if (sql.startsWith('INSERT INTO export_jobs')) return { rows: [{ id: randomUUID(), client_id: 1 }] };
    if (sql.startsWith('INSERT INTO export_files')) { inserted.push(args); return { rows: [{ file_size: args[10] }] }; }
    if (sql.startsWith('UPDATE export_jobs')) { updates.push(args); return { rows: [{ status: 'queued' }] }; }
    return { rows: [] };
  } };
  const repo = new Repositories(db, config); repo.serialize = async job => job;
  try {
    for (const dataset of ['video_courses', 'live_classes', 'e_library']) {
      const valid = { ...row, schedule_id: 99 };
      const payload = JSON.stringify([{ dropbox_file_path: null }, { dropbox_file_path: '' },
        { dropbox_file_path: ' \t\n' }, valid]);
      const body = { ...envelope(payload, dataset, 4), manifest_format: 'sql_rows_json' };
      await fs.writeFile(filename, payload);
      assert.deepEqual(await validateManifest(body, filename, config), {
        recordCount: 4, declaredSourceBytes: 2621440
      });
      const before = inserted.length;
      await repo.importManifest(body, filename);
      assert.equal(inserted.length - before, 1);
      assert.deepEqual(updates.at(-1).slice(1, 3), [1, 2621440]);
      await assert.rejects(validateManifest({ ...body, source_record_count: 1 }, filename, config),
        { code: 'manifest_count_mismatch' });
      await fs.writeFile(filename, JSON.stringify([{ dropbox_file_path: null }, { ...valid, dropbox_file_path: '../unsafe' }]));
      await assert.rejects(validateManifest({ ...body, source_record_count: 2 }, filename, config), error =>
        error.code === 'invalid_file' && error.diagnostics.recordIndex === 2);
    }
    const payload = JSON.stringify([{ dropbox_file_path: null }]);
    const body = { ...envelope(payload), manifest_format: 'sql_rows_json' };
    await fs.writeFile(filename, payload);
    assert.deepEqual(await validateManifest(body, filename, config), { recordCount: 1, declaredSourceBytes: 0 });
    const before = inserted.length;
    await repo.importManifest(body, filename);
    assert.equal(inserted.length, before);
    assert.deepEqual(updates.at(-1).slice(1, 3), [0, 0]);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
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
