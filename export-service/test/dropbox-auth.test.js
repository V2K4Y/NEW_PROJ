import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { DropboxSource } from '../src/dropbox.js';

const base = { INTERNAL_TOKEN: 'a'.repeat(32), HMAC_SECRET: 'b'.repeat(32), TICKET_SECRET: 'c'.repeat(32),
  DATABASE_URL: 'postgresql://local/exports_test', REDIS_URL: 'redis://127.0.0.1/3',
  PUBLIC_URL: 'https://exports.example.com', EXPORT_MOUNT_UUID: 'test-uuid' };

test('access token alone configures the SDK without refresh/app credentials or OAuth calls', async () => {
  const config = loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'test-access-token',
    DROPBOX_APP_KEY: 'REPLACE', DROPBOX_APP_SECRET: 'REPLACE', DROPBOX_REFRESH_TOKEN: 'bad-refresh-token' });
  assert.equal(config.dropboxRefresh, undefined);
  assert.equal(config.dropboxKey, undefined);
  const source = new DropboxSource(config);
  assert.equal(source.client.auth.getAccessToken(), 'test-access-token');
  assert.equal(source.client.auth.getRefreshToken(), undefined);
  const calls = [];
  source.client.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ '.tag': 'file', id: 'id:ABC', size: 100, rev: 'abc' }),
      { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const metadata = await source.metadata({ dropbox_file_path: '/video.mp4', dropbox_file_id: 'id:STALE' });
  assert.equal(metadata.size, 100);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /files\/get_metadata$/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-access-token');
  assert.deepEqual(JSON.parse(calls[0].options.body), { path: '/video.mp4' });
});

test('refresh credentials cannot replace a missing access token', () => {
  assert.throws(() => loadConfig({ ...base, DROPBOX_APP_KEY: 'key',
    DROPBOX_APP_SECRET: 'secret', DROPBOX_REFRESH_TOKEN: 'refresh' }), /Missing DROPBOX_ACCESS_TOKEN/);
});

test('missing token and malformed token fail without exposing credentials', () => {
  assert.throws(() => loadConfig({ ...base, DROPBOX_AUTH_MODE: 'access_token' }), /Missing DROPBOX_ACCESS_TOKEN/);
  assert.throws(() => loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'REPLACE_TOKEN' }), /Missing DROPBOX_ACCESS_TOKEN/);
  assert.throws(() => loadConfig({ ...base, DROPBOX_ACCESS_TOKEN: 'secret with whitespace' }),
    error => error.message === 'Invalid DROPBOX_ACCESS_TOKEN');
});
