import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sqlRows } from '../src/upload.js';

test('SQL rows preserve strings, escapes and UTF-8 across stream boundaries', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sql-boundaries-'));
  const filename = path.join(root, 'rows.json');
  try {
    for (const offset of [-6, -5, -4, -3, -2, -1, 0, 1]) {
      const prefix = '[{"text":"';
      const row = { text: 'x'.repeat(65536 - prefix.length + offset) + '\\"हिन्दी😀{[]}\n',
        nested: [{ escaped: '\\\\"', enabled: true }] };
      await fs.writeFile(filename, JSON.stringify([row, {}, { last: 3 }]));
      const actual = [];
      for await (const item of sqlRows(filename)) actual.push(item);
      assert.deepEqual(actual, [row, {}, { last: 3 }]);
    }
    for (const source of ['[{"constructor":{}}]', '[{}, {"nested":{"prototype":1}}]',
      '[{}, {"value":}]', '[{}] trailing', '[{},', '[{"text":"unterminated']) {
      await fs.writeFile(filename, source);
      await assert.rejects(async () => { for await (const item of sqlRows(filename)) {} },
        error => error.code === 'invalid_manifest_record');
    }
    await fs.writeFile(filename, Buffer.from([0x5b, 0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xc3]));
    await assert.rejects(async () => { for await (const item of sqlRows(filename)) {} },
      error => error.diagnostics.reason === 'invalid_utf8');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('a 50 MB single SQL row parses with a 256 MiB V8 heap', { timeout: 30000 }, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sql-large-row-'));
  const filename = path.join(root, 'rows.json');
  const size = 50_000_000;
  try {
    // Build on disk so the child measures parsing, without a second generated copy.
    const handle = await fs.open(filename, 'w');
    try {
      await handle.writeFile('[{"test_id":7,"qdata":"');
      const block = Buffer.alloc(1_000_000, 'x');
      for (let written = 0; written < size; written += block.length) await handle.writeFile(block);
      await handle.writeFile('"},{"test_id":8}]');
    } finally { await handle.close(); }
    const script = `
      import assert from 'node:assert/strict';
      import { sqlRows } from ${JSON.stringify(new URL('../src/upload.js', import.meta.url).href)};
      let count = 0;
      for await (const row of sqlRows(process.argv[1])) {
        if (count === 0) {
          assert.equal(row.test_id, 7);
          assert.equal(row.qdata.length, ${size});
          assert.equal(row.qdata, 'x'.repeat(${size}));
        } else assert.deepEqual(row, { test_id: 8 });
        count++;
      }
      assert.equal(count, 2);
    `;
    await promisify(execFile)(process.execPath,
      ['--max-old-space-size=256', '--input-type=module', '--eval', script, filename],
      { timeout: 25000, maxBuffer: 16384 });
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
