import test from 'node:test';
import assert from 'node:assert/strict';
import { DropboxSource } from '../src/dropbox.js';

function fixture() {
  const source = new DropboxSource({ dropboxMode: 'access_token', dropboxAccessToken: 'test-token' });
  const calls = [];
  source.limited = fn => fn();
  source.client.filesGetMetadata = async body => {
    calls.push({ operation: 'metadata', ...body });
    return { result: { '.tag': 'file', id: 'id:RESOLVED', rev: 'rev1', size: 25 } };
  };
  source.client.filesGetTemporaryLink = async body => {
    calls.push({ operation: 'temporary_link', ...body });
    return { result: { link: 'https://dl.dropboxusercontent.com/file',
      metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25 } } };
  };
  return { source, calls };
}

test('metadata and link requests use the exact path despite a stale or absent source ID', async () => {
  for (const storedId of ['id:STALE', undefined]) {
    const { source, calls } = fixture();
    const file = { dropbox_file_path: '/static/media/a book.pdf', dropbox_file_id: storedId };
    const metadata = await source.metadata(file);
    file.file_size = metadata.size;
    file.metadata = { dropbox_resolved_id: metadata.id, dropbox_rev: metadata.rev };
    const link = await source.temporaryLink(file);
    assert.equal(link.protocol, 'https:');
    assert.deepEqual(calls, [
      { operation: 'metadata', path: file.dropbox_file_path },
      { operation: 'temporary_link', path: file.dropbox_file_path }
    ]);
  }
});

test('path replacement, revision changes and byte-size changes are rejected before streaming', async () => {
  for (const mismatch of [{ id: 'id:REPLACEMENT' }, { rev: 'rev2' }, { size: 26 }]) {
    const { source } = fixture();
    source.client.filesGetTemporaryLink = async () => ({ result: {
      link: 'https://dl.dropboxusercontent.com/file',
      metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25, ...mismatch }
    } });
    const file = { dropbox_file_path: '/file.pdf', file_size: 25,
      metadata: { dropbox_resolved_id: 'id:RESOLVED', dropbox_rev: 'rev1' } };
    await assert.rejects(source.temporaryLink(file), error => error.code === 'dropbox_file_changed');
  }
});

test('path mode rejects unsafe references and non-Dropbox temporary URLs', async () => {
  const { source, calls } = fixture();
  for (const path of [undefined, 'id:ABC', '/a/../b', '/a\\b', '/a\0b']) {
    await assert.rejects(source.metadata({ dropbox_file_path: path }), error => error.code === 'dropbox_path_invalid');
  }
  assert.equal(calls.length, 0);
  source.client.filesGetTemporaryLink = async () => ({ result: { link: 'https://example.com/file',
    metadata: { id: 'id:RESOLVED', rev: 'rev1', size: 25 } } });
  await assert.rejects(source.temporaryLink({ dropbox_file_path: '/file.pdf', file_size: 25,
    metadata: { dropbox_resolved_id: 'id:RESOLVED', dropbox_rev: 'rev1' } }),
    error => error.code === 'dropbox_link_invalid');
});
