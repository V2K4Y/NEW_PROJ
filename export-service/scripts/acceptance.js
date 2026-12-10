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
