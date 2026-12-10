import test from 'node:test';
import assert from 'node:assert/strict';
import { errorDetail, probeReference } from '../scripts/diagnose-job.js';

const file = { dropbox_file_id: 'id:OLD', dropbox_file_path: '/private/book.pdf',
  file_size: '12', metadata: { dropbox_rev: 'old' } };
test('diagnostic preserves Dropbox error tags while excluding secrets and source references', async () => {
  const error = { status: 409, error: JSON.stringify({ error: { '.tag': 'path',
    path: { '.tag': 'not_found' } }, error_summary: '/private/book.pdf TOKEN' }) };
  const report = await probeReference({ filesGetMetadata: async () => { throw error; } }, file, 'stored_id', async () => {});
  assert.equal(report.pathError, 'not_found');
  assert.equal(report.httpStatus, 409);
  assert.equal(JSON.stringify(report).includes('private'), false);
  assert.equal(JSON.stringify(report).includes('TOKEN'), false);
  assert.equal(errorDetail({ error: { error: { '.tag': 'secret / invalid' } } }).errorTag, null);
});
test('path success detects stale stored ID and revision without revealing download URL', async () => {
  const metadata = { '.tag': 'file', id: 'id:NEW', rev: 'new', size: 40, path_lower: file.dropbox_file_path };
  const calls = [];
  const client = { filesGetMetadata: async ({ path }) => { calls.push(path); return { result: metadata }; },
    filesGetTemporaryLink: async ({ path }) => { calls.push(path); return { result: { metadata, link: 'https://secret-download' } }; } };
  const report = await probeReference(client, file, 'stored_path', async () => {});
  assert.deepEqual(calls, [file.dropbox_file_path, file.dropbox_file_path]);
  assert.equal(report.matchesStoredId, false);
  assert.equal(report.matchesPinnedRevision, false);
  assert.equal(report.temporaryLink.sameId, true);
  assert.equal(JSON.stringify(report).includes('secret-download'), false);
});
test('diagnostic distinguishes folders and temporary-link permission failure', async () => {
  let client = { filesGetMetadata: async () => ({ result: { '.tag': 'folder' } }) };
  assert.equal((await probeReference(client, file, 'stored_path', async () => {})).reason, 'reference_is_not_file');
  client = { filesGetMetadata: async () => ({ result: { '.tag': 'file', id: 'id:OLD', size: 12 } }),
    filesGetTemporaryLink: async () => { throw { status: 403, error: { error: { '.tag': 'missing_scope' } } }; } };
  const report = await probeReference(client, file, 'stored_id', async () => {});
  assert.equal(report.result, 'PASS');
  assert.equal(report.temporaryLink.httpStatus, 403);
  assert.equal(report.temporaryLink.errorTag, 'missing_scope');
});
