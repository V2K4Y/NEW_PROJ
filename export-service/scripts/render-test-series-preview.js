// Render one Shaman SQL test row with the same functions used by the export worker.
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeTest, languageName } from '../src/test-data.js';
import { testHtml } from '../src/test-html.js';

const output = process.argv[2];
if (!output) throw new Error('Supply an output directory');
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const source = JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, ''));
const row = Array.isArray(source) ? source[0] : source;
const test = normalizeTest(row);
await fs.mkdir(output, { recursive: true, mode: 0o700 });
for (const language of test.languages) {
  const filename = path.join(output, languageName(language) + '.html');
  const html = testHtml(test, language);
  await fs.writeFile(filename, html, { mode: 0o600, flag: 'wx' });
  console.log(JSON.stringify({ test_id: row.test_id, language_id: language,
    questions: test.questionCount, bytes: html.length, file: filename }));
}
