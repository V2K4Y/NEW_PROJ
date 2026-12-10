import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { packageFiles, uniqueEntryName } from '../src/packaging.js';
const execute = promisify(execFile);
test('ZIP entry names omit internal IDs and add numeric suffixes on collisions', () => {
  const used = new Set();
  assert.equal(uniqueEntryName(['Test Series', 'Mock'], 'English.html', used), 'Test Series/Mock/English.html');
  assert.equal(uniqueEntryName(['Test Series', 'Mock'], 'English.html', used), 'Test Series/Mock/English_1.html');
  assert.equal(uniqueEntryName(['Test Series', 'Mock'], 'english.html', used), 'Test Series/Mock/english_2.html');
  assert.equal(uniqueEntryName(['Test Series', 'Other'], 'English.html', used), 'Test Series/Other/English.html');
});
test('actual ZIP64 archives split oversized media and preserve duplicate filenames', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'export-zip-'));
  const id = randomUUID(), directory = `123/${id}`;
  await fs.mkdir(path.join(root, directory, 'files'), { recursive: true });
  await fs.mkdir(path.join(root, directory, 'parts'));
  const files = [];
  for (const size of [12582912, 10, 10]) {
    const fileId = randomUUID(), localPath = `${directory}/files/${fileId}`;
    const handle = await fs.open(path.join(root, localPath), 'w');
    await handle.truncate(size); await handle.close();
    files.push({ id: fileId, file_size: size, folder_path: ['Courses', 'Same Name'], file_name: 'Same.mp4',
      local_path: localPath, source_file_id: fileId, course_id: 1 });
  }
  const records = [];
  const repo = { db: { async query(sql, args) {
    if (sql.startsWith('INSERT INTO export_parts')) { records.push({ id: args[0], relative: args[5] }); return { rows: [{ id: args[0] }] }; }
    return { rows: [] };
  } }, async *files() { yield* files; } };
  try {
    const count = await packageFiles({ root, maxPartBytes: 10485760 }, repo,
      { id, client_id: 123, dataset_key: 'video_courses', created_at: new Date(), expires_at: new Date(Date.now() + 3600000) },
      { mount: async () => true, disk: async () => true });
    assert.equal(count, 2);
    for (const part of records) {
      assert.ok((await fs.stat(path.join(root, part.relative))).size <= 10485760);
      const bytes = await fs.readFile(path.join(root, part.relative));
      assert.ok(bytes.includes(Buffer.from([0x50, 0x4b, 0x06, 0x06])), 'ZIP64 end record');
    }
    const { stdout } = await execute(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-c',
      'import sys,zipfile,json; zips=[zipfile.ZipFile(p) for p in sys.argv[1:]]; assert all(z.testzip() is None for z in zips); allnames=[n for z in zips for n in z.namelist()]; assert "OWNERSHIP-PROOF.json" not in allnames; assert not any(n.startswith("metadata/") for n in allnames); names=[n for n in allnames if n.startswith("Courses/")]; assert len(names)==len(set(names)); print(json.dumps(names))',
      ...records.map(p => path.join(root, p.relative))]);
    const names = JSON.parse(stdout);
    assert.equal(names.length, 4); assert.equal(names.filter(n => n.includes('.segment-')).length, 2);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
