import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { probe } from '../scripts/probe-test-series.js';

test('client probe checks v3 routing without a valid reservation', async () => {
  const requests = [];
  const fetcher = async (url, options = {}) => {
    requests.push({ url, options });
    if (url.endsWith('/ready')) return { ok: true, status: 200,
      json: async () => ({ ok: true, release: 'v3', workerRelease: 'v3' }) };
    if (url.endsWith('/status')) return { status: 200,
      json: async () => ({ can_create_export: false, active_jobs: [{ id: 'video-job',
        dataset_key: 'video_courses', status: 'downloading', downloaded_count: 246,
        file_count: 7461, failed_count: 49 }] }) };
    return { status: 400, json: async () => ({ error: 'invalid_test_series_reservation' }) };
  };
  const token = 't'.repeat(32), secret = 's'.repeat(32);
  const result = await probe({ clientId: 1, origin: 'http://127.0.0.1:3100', token, secret, fetcher });
  assert.equal(result.active[0].dataset_key, 'video_courses');
  assert.deepEqual(requests.map(request => new URL(request.url).pathname),
    ['/ready', '/internal/exports/status', '/internal/exports/test-series-create']);
  for (const { options } of requests.slice(1)) {
    assert.equal(options.headers.authorization, 'Bearer ' + token);
    const expected = createHmac('sha256', secret)
      .update(`${options.headers['x-internal-export-timestamp']}.${options.headers['x-internal-export-nonce']}.`)
      .update(options.body).digest('hex');
    assert.equal(options.headers['x-internal-export-signature'], expected);
  }
  const reservation = JSON.parse(requests[2].options.body.toString());
  assert.equal(reservation.client_id, 1);
  assert.deepEqual(reservation.files, [{}]);
});

test('client probe identifies an undeployed v3 route', async () => {
  const fetcher = async url => url.endsWith('/ready')
    ? { ok: true, status: 200, json: async () => ({ ok: true }) }
    : url.endsWith('/status')
      ? { status: 200, json: async () => ({ active_jobs: [] }) }
      : { status: 404, json: async () => ({}) };
  await assert.rejects(probe({ clientId: 1, origin: 'http://127.0.0.1:3100',
    token: 't'.repeat(32), secret: 's'.repeat(32), fetcher }), /route is absent/);
});
