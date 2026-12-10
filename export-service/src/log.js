import pino from 'pino';
export function safeErrorCode(error) {
  if (typeof error?.code === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(error.code)) return error.code;
  const known = ['insufficient_disk', 'export_mount_unavailable', 'export_root_symlink',
    'unsafe_root', 'unsafe_directory', 'symlink_rejected', 'export_expired', 'export_limit',
    'artifact_size_mismatch', 'source_size_mismatch', 'part_limit_exceeded', 'all_sources_unavailable', 'export_busy'];
  return known.includes(error?.message) ? error.message : 'operation_failed';
}
export function safeErrorDetails(error) {
  const details = error?.diagnostics || {};
  const result = {};
  for (const key of ['field', 'reason', 'errorTag', 'pathError', 'networkCode']) {
    if (typeof details[key] === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(details[key])) result[key] = details[key];
  }
  for (const key of ['recordIndex', 'httpStatus', 'expectedRecords', 'receivedRecords', 'expectedBytes', 'receivedBytes']) {
    if (Number.isSafeInteger(details[key]) && details[key] >= 0) result[key] = details[key];
  }
  return result;
}
export function createLog(config) {
  return pino({ level: config.logLevel,
    redact: { paths: ['req.headers', 'req.body', 'res.headers', '*.token', '*.signature',
      '*.accessToken', '*.dropboxAccessToken', '*.refreshToken', '*.clientSecret',
      '*.dropbox_file_path', '*.dropbox_file_id', '*.dropbox_resolved_id'], censor: '[redacted]' },
    serializers: { err: () => ({ message: 'Operation failed; consult state and error_code' }) }
  });
}
