import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { normalizeTest, testFolders } from '../src/test-data.js';
import { testHtml, TestHtmlRenderer } from '../src/test-html.js';
import { TestPdfRenderer } from '../src/test-pdf.js';
import { Repositories, validateManifest } from '../src/repositories.js';

function fixture() {
  return { client_id: 905, test_id: 1, test_name: 'Test', section_id: 2, total_question_count: 2, lang_supported: '["1","2"]',
    qdata: JSON.stringify({ sec_details: [{ sec_id: 'internal', sec_name: { '1': 'Section', '2': 'Section' }, sec_questions: [
      { qid: 'question', qtmpl: 1, max_marks: 2, neg_marks: 0.5,
        que: { '1': { q_string: '<b>Question</b>', q_option: ['One', 'Two'] },
          '2': { q_string: 'प्रश्न', q_option: ['एक', 'दो'] } } }
    ] }] }),
    answer: JSON.stringify({ internal: { question: { '1': [[0,1], '<p>Solution</p>'], '2': [[0,1], '<p>उत्तर</p>'] } } }) };
}
function mixedFixture() {
  return {
    client_id: 905, test_id: 2, test_name: 'Mixed test', lang_supported: ['1'], has_passage: true, has_sol_passage: true,
    qdata: { sec_details: [
      { sec_id: 'first', sec_name: { '1': 'Reading' }, passages: { 'p': { '1': '<p>Shared question passage</p>' } },
        sec_questions: [
          { qid: '1', qtmpl: 1, pid: 'p', spid: 's', fid: 'source-folder',
            que: { '1': { q_string: 'Single choice', q_option: ['One', 'Two'], fname: 'test passage.html' } } },
          { qid: '2', qtmpl: 2, pid: 'p', spid: 's',
            que: { '1': { q_string: 'Multiple choice', q_option: ['First', 'Second', 'Third'] } } },
          { qid: '3', qtmpl: 3, que: { '1': { q_string: 'True or false', q_option: ['True', 'False'] } } },
        ] },
      { sec_id: 'second', sec_name: { '1': 'Written' }, sec_questions: [
        { qid: '1', qtmpl: 4, que: { '1': { q_string: 'Numeric range' } } },
        { qid: '2', qtmpl: 4, que: { '1': { q_string: 'Numeric value', q_option: [] } } },
        { qid: '3', qtmpl: 5, que: { '1': { q_string: 'Text response' } } },
        { qid: '4', qtmpl: 5, que: { '1': { q_string: 'Legacy question' } } },
      ] },
    ] },
    sol_passage: JSON.stringify({ first: { s: { '1': '<p>Shared solution passage</p>' } } }),
    answer: {
      first: { '1': { '1': [[0, 1], 'Single explanation'] }, '2': { '1': [[1, 0, 1], 'Multiple explanation'] },
        '3': { '1': [[0, 1], 'False explanation'] } },
      second: { '1': { '1': [[-2, 3.5], 'Range explanation'] }, '2': { '1': [[0, 0], 'Zero explanation'] },
        '3': { '1': [['<b>carbon dioxide</b>'], 'Text explanation'] }, '4': { '1': [[], 'Legacy explanation'] } },
    },
  };
}

test('test normalization matches answers by section/qid and reports declared-count mismatch', () => {
  const row = fixture(), normalized = normalizeTest(row);
  assert.deepEqual(normalized.languages, ['1', '2']);
  assert.equal(normalized.questionCount, 1);
  assert.equal(normalized.answers.internal.question['1'][0][1], 1);
  assert.deepEqual(normalized.warnings, [{ code: 'question_count_mismatch', declared: 2, actual: 1 }]);
  const missingAnswers = normalizeTest({ ...row, answer: '[]' });
  assert.ok(missingAnswers.warnings.some(warning => warning.code === 'invalid_answer_container_omitted'));
  for (const broken of [{ ...row, qdata: '{broken' }, { ...row, lang_supported: '["3"]' }])
    assert.throws(() => normalizeTest(broken), error => error.code === 'invalid_test_record');
  const qdata = JSON.parse(row.qdata); qdata.sec_details[0].sec_questions[0].qtmpl = 99;
  assert.throws(() => normalizeTest({ ...row, qdata }), error => error.diagnostics.reason === 'unsupported_question_template');
});
test('test folders preserve available taxonomy and omit missing levels', () => {
  assert.deepEqual(testFolders({ test_name: 'Mock Test', category_name: 'Competitive Exams',
    exam_group_name: 'Government Exams', exam_name: 'UPTET', section_group_name: null,
    section_name: 'Hindi' }),
  ['Test Series', 'Competitive Exams', 'Government Exams', 'UPTET', 'Hindi', 'Mock Test']);
  assert.deepEqual(testFolders({ test_name: 'Direct Test', category_name: null, exam_group_name: '',
    exam_name: 'CAT', section_group_name: undefined, section_name: null }),
  ['Test Series', 'CAT', 'Direct Test']);
  assert.deepEqual(testFolders({ test_name: 'Test', category_name: 'Unclassified Category',
    exam_name: 'Unclassified Exam', section_name: 'Unclassified Section' }), ['Test Series', 'Test']);
});
test('legacy option answers may omit trailing false flags without changing the rendered answer', () => {
  const row = fixture(), qdata = JSON.parse(row.qdata);
  qdata.sec_details[0].sec_questions[0].que['1'].q_option.push('Three');
  qdata.sec_details[0].sec_questions[0].que['2'].q_option.push('तीन');
  row.qdata = JSON.stringify(qdata);
  const normalized = normalizeTest(row);
  assert.ok(testHtml(normalized, '1').toString('utf8').includes('<strong>Answer:</strong> B'));
  assert.deepEqual(normalized.answers.internal.question['1'][0], [0, 1, 0]);
  assert.deepEqual(normalized.warnings.filter(warning => warning.code === 'legacy_option_flags_padded'),
    [{ code: 'legacy_option_flags_padded', language_id: '1', count: 1 },
      { code: 'legacy_option_flags_padded', language_id: '2', count: 1 }]);

  const answers = JSON.parse(row.answer);
  answers.internal.question['1'][0].push(0, 1);
  const unsafe = normalizeTest({ ...row, answer: answers });
  assert.deepEqual(unsafe.answers.internal.question['1'][0], []);
  assert.ok(unsafe.warnings.some(warning => warning.code === 'out_of_range_option_flags_omitted'));
});
test('missing or malformed legacy options do not abort or add customer-facing metadata', () => {
  const missing = fixture(), missingQdata = JSON.parse(missing.qdata);
  delete missingQdata.sec_details[0].sec_questions[0].que['1'].q_option;
  missing.qdata = missingQdata;
  const normalizedMissing = normalizeTest(missing);
  const missingHtml = testHtml(normalizedMissing, '1').toString('utf8');
  assert.ok(!missingHtml.includes('Options unavailable in the source data.'));
  assert.ok(missingHtml.includes('Answer unavailable'));
  assert.ok(normalizedMissing.warnings.some(warning => warning.code === 'missing_options_omitted'));

  const malformed = fixture(), malformedQdata = JSON.parse(malformed.qdata);
  malformedQdata.sec_details[0].sec_questions[0].que['1'].q_option = ['One', 2, null];
  malformed.qdata = malformedQdata;
  const normalizedMalformed = normalizeTest(malformed);
  assert.deepEqual(normalizedMalformed.sections[0].sec_questions[0].que['1'].q_option,
    ['One', '2', 'Option unavailable']);
  assert.ok(normalizedMalformed.warnings.some(warning => warning.code === 'malformed_options_normalized'));
});

test('test HTML does not expose internal warning banners', () => {
  const row = fixture(), normalized = normalizeTest(row);
  normalized.warnings.push({ code: 'missing_answers', language_id: '1', count: 5 });
  const html = testHtml(normalized, '1').toString('utf8');
  assert.ok(!html.includes('No usable answer'));
  assert.ok(!html.includes('legacy answer records'));
  assert.ok(!html.includes('class="notice"'));
});
test('PDF HTML strips scripts/event handlers and regenerates TeX/MathML as SVG', async () => {
  const renderer = new TestPdfRenderer();
  const html = await renderer.html('<script>alert(1)</script><b onclick="evil()">text</b>' +
    '<span class="MathJax">STALE_LAYOUT</span><script type="math/tex">\\frac{1}{2}</script>' +
    '<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi><mo>+</mo><mn>1</mn></math>' +
    '<p>Before \\(x^2\\) and \\[y^2\\] after.</p>');
  assert.equal((html.match(/<svg/g) || []).length, 4);
  assert.ok(html.includes('Before '));
  assert.ok(html.includes(' after.'));
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('onclick'));
  assert.ok(!html.includes('STALE_LAYOUT'));
  assert.ok(!html.includes('data-export-math'));
  await assert.rejects(renderer.html('<img src="http://127.0.0.1/private">'), error => error.code === 'pdf_asset_denied');
  const document = await renderer.document(normalizeTest(fixture()), '2');
  assert.ok(document.includes('प्रश्न')); assert.ok(document.includes('<strong>Answer:</strong> B'));
  assert.ok(document.includes('Source metadata lists 2 questions'));
});

test('PDF prints every template in section order and resolves shared content for the selected language', async t => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/CK0AAAAASUVORK5CYII=', 'base64');
  const attachment = 'https://testseries.edugorilla.com/static/media/qdump/source-folder/test%20passage.html';
  const diagram = 'https://testseries.edugorilla.com/static/media/qdump/source-folder/diagram.png';
  const fetch = t.mock.method(globalThis, 'fetch', async url => {
    if (url.href === attachment) return new Response(
      '<html><body><p>Legacy attachment</p><script>unsafe()</script><img src="./diagram.png"></body></html>',
      { headers: { 'Content-Type': 'text/html; charset=UTF-8' } });
    assert.equal(url.href, diagram);
    return new Response(png, { headers: { 'Content-Type': 'image/png' } });
  });
  const row = mixedFixture();
  const renderer = new TestPdfRenderer();
  const test = normalizeTest(row);
  assert.equal(test.questionCount, 7);
  assert.deepEqual(test.warnings, [{ code: 'missing_answers', language_id: '1', count: 1 }]);
  const html = await renderer.document(test, '1');
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal((html.match(/Shared question passage/g) || []).length, 1);
  assert.equal((html.match(/Shared solution passage/g) || []).length, 1);
  assert.ok(html.includes('Legacy attachment'));
  assert.ok(html.includes('data:image/png;base64,'));
  assert.ok(!html.includes('unsafe()'));
  assert.ok(html.includes('<td>1</td><td>B</td>'));
  assert.ok(html.includes('<td>2</td><td>A, C</td>'));
  assert.ok(html.includes('<td>3</td><td>B</td>'));
  assert.ok(html.includes('<td>1</td><td>-2 to 3.5</td>'));
  assert.ok(html.includes('<td>2</td><td>0</td>'));
  assert.ok(html.includes('<td>3</td><td><b>carbon dioxide</b></td>'));
  assert.ok(html.includes('<td>4</td><td>Answer unavailable</td>'));
  assert.ok(html.includes('Legacy explanation'));
  assert.ok(html.indexOf('Single choice') < html.indexOf('Numeric range'));
  assert.equal((html.match(/class="response-line"/g) || []).length, 4);
  const missingSolution = normalizeTest({ ...row, sol_passage: null });
  assert.ok(missingSolution.warnings.some(warning => warning.code === 'missing_solution_passage_omitted'));
  row.qdata.sec_details[0].sec_questions[0].que['1'].fname = '../escape.html';
  await assert.rejects(renderer.document(normalizeTest(row), '1'), error => error.code === 'pdf_asset_invalid');
  assert.equal(fetch.mock.callCount(), 2);
});
test('test HTML embeds attached passage content, preserves content, and removes unsafe markup', async t => {
  const row = mixedFixture();
  row.qdata.sec_details[0].sec_questions[0].que['1'].q_string = '<p>प्रश्न <img src="/static/media/question.png"></p>' +
    '<script>alert(1)</script><script type="math/tex">x^2</script>';
  row.answer.first['1']['1'].push({ sh_exp: '<b>Short explanation</b>' });
  const attachment = 'https://testseries.edugorilla.com/static/media/qdump/source-folder/test%20passage.html';
  const fetch = t.mock.method(globalThis, 'fetch', async url => {
    return new Response('<html><body><p>Embedded legacy passage</p><img src="./diagram.png"><script>unsafe()</script></body></html>',
      { headers: { 'Content-Type': 'text/html; charset=UTF-8' } });
  });
  const rendered = await new TestHtmlRenderer().render(row, '1');
  const html = rendered.buffer.toString('utf8');
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('<script type="text/javascript" id="MathJax-script" async src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.0/es5/tex-mml-chtml.js"></script>'));
  assert.ok(html.includes('प्रश्न'));
  assert.ok(html.includes('https://testseries.edugorilla.com/static/media/question.png'));
  assert.ok(html.includes('\\(x^2\\)'));
  assert.ok(!html.includes('alert(1)'));
  assert.ok(html.includes('<ol class="options" type="A"><li>One</li><li>Two</li></ol>'));
  assert.ok(html.includes('<strong>Answer:</strong> B'));
  assert.ok(html.includes('Shared question passage'));
  assert.ok(html.includes('Shared solution passage'));
  assert.ok(html.includes('Single explanation'));
  assert.ok(html.includes('<b>Short explanation</b>'));
  assert.ok(html.includes('Embedded legacy passage'));
  assert.ok(html.includes('https://testseries.edugorilla.com/static/media/qdump/source-folder/diagram.png'));
  assert.ok(!html.includes('Open attached content'));
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(String(fetch.mock.calls[0].arguments[0]), attachment);
  assert.ok(html.includes('A, C'));
  assert.ok(html.includes('-2 to 3.5'));
  assert.ok(html.includes('<b>carbon dioxide</b>'));
  for (const removed of ['test_id', 'language_id', 'section_id', 'question_id', 'passage_id']) {
    assert.ok(!html.includes(removed));
  }
});

test('test HTML omits the Solutions section when no explanation or solution passage exists', () => {
  const row = fixture(), answers = JSON.parse(row.answer);
  answers.internal.question['1'][1] = '';
  answers.internal.question['2'][1] = '';
  row.answer = answers;
  const html = testHtml(normalizeTest(row), '1').toString('utf8');
  assert.ok(html.includes('class="answer-key"'));
  assert.ok(!html.includes('class="solutions"'));
  assert.ok(!html.includes('<h1>Solutions</h1>'));
});

test('JSON test upload stores one sized HTML document per language and counts source rows separately', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-pdf-import-'));
  const filename = path.join(root, 'tests.json'), inserted = [], statements = [], jobId = randomUUID();
  const settings = { ttlHours: 72, maxSourceBytes: 2 ** 40 };
  const row = fixture(), mixed = mixedFixture(), payload = JSON.stringify([row, mixed]);
  const body = { client_id: 905, requester_id: 6076501, requester_access_level: 4, requester_name: 'Admin',
    dataset_key: 'test_series', requested_at: new Date().toISOString(), request_id: randomUUID(),
    source_record_count: 2, manifest_bytes: Buffer.byteLength(payload), manifest_sha256: 'a'.repeat(64), manifest_format: 'sql_rows_json' };
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, values) {
    statements.push(sql);
    if (sql.startsWith('INSERT INTO export_jobs')) return { rows: [{ id: jobId, client_id: 905 }] };
    if (sql.startsWith('INSERT INTO export_files')) { inserted.push(values); return { rows: [{ id: values[0] }] }; }
    if (sql.startsWith('UPDATE export_jobs')) return { rows: [{ id: jobId, file_count: values[1], total_bytes: values[2], status: 'queued' }] };
    return { rows: [] };
  } };
  const repo = new Repositories(db, settings); repo.serialize = async job => job;
  try {
    await fs.writeFile(filename, payload);
    assert.equal((await validateManifest(body, filename, settings)).recordCount, 2);
    const result = await repo.importManifest(body, filename);
    assert.equal(result.job.file_count, 3);
    assert.deepEqual(inserted.map(values => values[5]), ['English.html', 'Hindi.html', 'English.html']);
    assert.equal(JSON.parse(inserted[0][7].toString('utf8')).test_id, 1);
    assert.equal(JSON.parse(inserted[1][7].toString('utf8')).test_id, 1);
    assert.equal(JSON.parse(inserted[2][7].toString('utf8')).test_id, 2);
    assert.ok(inserted.every(values => values[6] === values[7].length));
    assert.equal(result.job.total_bytes, inserted.reduce((sum, values) => sum + values[6], 0));
    assert.equal(JSON.parse(inserted[0][8]).pdf_test, undefined);
    assert.equal(JSON.parse(inserted[0][8]).html_test, true);
    assert.equal(JSON.parse(inserted[0][8]).ownership_verified, true);
    assert.deepEqual(JSON.parse(inserted[2][8]).test_warnings, [{ code: 'missing_answers', language_id: '1', count: 1 }]);
    assert.ok(statements.includes('COMMIT'));
    await assert.rejects(repo.importManifest({ ...body, source_record_count: 3 }, filename), error => error.code === 'manifest_count_mismatch');
    assert.equal(statements.at(-1), 'ROLLBACK');
    const limited = new Repositories(db, { ...settings, maxSourceBytes: 1 });
    await assert.rejects(limited.importManifest(body, filename), error => error.code === 'export_source_limit');
    assert.equal(statements.at(-1), 'ROLLBACK');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('Test Series batches commit HTML documents in order, replay safely, and queue only after finalization', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-series-chunk-'));
  const filename = path.join(root, 'batch.json');
  const job = { id: randomUUID(), request_id: randomUUID(), client_id: 905, requester_id: 11,
    dataset_key: 'test_series', status: 'manifest_building', chunk_count: 0, file_count: 0, total_bytes: 0,
    expires_at: new Date(Date.now() + 60000) };
  const receipts = new Map(), artifacts = [];
  const db = { async connect() { return { query: db.query, release() {} }; },
    async query(sql, values) {
      if (sql.startsWith('SELECT * FROM export_jobs')) return { rows: [job] };
      if (sql.startsWith('SELECT sha256')) {
        const sha256 = receipts.get(values[1]);
        return { rows: sha256 ? [{ sha256 }] : [] };
      }
      if (sql.startsWith('INSERT INTO export_files')) {
        artifacts.push(values);
        return { rows: [{ id: values[0] }] };
      }
      if (sql.startsWith('INSERT INTO export_chunks')) receipts.set(values[1], values[2]);
      if (sql.startsWith('UPDATE export_jobs SET chunk_count=chunk_count+1')) {
        job.chunk_count++;
        job.file_count += values[1];
        job.total_bytes += values[2];
      }
      if (sql.startsWith("UPDATE export_jobs SET status='queued'")) job.status = 'queued';
      return { rows: [] };
    },
  };
  const repo = new Repositories(db, { maxFiles: 100, maxSourceBytes: 2 ** 20, ttlHours: 72 });
  const body = { export_id: job.id, request_id: job.request_id, client_id: 905, requester_id: 11,
    requester_name: 'Admin', requester_access_level: 4, dataset_key: 'test_series',
    requested_at: new Date().toISOString(), manifest_format: 'sql_rows_json',
    source_record_count: 1, sequence: 0, manifest_sha256: 'a'.repeat(64) };
  try {
    await fs.writeFile(filename, JSON.stringify([fixture()]));
    await assert.rejects(repo.importTestSeriesChunk({ ...body, sequence: 1 }, filename),
      error => error.code === 'transfer_not_open');
    assert.deepEqual(await repo.importTestSeriesChunk(body, filename), { accepted: true });
    assert.deepEqual(await repo.importTestSeriesChunk(body, filename), { accepted: true });
    await assert.rejects(repo.importTestSeriesChunk({ ...body, manifest_sha256: 'b'.repeat(64) }, filename),
      error => error.code === 'chunk_conflict');
    await fs.writeFile(filename, JSON.stringify([{ ...fixture(), client_id: 906 }]));
    await assert.rejects(repo.importTestSeriesChunk({ ...body, sequence: 1, manifest_sha256: 'c'.repeat(64) }, filename),
      error => error.code === 'test_record_owner_mismatch' && error.diagnostics.recordIndex === 1);
    assert.deepEqual(artifacts.map(row => row[5]), ['English.html', 'Hindi.html']);
    assert.equal(job.chunk_count, 1);
    assert.equal(job.status, 'manifest_building');
    await assert.rejects(repo.finalize(job.id, { ...body, chunk_count: 2 }, job.request_id),
      error => error.code === 'incomplete_transfer');
    await fs.writeFile(filename, JSON.stringify([mixedFixture()]));
    await repo.importTestSeriesChunk({ ...body, sequence: 1, manifest_sha256: 'b'.repeat(64) }, filename);
    assert.equal(artifacts.length, 3);
    assert.equal((await repo.finalize(job.id, { ...body, chunk_count: 2 }, job.request_id)).job.status, 'queued');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('empty Test Series records are skipped while the chunk record count remains complete', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-series-empty-'));
  const filename = path.join(root, 'batch.json'), job = { id: randomUUID(), request_id: randomUUID(),
    client_id: 905, requester_id: 11, dataset_key: 'test_series', status: 'manifest_building', chunk_count: 0,
    file_count: 0, failed_count: 0, total_bytes: 0, expires_at: new Date(Date.now() + 60000) };
  const failed = [];
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, values) {
    if (sql.startsWith('SELECT * FROM export_jobs')) return { rows: [job] };
    if (sql.startsWith('SELECT sha256')) return { rows: [] };
    if (sql.startsWith('INSERT INTO export_files')) {
      failed.push(values);
      return { rows: [{ id: values[0] }] };
    }
    if (sql.startsWith('UPDATE export_jobs SET chunk_count=chunk_count+1')) {
      job.chunk_count++;
      job.file_count += values[1];
      job.total_bytes += values[2];
      job.failed_count += values[3];
    }
    return { rows: [] };
  } };
  const repo = new Repositories(db, { maxFiles: 100, maxSourceBytes: 2 ** 20, ttlHours: 72 });
  const body = { export_id: job.id, request_id: job.request_id, client_id: 905, requester_id: 11,
    requester_name: 'Admin', requester_access_level: 4, dataset_key: 'test_series',
    requested_at: new Date().toISOString(), manifest_format: 'sql_rows_json', source_record_count: 2,
    sequence: 0, manifest_sha256: 'd'.repeat(64) };
  const empty = { ...fixture(), test_id: 948,
    qdata: { sec_details: [{ sec_id: '1', sec_name: { '1': 'Empty' }, sec_questions: [] }] }, answer: {} };
  const noSections = { ...fixture(), test_id: 949, qdata: { sec_details: [] }, answer: {} };
  try {
    await fs.writeFile(filename, JSON.stringify([empty, noSections]));
    assert.deepEqual(await repo.importTestSeriesChunk(body, filename), { accepted: true, skipped_records: 2 });
    assert.equal(job.chunk_count, 1);
    assert.equal(job.file_count, 2);
    assert.equal(job.failed_count, 2);
    assert.equal(failed[0][7], 'invalid_test_record:qdata:empty_test');
    assert.equal(failed[1][7], 'invalid_test_record:qdata:sections_required');
    assert.deepEqual(JSON.parse(failed[0][6]).validation_failure,
      { code: 'invalid_test_record', field: 'qdata', reason: 'empty_test', chunk_sequence: 0, record_index: 1 });
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('invalid Test Series question IDs are registered and the following HTML remains importable', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-series-invalid-question-'));
  const filename = path.join(root, 'batch.json'), job = { id: randomUUID(), request_id: randomUUID(),
    client_id: 905, requester_id: 11, dataset_key: 'test_series', status: 'manifest_building', chunk_count: 0,
    file_count: 0, failed_count: 0, total_bytes: 0, expires_at: new Date(Date.now() + 60000) };
  const inserted = [];
  const db = { async connect() { return { query: db.query, release() {} }; }, async query(sql, values) {
    if (sql.startsWith('SELECT * FROM export_jobs')) return { rows: [job] };
    if (sql.startsWith('SELECT sha256')) return { rows: [] };
    if (sql.startsWith('INSERT INTO export_files')) {
      inserted.push({ sql, values });
      return { rows: [{ id: values[0] }] };
    }
    if (sql.startsWith('UPDATE export_jobs SET chunk_count=chunk_count+1')) {
      job.chunk_count++;
      job.file_count += values[1];
      job.total_bytes += values[2];
      job.failed_count += values[3];
    }
    return { rows: [] };
  } };
  const repo = new Repositories(db, { maxFiles: 1000, maxSourceBytes: 2 ** 20, ttlHours: 72 });
  const body = { export_id: job.id, request_id: job.request_id, client_id: 905, requester_id: 11,
    requester_name: 'Admin', requester_access_level: 4, dataset_key: 'test_series',
    requested_at: new Date().toISOString(), manifest_format: 'sql_rows_json', source_record_count: 2,
    sequence: 415, manifest_sha256: 'e'.repeat(64) };
  const invalid = fixture(), qdata = JSON.parse(invalid.qdata);
  invalid.test_id = 51681;
  qdata.sec_details[0].sec_questions.push({ ...qdata.sec_details[0].sec_questions[0] });
  invalid.qdata = qdata;
  const valid = { ...fixture(), test_id: 51682, lang_supported: ['1'] };
  try {
    job.chunk_count = 415;
    await fs.writeFile(filename, JSON.stringify([invalid, valid]));
    assert.deepEqual(await repo.importTestSeriesChunk(body, filename), { accepted: true, skipped_records: 1 });
    assert.equal(job.chunk_count, 416);
    assert.equal(job.file_count, 2);
    assert.equal(job.failed_count, 1);
    assert.equal(inserted.length, 2);
    assert.equal(inserted[0].values[7], 'invalid_test_record:qdata:invalid_question_id');
    assert.deepEqual(JSON.parse(inserted[0].values[6]).validation_failure,
      { code: 'invalid_test_record', field: 'qdata', reason: 'invalid_question_id',
        chunk_sequence: 415, record_index: 1 });
    assert.equal(inserted[1].values[5], 'English.html');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('ownership proof counts only tenant-asserted Test Series records', async () => {
  const db = { async query(sql, values) {
    assert.ok(sql.includes("metadata->>'ownership_verified'"));
    assert.deepEqual(values, ['job', '905']);
    return { rows: [{ verified_tests: '12', unverified_files: '0' }] };
  } };
  const proof = await new Repositories(db, {}).ownershipProof({ id: 'job', dataset_key: 'test_series', client_id: 905 });
  assert.deepEqual(proof, { status: 'verified', ownership_field: 'eg_test_meta.origin_wl_id',
    authenticated_client_id: 905, verified_test_count: 12, unverified_file_count: 0,
    source_query_scope: 'origin_wl_id_equals_authenticated_client', purchase_tables_used: false,
    subscription_tables_used: false });
});
