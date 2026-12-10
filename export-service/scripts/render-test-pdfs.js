// Render a saved SQL response/row array locally; no export job or DB writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TestPdfRenderer } from '../src/test-pdf.js';
import { normalizeTest, languageName, testFolders } from '../src/test-data.js';
import { safeName } from '../src/paths.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const value = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const input = value('--input', path.join(root, 'export-service/local-tests/test-series-905/response.json'));
const output = path.resolve(value('--output-dir', path.join(root, 'output/pdf/test-87440')));
const renderer = new TestPdfRenderer({ pdfExecutablePath: value('--browser', process.env.PDF_EXECUTABLE_PATH) });
try {
  const response = JSON.parse((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
  const data = Array.isArray(response) ? { rows: response } :
    typeof response.result?.data === 'string' ? JSON.parse(response.result.data) : response.result?.data || response;
  if (!Array.isArray(data.rows)) throw new Error('Expected test rows');
  const results = [];
  for (const row of data.rows) {
    const test = normalizeTest(row);
    for (const language of test.languages) {
      const directory = path.join(output, ...testFolders(row).map(safeName));
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      const filename = path.join(directory, languageName(language) + '.pdf');
      console.log('RENDER test=' + row.test_id + ' language=' + languageName(language) + ' questions=' + test.questionCount);
      const result = await renderer.render(row, language, filename);
      results.push({ test_id: row.test_id, language, filename, ...result });
      console.log('PDF=' + filename + ' BYTES=' + result.bytes + ' WARNINGS=' + result.warnings.length);
    }
  }
  await fs.writeFile(path.join(output, 'render-summary.json'), JSON.stringify(results, null, 2), { mode: 0o600 });
} catch (error) {
  console.error('FAIL:', error.code || error.name, error.diagnostics || {});
  process.exitCode = 1;
} finally { await renderer.close(); }
