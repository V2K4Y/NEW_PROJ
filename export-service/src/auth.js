import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class HttpError extends Error {
  constructor(statusCode, code, diagnostics = {}) { super(code); this.statusCode = statusCode; this.code = code; this.diagnostics = diagnostics; }
}
export function equal(a, b) {
  const aa = Buffer.from(String(a ?? '')), bb = Buffer.from(String(b ?? ''));
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
export function signature(secret, timestamp, nonce, body) {
  return createHmac('sha256', secret).update(`${timestamp}.${nonce}.`).update(body).digest('hex');
}
export async function authenticate(request, config, redis, now = Date.now()) {
  const header = request.headers;
  const bearer = header.authorization?.replace(/^Bearer /, '');
  const tokens = [config.internalToken, ...config.previousTokens];
  if (!tokens.map(token => equal(bearer, token)).some(Boolean)) throw new HttpError(401, 'unauthorized');
  const timestamp = header['x-internal-export-timestamp'];
  const nonce = header['x-internal-export-nonce'];
  const requestId = header['x-request-id'];
  if (!UUID.test(nonce || '') || !UUID.test(requestId || '') || typeof timestamp !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T.*(?:Z|\+00:00)$/.test(timestamp) ||
      !Number.isFinite(Date.parse(timestamp)) || Math.abs(now - Date.parse(timestamp)) > 300000) {
    throw new HttpError(401, 'invalid_signature');
  }
  const matches = [config.hmacSecret, ...config.previousHmac].map(secret =>
    equal(header['x-internal-export-signature'], signature(secret, timestamp, nonce, request.rawBody || Buffer.alloc(0))));
  if (!matches.some(Boolean)) throw new HttpError(401, 'invalid_signature');
  if (await redis.set(`export-nonce:${nonce}`, '1', 'EX', 300, 'NX') !== 'OK') throw new HttpError(409, 'replayed_signature');
  request.exportRequestId = requestId;
}
export function identity(body) {
  if (!body || !Number.isSafeInteger(body.client_id) || body.client_id < 0 ||
      !Number.isSafeInteger(body.requester_id) || body.requester_id < 1 ||
      ![0, 1, 2, 3, 4, 5].includes(body.requester_access_level)) throw new HttpError(403, 'invalid_identity');
  return body.client_id;
}
export function signTicket(config, clientId, exportId, partId, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ v: 1, c: clientId, e: exportId, p: partId,
    exp: Math.floor(now / 1000) + config.ticketTtl, jti: randomUUID() })).toString('base64url');
  return payload + '.' + createHmac('sha256', config.ticketSecret).update(payload).digest('base64url');
}
export function verifyTicket(config, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(ticket)) throw new HttpError(403, 'invalid_ticket');
  const [payload, digest] = ticket.split('.');
  if (![config.ticketSecret, ...config.previousTickets].map(secret =>
    equal(digest, createHmac('sha256', secret).update(payload).digest('base64url'))).some(Boolean)) throw new HttpError(403, 'invalid_ticket');
  let value;
  try { value = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { throw new HttpError(403, 'invalid_ticket'); }
  if (value.v !== 1 || !Number.isSafeInteger(value.c) || value.c < 0 || !UUID.test(value.e) || !UUID.test(value.p) ||
      !UUID.test(value.jti) || !Number.isSafeInteger(value.exp) || value.exp <= now / 1000 ||
      value.exp > now / 1000 + 300) throw new HttpError(403, 'expired_ticket');
  return value;
}
