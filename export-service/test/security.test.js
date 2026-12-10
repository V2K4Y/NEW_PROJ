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
