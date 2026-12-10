// Check the live Test Series API for a client without reserving an export job.
// Run with: node --env-file=/etc/export-service/export.env scripts/probe-test-series.js --client-id 1
import { createHmac, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

function option(args, name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing ${name}`);
  return args[index + 1];
}

function safeOrigin(value) {
  const url = new URL(value);
  const loopback = url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((!loopback && url.protocol !== 'https:') || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) throw new Error('Use a loopback HTTP or HTTPS origin');
  return url.origin;
}

export async function probe({ clientId, origin, token, secret, fetcher = fetch }) {
  if (!Number.isSafeInteger(clientId) || clientId < 0) throw new Error('Invalid client ID');
  if (!token || !secret || token.length < 32 || secret.length < 32) {
    throw new Error('INTERNAL_TOKEN and HMAC_SECRET must be loaded from export.env');
  }
  const base = safeOrigin(origin);
  const readyResponse = await fetcher(base + '/ready', { signal: AbortSignal.timeout(10000) });
  const ready = await readyResponse.json();
  console.log(`READINESS HTTP ${readyResponse.status} release=${ready.release || 'unknown'} worker=${ready.workerRelease || 'unknown'}`);
  if (!readyResponse.ok || ready.ok !== true) throw new Error('Export API or worker is not ready');

  async function post(route, body) {
    const raw = Buffer.from(JSON.stringify(body));
    const timestamp = new Date().toISOString(), nonce = randomUUID(), requestId = randomUUID();
    const signature = createHmac('sha256', secret).update(`${timestamp}.${nonce}.`).update(raw).digest('hex');
    const response = await fetcher(base + route, { method: 'POST', body: raw,
      redirect: 'error', signal: AbortSignal.timeout(10000), headers: {
        'content-type': 'application/json', authorization: 'Bearer ' + token,
        'x-request-id': requestId, 'x-internal-export-timestamp': timestamp,
        'x-internal-export-nonce': nonce, 'x-internal-export-signature': signature,
      } });
    let result;
    try { result = await response.json(); } catch { result = {}; }
    return { status: response.status, result };
  }

  const identity = { client_id: clientId, requester_id: 1, requester_access_level: 5 };
  const status = await post('/internal/exports/status', identity);
  if (status.status !== 200) throw new Error(`Client status failed: HTTP ${status.status} ${status.result.error || ''}`);
  const active = status.result.active_jobs || [];
  console.log(`CLIENT ${clientId}: ${active.length} active export(s); can_create_export=${status.result.can_create_export}`);
  for (const job of active) {
    console.log(`ACTIVE ${job.id} ${job.dataset_key} ${job.status} ready=${job.downloaded_count}/${job.file_count} failed=${job.failed_count}`);
  }

  // The v3 route checks this payload before repo.create. HTTP 400 with this exact
  // code proves routing, authentication, and JSON validation without a DB write.
  const invalidReservation = { ...identity, request_id: randomUUID(), requested_at: new Date().toISOString(),
    requester_name: 'Read-only Test Series probe', dataset_key: 'test_series', files: [{}] };
  const route = await post('/internal/exports/test-series-create', invalidReservation);
  console.log(`TEST SERIES ROUTE HTTP ${route.status} code=${route.result.error || 'none'}`);
  if (route.status === 400 && route.result.error === 'invalid_test_series_reservation') {
    console.log('PASS: Test Series v3 route is listening; no export job was created.');
    return { ready, active };
  }
  if (route.status === 404) throw new Error('Test Series v3 route is absent; staged code has not been activated');
  throw new Error(`Test Series v3 probe failed: HTTP ${route.status} ${route.result.error || ''}`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const clientId = Number(option(args, '--client-id', '1'));
  const origin = option(args, '--url', 'http://127.0.0.1:3100');
  probe({ clientId, origin, token: process.env.INTERNAL_TOKEN, secret: process.env.HMAC_SECRET })
    .catch(error => { console.error('FAIL:', error.message); process.exitCode = 1; });
}
