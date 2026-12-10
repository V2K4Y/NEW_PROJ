// Standalone client-905 E-Library test. No source DB, migrations or Dropbox token needed here.
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID, createHash, createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error('Missing ' + name);
  return args[index + 1];
}
function integer(value, name, min = 1) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min) throw new Error('Invalid ' + name);
  return number;
}
async function save(filename, value) {
  await fs.writeFile(filename, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
}
export function prepare(response, dataset = 'e_library') {
  const data = typeof response.result?.data === 'string' ? JSON.parse(response.result.data) : response.result?.data;
  if (!Array.isArray(data?.rows)) throw new Error('Expected result.data.rows in the saved response');
  if (!data.rows.length) throw new Error('No source rows to export');
  if (dataset === 'test_series') return data.rows;
  return data.rows.map((row, index) => {
    const mb = row.dropbox_file_size == null ? null : Number(row.dropbox_file_size);
    if (mb !== null && (!Number.isFinite(mb) || mb < 0)) throw new Error('Invalid MB value at row ' + (index + 1));
    if (typeof row.dropbox_file_path !== 'string' || !row.dropbox_file_path.startsWith('/'))
      throw new Error('Invalid source path at row ' + (index + 1));
    // The supplied query aliases differ from the deployed query. Adapt names
    // locally; preserve the source response separately and every path exactly.
    const { course_name, folder_name, ...rest } = row;
    if (typeof course_name !== 'string') throw new Error('Missing course_name at row ' + (index + 1));
    return { ...rest, folder_name: course_name, parent_folder_name: folder_name,
      dropbox_file_size: mb };
  });
}
export async function main() {
  const clientId = integer(option('--client-id', 905), 'client-id', 0);
  const requesterId = integer(option('--requester-id', 6076501), 'requester-id');
  const level = integer(option('--requester-level', 4), 'requester-level', 0);
  if (level > 5) throw new Error('Invalid requester-level');
  const dataset = option('--dataset', 'e_library');
  if (!['e_library', 'test_series'].includes(dataset)) throw new Error('Supported datasets: e_library, test_series');
  const testFolder = dataset === 'test_series' ? 'test-series-905' : 'ebook-client-905';
  const requestId = randomUUID();
  const input = path.resolve(option('--input', path.join(root, 'local-tests', testFolder, 'response.json')));
  const output = path.resolve(option('--output-dir', path.join(root, 'local-tests', testFolder, 'runs', requestId)));
  await fs.mkdir(output, { recursive: true, mode: 0o700 });
  const response = JSON.parse((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
  const rows = prepare(response, dataset);
  const payload = Buffer.from(JSON.stringify(rows));
  const manifestFile = path.join(output, 'sent-manifest.json');
  await fs.writeFile(manifestFile, payload, { mode: 0o600 });
  console.log('SOURCE_ROWS=' + rows.length);
  console.log('CLIENT_ID=' + clientId + ' REQUESTER_ID=' + requesterId);
  console.log('REQUEST_ID=' + requestId);
  console.log('SENT_MANIFEST=' + manifestFile);
  console.log('OUTPUT_DIR=' + output);
  if (args.includes('--dry-run')) { console.log('DRY RUN: no requests sent.'); return; }

  const base = new URL(option('--url', process.env.EXPORT_SERVICE_INTERNAL_URL || process.env.PUBLIC_URL || 'https://exports.edugorilla.org'));
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/')
    throw new Error('Use an HTTPS export server origin');
  const token = process.env.EXPORT_INTERNAL_TOKEN || process.env.INTERNAL_TOKEN;
  const secret = process.env.EXPORT_HMAC_SECRET || process.env.HMAC_SECRET;
  if (!token || !secret || token.length < 32 || secret.length < 32) throw new Error('Missing export Bearer/HMAC credentials in the environment');
  const context = { client_id: clientId, requester_id: requesterId,
    requester_name: option('--requester-name', response.result?.user?.name || 'Export test'), requester_access_level: level };
  async function post(route, body, upload) {
    const raw = Buffer.from(JSON.stringify(body));
    const timestamp = new Date().toISOString(), nonce = randomUUID();
    const signature = createHmac('sha256', secret).update(timestamp + '.' + nonce + '.').update(raw).digest('hex');
    const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token,
      'X-Request-Id': body.request_id || randomUUID(), 'X-Internal-Export-Timestamp': timestamp,
      'X-Internal-Export-Nonce': nonce, 'X-Internal-Export-Signature': signature };
    if (upload) headers['X-Export-Manifest'] = raw.toString('base64url');
    const res = await fetch(new URL(route, base), { method: 'POST', headers, body: upload || raw,
      redirect: 'error', signal: AbortSignal.timeout(120000) });
    console.log('POST ' + route + ' -> HTTP ' + res.status);
    const result = await res.json();
    if (!res.ok) {
      const code = typeof result.error === 'string' && /^[a-z0-9_]+$/.test(result.error) ? result.error : 'request_failed';
      throw new Error('Export server rejected request: ' + code);
    }
    return result;
  }

  const envelope = { ...context, request_id: requestId, requested_at: new Date().toISOString(), dataset_key: dataset,
    manifest_bytes: payload.length, manifest_sha256: createHash('sha256').update(payload).digest('hex'), source_record_count: rows.length };
  await save(path.join(output, 'request-metadata.json'), envelope);
  const created = await post('/internal/exports/create-upload', envelope, payload);
  await save(path.join(output, 'create-response.json'), created);
  if (!created.created || !created.job?.id) throw new Error('No new job created: this client may already have an active export. See create-response.json.');
  const exportId = created.job.id;
  console.log('EXPORT_ID=' + exportId);
  console.log('Export requested. The worker creates the ZIP asynchronously.');
  const deadline = Date.now() + integer(option('--wait-seconds', 3600), 'wait-seconds') * 1000;
  const interval = integer(option('--poll-seconds', 5), 'poll-seconds') * 1000;
  let completed;
  while (Date.now() < deadline) {
    // The existing server status endpoint is POST, not GET.
    const status = await post('/internal/exports/status', context);
    await save(path.join(output, 'status-response.json'), status);
    const job = [...(status.active_jobs || []), ...(status.previous_exports || [])].find(job => job.id === exportId);
    if (!job) throw new Error('Created job absent from status; keep the saved export ID for diagnosis');
    console.log('STATUS=' + job.status + ' PROGRESS=' + job.progress_percent + '% READY=' + job.downloaded_count +
      '/' + job.file_count + ' FAILED=' + job.failed_count + ' BYTES=' + job.downloaded_bytes + '/' + job.total_bytes);
    if (job.status === 'failed' || job.status === 'expired') throw new Error('Export ' + job.status + '; check worker logs for export ' + exportId);
    if (['completed', 'completed_with_warnings'].includes(job.status)) { completed = job; break; }
    await sleep(interval);
  }
  if (!completed) throw new Error('Wait timed out; the job continues on the server. See saved export ID.');
  if (!completed.parts?.length) throw new Error('Completed export has no ZIP parts');
  // Obtain a fresh ticket immediately before each GET, so earlier large parts
  // do not exhaust later parts' short download-link lifetimes.
  for (const [index, part] of completed.parts.entries()) {
    const ticket = await post('/internal/exports/' + exportId + '/download-ticket', { ...context, part_id: part.id });
    if (typeof ticket.ticket !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(ticket.ticket)) throw new Error('Invalid download ticket');
    const url = new URL('/api/v1/download/' + ticket.ticket, base);
    const filename = path.join(output, 'export-' + exportId + '-part-' + (index + 1) + '.zip');
    const temporary = filename + '.part';
    console.log('GET ZIP part ' + (index + 1) + ' (signed URL withheld)');
    try {
      const download = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6 * 3600000) });
      if (!download.ok || !download.body) throw new Error('ZIP download HTTP ' + download.status);
      await pipeline(Readable.fromWeb(download.body), createWriteStream(temporary, { flags: 'wx', mode: 0o600 }));
      const size = (await fs.stat(temporary)).size;
      if (Number.isFinite(Number(part.size_bytes)) && size !== Number(part.size_bytes)) throw new Error('ZIP byte-size mismatch');
      await fs.rename(temporary, filename);
      console.log('DOWNLOADED=' + filename + ' BYTES=' + size);
    } catch (error) { await fs.rm(temporary, { force: true }); throw error; }
  }
  console.log('DONE: ' + completed.status + '; downloaded all ZIP parts.');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => {
  // Do not dump fetch exception causes: they may contain ticket URLs.
  const message = typeof error.message === 'string' && !/Bearer|https?:\/\//i.test(error.message)
    ? error.message : 'Request failed; inspect the saved responses and server logs.';
  console.error('FAIL: ' + message);
  process.exitCode = 1;
});
