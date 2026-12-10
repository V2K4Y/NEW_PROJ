import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const dir = 'outputs/export-work-tracker';
const file = dir + '/export-project-work-tracker.xlsx';
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(file));
const daily = workbook.worksheets.getItem('Daily updates');
const history = workbook.worksheets.getItem('Project history');
const date = daily.getRange('A20').values[0][0];
assert.equal(date instanceof Date ? date.toISOString().slice(0, 10) : date,
  date instanceof Date ? '2026-11-28' : 46354);
assert.ok(daily.getRange('B20:E20').values[0].every(value => value == null || value === ''));
const preview = async label => {
  const image = await workbook.render({ sheetName: daily.name, range: 'A17:F21', scale: 1 });
  await fs.writeFile(dir + '/.artifact-runtime/' + label + '.png', new Uint8Array(await image.arrayBuffer()));
};
if (process.argv.includes('--inspect')) {
  await preview('before');
  console.log(daily.getRange('A20:F20').values);
} else {
  const priorDaily = daily.getRange('A6:F19').values;
  const priorHistory = history.getUsedRange().values;
  const values = [[
    'Diagnosed a Test Series import crash and prepared the v14 parser patch. The parser now collects buffer slices and joins once per record.',
    'The incident guide recorded a Node heap OOM on chunk 10 with one 49.9 MB record. Both parser tests passed locally on Node 24, including the 50 MB regression with a 256 MiB heap.',
    'Server deployment and a retry with the original customer data remain unverified. The local full suite had four failures involving Windows rename permissions and a missing exceljs dependency.',
    'Verify the patch and regression on the export server. Run a fresh Test Series export and check that the large chunk imports, the manifest finalizes, and ZIP packaging completes.',
  ]];
  daily.getRange('B20:E20').values = values;
  daily.getRange('A20:F20').format.rowHeight = 92;
  workbook.recalculate();
  console.log((await workbook.inspect({kind:'table', range:'Daily updates!A20:F20', include:'values,formulas'})).ndjson);
  console.log((await workbook.inspect({kind:'match', searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!', options:{useRegex:true,maxResults:20}})).ndjson);
  await preview('after');
  const staged = dir + '/.artifact-runtime/validated.xlsx';
  await (await SpreadsheetFile.exportXlsx(workbook)).save(staged);
  const saved = await SpreadsheetFile.importXlsx(await FileBlob.load(staged));
  const savedDaily = saved.worksheets.getItem(daily.name);
  assert.deepEqual(savedDaily.getRange('A6:F19').values, priorDaily);
  assert.deepEqual(saved.worksheets.getItem(history.name).getUsedRange().values, priorHistory);
  assert.deepEqual(savedDaily.getRange('B20:E20').values, values);
  console.log('Saved row and prior entries verified');
}
