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
  previousTokens: [], previousHmac: [], previousTickets: [], ticketTtl: 120, bodyLimit: 1048576,
  publicUrl: 'https://exports.example.com' };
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
    repo: { async status(client) { return { client, previous_exports: [{ id: exportId, parts: [
      { id: partId, can_download: true, part_number: 1 } ] }] }; }, async authorizedPart(client, exp, p) {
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
    const statusRaw = JSON.stringify(valid);
    const status = await app.inject({ method: 'POST', url: '/internal/exports/status',
      payload: statusRaw, headers: headers(statusRaw) });
    const readyPart = status.json().previous_exports[0].parts[0];
    assert.equal(readyPart.can_download, true);
    assert.match(readyPart.download_url, /^https:\/\/exports\.example\.com\/api\/v1\/download\//);
    assert.ok(Date.parse(readyPart.download_url_expires_at) > Date.now());
    const wrongRaw = JSON.stringify({ ...valid, client_id: 999 });
    const wrongStatus = await app.inject({ method: 'POST', url: '/internal/exports/status',
      payload: wrongRaw, headers: headers(wrongRaw) });
    assert.equal(wrongStatus.json().previous_exports[0].parts[0].can_download, false);
    assert.equal(wrongStatus.json().previous_exports[0].parts[0].download_url, undefined);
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
