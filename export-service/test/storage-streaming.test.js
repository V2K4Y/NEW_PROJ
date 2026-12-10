import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { verifyMount, preflight } from '../src/storage.js';
import { makeDirectories } from '../src/paths.js';
import { streamToFile, retry, SourceError, retryDelay } from '../src/dropbox.js';
import { bounded } from '../src/worker.js';
import { sliceLength, PART_OVERHEAD, ENTRY_OVERHEAD } from '../src/packaging.js';
test('mount verifier refuses wrong UUID, root-disk fallback and unexpected filesystem', async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-mount-')));
  try {
    const config = { root, mountUuid: 'configured-uuid' };
    const runner = data => async () => ({ stdout: JSON.stringify({ filesystems: [data] }) });
    await verifyMount(config, runner({ uuid: 'configured-uuid', target: '/data', fstype: 'ext4' }));
    for (const entry of [{ uuid: 'wrong', target: '/data', fstype: 'ext4' },
      { uuid: 'configured-uuid', target: '/', fstype: 'ext4' }, { uuid: 'configured-uuid', target: '/data', fstype: 'tmpfs' }]) {
      await assert.rejects(verifyMount(config, runner(entry)), /export_mount_unavailable/);
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('mount verifier accepts the systemd bind view only with a verified /data filesystem', async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-bind-mount-')));
  try {
    const config = { root, mountUuid: 'configured-uuid' };
    const data = { uuid: config.mountUuid, target: '/data', fstype: 'ext4' };
    const bind = { ...data, target: root };
    const runner = (parent, child) => async (command, args) => ({
      stdout: JSON.stringify({ filesystems: [args[2] === '/data' ? parent : child] })
    });
    await verifyMount(config, runner(data, bind));
    for (const [parent, child] of [
      [{ ...data, target: '/' }, bind],
      [{ ...data, uuid: 'wrong' }, bind],
      [{ ...data, fstype: 'tmpfs' }, bind],
      [data, { ...bind, uuid: 'wrong' }],
      [data, { ...bind, fstype: 'tmpfs' }],
      [data, { ...bind, target: '/unexpected' }],
      [null, bind], [data, null]
    ]) {
      await assert.rejects(verifyMount(config, runner(parent, child)), /export_mount_unavailable/);
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('directory creation works when explicit SUID/SGID modes are rejected', async t => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'export-dir-sandbox-')));
  const mkdir = fs.mkdir.bind(fs);
  const sandbox = t.mock.method(fs, 'mkdir', async (target, options) => {
    if ((options?.mode || 0) & 0o6000) throw Object.assign(new Error('operation not permitted'), { code: 'EPERM' });
    return mkdir(target, options);
  });
  try {
    const directory = await makeDirectories(root, '9999001/job/files');
    assert.equal(directory, path.join(root, '9999001/job/files'));
    assert.equal((await fs.stat(directory)).isDirectory(), true);
    assert.equal(await makeDirectories(root, '9999001/job/files'), directory);
    await fs.writeFile(path.join(root, 'not-a-directory'), 'x');
    await assert.rejects(makeDirectories(root, 'not-a-directory/child'), /unsafe_directory/);
  } finally {
    sandbox.mock.restore();
    await fs.rm(root, { recursive: true, force: true });
  }
});
test('disk reserve uses exact integer arithmetic and refuses insufficient space', async () => {
  const stat = { statfs: async () => ({ bavail: 100n, bsize: 4096n }) };
  const check = async () => true;
  await preflight({ root: '/data/exports', reserveBytes: 4096 }, 400000, stat, check);
  await assert.rejects(preflight({ root: '/data/exports', reserveBytes: 4096 }, 409600, stat, check), /insufficient_disk/);
});
for (const count of [1, 10]) test(`streams ${count} files, verifies bytes and atomically renames`, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-stream-'));
  try {
    for (let index = 0; index < count; index++) {
      const destination = path.join(root, String(index));
      const bytes = Buffer.from('payload-' + index);
      await streamToFile(Readable.from([bytes]), bytes.length, destination + '.part', destination);
      assert.deepEqual(await fs.readFile(destination), bytes);
      await assert.rejects(fs.stat(destination + '.part'), { code: 'ENOENT' });
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('large stream uses bounded 64 KiB chunks without materializing the file', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-large-'));
  try {
    const chunk = Buffer.alloc(65536, 42), count = 1024, size = chunk.length * count;
    async function* content() { for (let i = 0; i < count; i++) yield chunk; }
    const destination = path.join(root, 'large');
    assert.equal(await streamToFile(Readable.from(content()), size, destination + '.part', destination), size);
    assert.equal((await fs.stat(destination)).size, 67108864);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('truncated/oversized/interrupted downloads leave no final file; restart replaces .part', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-restart-'));
  try {
    const destination = path.join(root, 'file');
    for (const size of [1, 5]) {
      await assert.rejects(streamToFile(Readable.from([Buffer.from('abc')]), size, destination + '.part', destination), /size_mismatch/);
      await assert.rejects(fs.stat(destination), { code: 'ENOENT' });
    }
    async function* crash() { yield Buffer.from('a'); throw new Error('crash'); }
    await assert.rejects(streamToFile(Readable.from(crash()), 3, destination + '.part', destination));
    await fs.writeFile(destination + '.part', 'stale');
    await streamToFile(Readable.from([Buffer.from('abc')]), 3, destination + '.part', destination);
    assert.equal(await fs.readFile(destination, 'utf8'), 'abc');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('Retry-After takes precedence over backoff; missing source never retries', async () => {
  const rate = new SourceError('dropbox_rate_limited', true, 90000);
  assert.equal(retryDelay(rate, 0, () => 0), 90000);
  let calls = 0, delays = [];
  assert.equal(await retry(async () => { if (++calls < 3) throw rate; return 7; }, 5, async delay => delays.push(delay)), 7);
  assert.deepEqual(delays, [90000, 90000]);
  calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new SourceError('dropbox_file_missing'); }));
  assert.equal(calls, 1);
});
test('bounded pool never exceeds configured concurrency, drains before surfacing failure', async () => {
  let running = 0, peak = 0;
  await bounded(Array.from({ length: 10 }, (_, i) => i), 3, async () => {
    running++; peak = Math.max(peak, running);
    await new Promise(resolve => setTimeout(resolve, 5)); running--;
  });
  assert.equal(peak, 3); assert.equal(running, 0);
  await assert.rejects(bounded([1, 2, 3], 2, async i => { if (i === 2) throw new Error('failure'); }), /failure/);
});
test('ZIP planning accounts for ZIP64 metadata and splits files larger than a part', () => {
  const max = 53687091200;
  assert.equal(sliceLength(max + 1, max - PART_OVERHEAD), max - PART_OVERHEAD - ENTRY_OVERHEAD);
  assert.equal(sliceLength(10, 20000), 10);
  assert.equal(sliceLength(10, 1), 0);
});
