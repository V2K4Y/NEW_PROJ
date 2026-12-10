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
