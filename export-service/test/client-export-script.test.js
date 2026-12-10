import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHmac, createHash, randomUUID } from 'node:crypto';

test('standalone client script signs the manifest, polls its job and GETs the ZIP with a fresh ticket', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'client-script-'));
  const input = path.join(directory, 'response.json'), output = path.join(directory, 'output');
  const row = { course_id: 1, content_id: 2, course_name: 'Course', folder_name: null,
    file_name: 'Book', dropbox_file_path: '/exact/book.pdf', dropbox_file_size: '2.50', active: true };
  await fs.writeFile(input, JSON.stringify({ result: { user: { name: 'Admin' }, data: JSON.stringify({ rows: [row] }) } }));
  const previousArgs = process.argv, previousFetch = globalThis.fetch;
  const previousToken = process.env.EXPORT_INTERNAL_TOKEN, previousSecret = process.env.EXPORT_HMAC_SECRET;
  const log = console.log;
  const token = 'a'.repeat(32), secret = 'b'.repeat(32), jobId = randomUUID(), partId = randomUUID();
  const calls = [], zip = Buffer.from('test streamed ZIP bytes');
  try {
    process.argv = [process.execPath, 'test', '--input', input, '--output-dir', output];
    process.env.EXPORT_INTERNAL_TOKEN = token; process.env.EXPORT_HMAC_SECRET = secret;
    console.log = () => {};
    globalThis.fetch = async (url, options = {}) => {
      const route = new URL(url).pathname; calls.push([options.method || 'GET', route]);
      if ((options.method || 'GET') === 'GET') {
        assert.equal(route, '/api/v1/download/test.ticket');
        assert.equal(options.headers, undefined);
        return new Response(zip);
      }
      const raw = options.headers['X-Export-Manifest'] ? Buffer.from(options.headers['X-Export-Manifest'], 'base64url') : options.body;
      assert.equal(options.headers.Authorization, 'Bearer ' + token);
      assert.equal(options.headers['X-Internal-Export-Signature'], createHmac('sha256', secret)
        .update(options.headers['X-Internal-Export-Timestamp'] + '.' + options.headers['X-Internal-Export-Nonce'] + '.')
        .update(raw).digest('hex'));
      const body = JSON.parse(raw);
      assert.equal(body.client_id, 905); assert.equal(body.requester_id, 6076501);
      if (route.endsWith('create-upload')) {
        assert.equal(body.manifest_sha256, createHash('sha256').update(options.body).digest('hex'));
        const sent = JSON.parse(options.body);
        assert.equal(sent[0].dropbox_file_path, row.dropbox_file_path);
        assert.equal(sent[0].dropbox_file_size, 2.5);
        assert.equal(sent[0].folder_name, 'Course');
        assert.equal(sent[0].parent_folder_name, null);
        return Response.json({ created: true, job: { id: jobId, status: 'queued' } });
      }
      if (route.endsWith('/status')) return Response.json({ active_jobs: [], previous_exports: [{ id: jobId,
        status: 'completed', progress_percent: 100, file_count: 1, downloaded_count: 1, failed_count: 0,
        parts: [{ id: partId, size_bytes: zip.length }] }] });
      assert.equal(route, '/internal/exports/' + jobId + '/download-ticket');
      assert.equal(body.part_id, partId);
      return Response.json({ ticket: 'test.ticket' });
    };
    const { main } = await import('../scripts/test-client-export.js');
    await main();
    assert.deepEqual(calls.map(call => call[0]), ['POST', 'POST', 'POST', 'GET']);
    assert.deepEqual(await fs.readFile(path.join(output, 'export-' + jobId + '-part-1.zip')), zip);
    assert.equal(JSON.parse(await fs.readFile(input, 'utf8')).result.data, JSON.stringify({ rows: [row] }));
  } finally {
    process.argv = previousArgs; globalThis.fetch = previousFetch; console.log = log;
    if (previousToken === undefined) delete process.env.EXPORT_INTERNAL_TOKEN; else process.env.EXPORT_INTERNAL_TOKEN = previousToken;
    if (previousSecret === undefined) delete process.env.EXPORT_HMAC_SECRET; else process.env.EXPORT_HMAC_SECRET = previousSecret;
    await fs.rm(directory, { recursive: true, force: true });
  }
});
