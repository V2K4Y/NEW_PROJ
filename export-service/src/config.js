function integer(env, key, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const value = Number(env[key] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${key}`);
  return value;
}
export function loadConfig(env = process.env) {
  const required = key => {
    const value = env[key];
    if (!value || value.startsWith('REPLACE')) throw new Error(`Missing ${key}`);
    return value;
  };
  const secret = key => {
    const value = required(key);
    if (value.length < 32) throw new Error(`Weak ${key}`);
    return value;
  };
  const internalToken = secret('INTERNAL_TOKEN');
  const hmacSecret = secret('HMAC_SECRET');
  const ticketSecret = secret('TICKET_SECRET');
  if (new Set([internalToken, hmacSecret, ticketSecret]).size !== 3) throw new Error('Secrets must be independent');
  for (const key of ['INTERNAL_TOKEN_PREVIOUS', 'HMAC_SECRET_PREVIOUS', 'TICKET_SECRET_PREVIOUS']) {
    if (env[key] && env[key].length < 32) throw new Error(`Weak ${key}`);
  }
  const publicUrl = new URL(required('PUBLIC_URL'));
  if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash || publicUrl.pathname !== '/') throw new Error('Invalid PUBLIC_URL');
  const root = env.EXPORT_ROOT || '/data/exports';
  if (root !== '/data/exports') throw new Error('EXPORT_ROOT must be /data/exports');
  const mountTarget = env.EXPORT_MOUNT_TARGET || '/data';
  if (!['/data', root].includes(mountTarget)) throw new Error('Invalid EXPORT_MOUNT_TARGET');
  if (env.HOST && env.HOST !== '127.0.0.1') throw new Error('HOST must be loopback');
  const dropboxAccessToken = required('DROPBOX_ACCESS_TOKEN');
  if (/\s/.test(dropboxAccessToken)) throw new Error('Invalid DROPBOX_ACCESS_TOKEN');
  return Object.freeze({
    host: env.HOST || '127.0.0.1', port: integer(env, 'PORT', 3100, 1, 65535),
    databaseUrl: required('DATABASE_URL'), redisUrl: required('REDIS_URL'),
    internalToken, hmacSecret, ticketSecret,
    previousTokens: env.INTERNAL_TOKEN_PREVIOUS ? [env.INTERNAL_TOKEN_PREVIOUS] : [],
    previousHmac: env.HMAC_SECRET_PREVIOUS ? [env.HMAC_SECRET_PREVIOUS] : [],
    previousTickets: env.TICKET_SECRET_PREVIOUS ? [env.TICKET_SECRET_PREVIOUS] : [],
    publicUrl: publicUrl.origin, root,
    mountUuid: required('EXPORT_MOUNT_UUID'), mountTarget,
    workers: integer(env, 'MAX_EXPORT_WORKERS', 1, 1, 1),
    concurrency: integer(env, 'DROPBOX_CONCURRENCY', 3, 1, 8),
    maxPartBytes: integer(env, 'MAX_PART_BYTES', 53687091200, 10485760),
    reserveBytes: integer(env, 'DISK_RESERVE_BYTES', 214748364800, 0),
    ttlHours: integer(env, 'EXPORT_TTL_HOURS', 72, 1, 720),
    ticketTtl: integer(env, 'TICKET_TTL_SECONDS', 120, 1, 300),
    maxFiles: integer(env, 'MAX_MANIFEST_FILES', 1000000),
    maxSourceBytes: integer(env, 'MAX_JOB_SOURCE_BYTES', 1649267441664),
    bodyLimit: integer(env, 'MAX_BODY_BYTES', 1048576, 1024, 1048576),
    artifactLimit: integer(env, 'MAX_ARTIFACT_CHUNK_BYTES', 131072, 1, 131072),
    pdfExecutablePath: env.PDF_EXECUTABLE_PATH || undefined,
    pdfAssetOrigins: (env.PDF_ASSET_ORIGINS || 'https://testseries.edugorilla.com,https://edugorilla.com').split(',').map(value => {
      const url = new URL(value.trim());
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('Invalid PDF_ASSET_ORIGINS');
      return url.origin;
    }),
    dropboxAccessToken,
    logLevel: env.LOG_LEVEL || 'info'
  });
}
