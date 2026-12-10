import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { TextDecoder } from 'node:util';
import { HttpError, identity, UUID } from './auth.js';
import { makeDirectories, resolveWithin, assertNoSymlinks } from './paths.js';
import { preflight } from './storage.js';

// Authenticate the small signed envelope before consuming an unlimited-size stream.
export function uploadEnvelope(request) {
  const encoded = request.headers['x-export-manifest'];
  if (typeof encoded !== 'string' || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new HttpError(400, 'invalid_manifest');
  request.rawBody = Buffer.from(encoded, 'base64url');
  let body;
  try {
    body = JSON.parse(request.rawBody.toString('utf8'), (key, value) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
      return value;
    });
  } catch { throw new HttpError(400, 'invalid_manifest'); }
  identity(body);
  if (!UUID.test(body.request_id || '') || body.request_id !== request.headers['x-request-id'] ||
      !/^[a-f0-9]{64}$/.test(body.manifest_sha256 || '') ||
      !Number.isSafeInteger(body.manifest_bytes) || body.manifest_bytes < 0 ||
      !Number.isSafeInteger(body.source_record_count) || body.source_record_count < 0) {
    throw new HttpError(400, 'invalid_manifest');
  }
  return body;
}

export async function receiveManifest(request, config, checkSpace = preflight) {
  const body = request.body;
  await checkSpace(config, body.manifest_bytes);
  await makeDirectories(config.root, '.uploads');
  const relative = `.uploads/${randomUUID()}.ndjson`;
  await assertNoSymlinks(config.root, '.uploads');
  const filename = resolveWithin(config.root, relative);
  const handle = await fs.open(filename, 'wx', 0o600);
  const digest = createHash('sha256');
  let bytes = 0, checked = 0;
  try {
    for await (const buffer of request.manifestStream) {
      bytes += buffer.length;
      if (bytes > body.manifest_bytes) throw new HttpError(400, 'manifest_length_mismatch', { expectedBytes: body.manifest_bytes, receivedBytes: bytes });
      digest.update(buffer);
      let offset = 0;
      while (offset < buffer.length) offset += (await handle.write(buffer, offset, buffer.length - offset)).bytesWritten;
      if (bytes - checked >= 67108864) {
        await checkSpace(config, 0);
        checked = bytes;
      }
    }
    if (bytes !== body.manifest_bytes) throw new HttpError(400, 'manifest_length_mismatch', { expectedBytes: body.manifest_bytes, receivedBytes: bytes });
    if (digest.digest('hex') !== body.manifest_sha256) throw new HttpError(400, 'manifest_digest_mismatch', { field: 'manifest_sha256', reason: 'received_bytes_hash_mismatch' });
    await handle.sync();
    return filename;
  } catch (error) {
    await fs.unlink(filename).catch(() => {});
    throw error;
  } finally { await handle.close(); }
}

// Media descriptors are small records. This is a per-record validation bound,
// not a total manifest upload limit. Structured data is handled as binary fragments.
export async function* mediaRecords(filename) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let pending = '', recordIndex = 0;
  for await (const buffer of createReadStream(filename)) {
    try { pending += decoder.decode(buffer, { stream: true }); }
    catch { throw new HttpError(400, 'invalid_manifest_encoding', { field: 'encoding', reason: 'invalid_utf8', recordIndex: recordIndex + 1 }); }
    let newline;
    while ((newline = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, newline);
      pending = pending.slice(newline + 1);
      recordIndex++;
      if (!line || Buffer.byteLength(line) > 1048576) throw new HttpError(400, 'invalid_manifest_record', { recordIndex, field: 'record', reason: 'empty_or_oversized_record' });
      try {
        yield JSON.parse(line, (key, value) => {
          if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
          return value;
        });
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, 'invalid_manifest_record', { recordIndex, field: 'record', reason: 'invalid_json_or_prototype_key' });
      }
    }
    if (Buffer.byteLength(pending) > 1048576) throw new HttpError(400, 'invalid_manifest_record', { recordIndex: recordIndex + 1, field: 'record', reason: 'oversized_record' });
  }
  try { pending += decoder.decode(); }
  catch { throw new HttpError(400, 'invalid_manifest_encoding', { field: 'encoding', reason: 'invalid_utf8' }); }
  if (pending) throw new HttpError(400, 'manifest_missing_newline', { recordIndex: recordIndex + 1, field: 'record', reason: 'final_newline_required' });
}

export async function* artifactFragments(filename) {
  // The stream highWaterMark bounds memory; these are internal storage pieces,
  // never separate HTTP calls and never a limit on total upload size.
  yield* createReadStream(filename, { highWaterMark: 131072 });
}

// Parse one complete SQL-row JSON array incrementally, without a total-size cap.
export async function* sqlRows(filename) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let state = 'start', pieces = [], depth = 0, quoted = false, escaped = false;
  let allowEnd = true, recordIndex = 0;
  const invalid = reason => new HttpError(400, 'invalid_manifest_record',
    { field: 'record', reason, recordIndex: recordIndex + 1 });
  async function* consume(chunk) {
    let recordStart = state === 'record' ? 0 : -1;
    for (let index = 0; index < chunk.length; index++) {
      const char = chunk[index];
      if (state === 'record') {
        if (quoted) {
          if (escaped) escaped = false;
          else if (char === '\\') escaped = true;
          else if (char === '"') quoted = false;
        } else {
          if (char === '"') quoted = true;
          else if (char === '{' || char === '[') depth++;
          else if (char === '}' || char === ']') depth--;
        }
        if (depth === 0) {
          pieces.push(chunk.slice(recordStart, index + 1));
          let row;
          try {
            row = JSON.parse(pieces.join(''), (key, value) => {
              if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('invalid_key');
              return value;
            });
          } catch { throw invalid('invalid_json_or_prototype_key'); }
          recordIndex++;
          pieces = [];
          recordStart = -1;
          state = 'delimiter';
          yield row;
        }
        continue;
      }
      if (/[ \t\r\n]/.test(char)) continue;
      if (state === 'start' && char === '[') { state = 'value'; continue; }
      if (state === 'value') {
        if (char === ']' && allowEnd) { state = 'end'; continue; }
        if (char === '{') { recordStart = index; depth = 1; state = 'record'; continue; }
      }
      if (state === 'delimiter') {
        if (char === ',') { state = 'value'; allowEnd = false; continue; }
        if (char === ']') { state = 'end'; continue; }
      }
      throw invalid('expected_json_object_array');
    }
    // Keep one slice per input buffer, not one concatenation per character.
    // A large individual SQL row otherwise builds millions of V8 rope nodes
    // before JSON.parse, exhausting the heap even though the file is streamed.
    if (state === 'record') pieces.push(chunk.slice(recordStart));
  }
  for await (const buffer of createReadStream(filename)) {
    let chunk;
    try { chunk = decoder.decode(buffer, { stream: true }); }
    catch { throw invalid('invalid_utf8'); }
    yield* consume(chunk);
  }
  let tail;
  try { tail = decoder.decode(); } catch { throw invalid('invalid_utf8'); }
  yield* consume(tail);
  if (state !== 'end') throw invalid('incomplete_json_array');
}
