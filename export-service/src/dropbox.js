import { Dropbox } from 'dropbox';
import { request } from 'undici';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { preflight } from './storage.js';
import { resolveWithin, assertNoSymlinks } from './paths.js';
export class SourceError extends Error {
  constructor(code, retryable = false, retryAfter = 0, diagnostics = {}) { super(code); this.code = code; this.retryable = retryable; this.retryAfter = retryAfter; this.diagnostics = diagnostics; }
}
export function retryDelay(error, attempt, random = Math.random) {
  return Math.max(error.retryAfter || 0, Math.min(60000, 1000 * 2 ** attempt) + Math.floor(random() * 500));
}
function sourcePath(file) {
  const path = file.dropbox_file_path;
  if (typeof path !== 'string' || !path.startsWith('/') || path.length > 4096 ||
      /[\\\x00-\x1f]/.test(path) || path.split('/').some(part => part === '.' || part === '..')) {
    throw new SourceError('dropbox_path_invalid');
  }
  return path;
}
export function sourceError(error) {
  if (error instanceof SourceError) return error;
  const status = error.status || error.statusCode;
  const retry = error.headers?.get?.('retry-after') || error.headers?.['retry-after'];
  const seconds = Number(retry);
  const retryAfter = Number.isFinite(seconds) ? seconds * 1000 : Math.max(0, Date.parse(retry) - Date.now()) || 0;
  let payload = error.error;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch { payload = null; } }
  const detail = payload?.error;
  const tag = value => typeof value === 'string' && /^[a-z_]{1,64}$/.test(value) ? value : undefined;
  const diagnostics = { httpStatus: Number.isInteger(status) ? status : undefined,
    errorTag: tag(detail?.['.tag']), pathError: tag(detail?.path?.['.tag']),
    networkCode: typeof (error.cause?.code || error.code) === 'string' ? error.cause?.code || error.code : undefined };
  if (status === 404 || (status === 409 && diagnostics.errorTag === 'path' && diagnostics.pathError === 'not_found')) return new SourceError('dropbox_file_missing', false, 0, diagnostics);
  if (status === 409) return new SourceError('dropbox_conflict', false, 0, diagnostics);
  if (status === 429) return new SourceError('dropbox_rate_limited', true, retryAfter, diagnostics);
  if (status === 401 || status === 403 || (status === 400 && (payload?.error === 'invalid_grant' || payload?.error === 'invalid_client'))) return new SourceError('dropbox_auth_failed', false, 0, diagnostics);
  return new SourceError('dropbox_unavailable', true, 0, diagnostics);
}
export async function retry(fn, attempts = 5, sleeper = sleep, onRetry = null) {
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); } catch (rawError) {
      const error = sourceError(rawError);
      if (!error.retryable || attempt + 1 >= attempts) throw error;
      const delay = retryDelay(error, attempt);
      onRetry?.(error, attempt + 1, delay);
      await sleeper(delay);
    }
  }
}
export async function streamToFile(body, expectedSize, temporary, destination) {
  let received = 0;
  const limiter = new Transform({ transform(chunk, encoding, callback) {
    received += chunk.length;
    callback(received > expectedSize ? new SourceError('size_mismatch') : null, chunk);
  } });
  try {
    await fsp.rm(temporary, { force: true });
    await pipeline(body, limiter, fs.createWriteStream(temporary,
      { flags: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode: 0o640 }));
    if (received !== expectedSize) throw new SourceError('size_mismatch', true);
    const handle = await fsp.open(temporary, 'r+');
    try { await handle.sync(); } finally { await handle.close(); }
    await fsp.rename(temporary, destination);
    return received;
  } catch (error) {
    body.destroy();
    await fsp.rm(temporary, { force: true });
    throw error;
  }
}
export class DropboxSource {
  constructor(config, log = null) {
    this.config = config;
    this.log = log;
    const boundedFetch = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
    this.client = new Dropbox({ accessToken: config.dropboxAccessToken, fetch: boundedFetch });
    this.gate = Promise.resolve();
    this.cooldownUntil = 0;
  }
  async limited(fn) {
    // Shared token bucket: start at most five SDK calls/sec, globally honor 429 cooldown.
    const previous = this.gate;
    let release;
    this.gate = new Promise(resolve => { release = resolve; });
    await previous;
    try { await sleep(Math.max(200, this.cooldownUntil - Date.now())); } finally { release(); }
    try { return await fn(); } catch (error) {
      const normalized = sourceError(error);
      if (normalized.code === 'dropbox_rate_limited') this.cooldownUntil = Date.now() + Math.max(1000, normalized.retryAfter);
      throw normalized;
    }
  }
  async metadata(file) {
    const path = sourcePath(file);
    const result = await retry(() => this.limited(() => this.client.filesGetMetadata({ path })), 5, sleep, this.retryLogger(file, 'metadata'));
    const metadata = result.result;
    if (metadata['.tag'] !== 'file' || typeof metadata.id !== 'string' || !metadata.id.startsWith('id:') ||
        typeof metadata.rev !== 'string' || !metadata.rev ||
        !Number.isSafeInteger(metadata.size) || metadata.size < 0) throw new SourceError('dropbox_metadata_invalid');
    return metadata;
  }
  retryLogger(file, stage) {
    return (error, attempt, delayMs) => this.log?.warn({ event: 'dropbox_operation_retry',
      exportId: file.export_id, exportFileId: file.id, stage, code: error.code,
      attempt, delayMs }, 'Transient Dropbox operation will retry');
  }
  async temporaryLink(file) {
    const result = await this.limited(() => this.client.filesGetTemporaryLink({ path: sourcePath(file) }));
    const metadata = result.result.metadata;
    // The ID returned by Dropbox pins identity; the source's stored ID is never a lookup reference.
    if (metadata.id !== file.metadata?.dropbox_resolved_id || metadata.size !== Number(file.file_size) ||
        metadata.rev !== file.metadata?.dropbox_rev) throw new SourceError('dropbox_file_changed');
    const link = new URL(result.result.link);
    if (link.protocol !== 'https:' || link.username || link.password ||
        !(link.hostname === 'dropboxusercontent.com' || link.hostname.endsWith('.dropboxusercontent.com'))) throw new SourceError('dropbox_link_invalid');
    return link;
  }
  async download(file, relative) {
    return retry(async () => {
      await preflight(this.config, Number(file.file_size));
      const destination = resolveWithin(this.config.root, relative);
      await assertNoSymlinks(this.config.root, relative.split('/').slice(0, -1).join('/'));
      const temporary = destination + '.part';
      const link = await this.temporaryLink(file);
      const response = await request(link, { maxRedirections: 0, headersTimeout: 30000, bodyTimeout: 60000,
        signal: AbortSignal.timeout(6 * 60 * 60 * 1000) });
      if (response.statusCode !== 200) {
        response.body.destroy();
        throw sourceError({ status: response.statusCode, headers: response.headers });
      }
      // A restart may leave .part; unlink removes a symlink itself, never its target.
      return streamToFile(response.body, Number(file.file_size), temporary, destination);
    }, 5, sleep, this.retryLogger(file, 'download'));
  }
}
