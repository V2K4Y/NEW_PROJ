import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const bundledModules = 'C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1118-904-0_26.1118.904.0_x64__3k8sg7r9htsxt\\dependencies\\node\\node_modules';
const bundledRequire = createRequire(path.join(bundledModules, 'loader.mjs'));
const { Workbook, SpreadsheetFile } = await import(pathToFileURL(bundledRequire.resolve('@oai/artifact-tool')).href);

const outputDir = path.resolve('outputs/export-work-tracker');
const workbook = Workbook.create();
const daily = workbook.worksheets.add('Daily updates');
const history = workbook.worksheets.add('Project history');

const dates = Array.from({ length: 30 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 10, 14 + i));
  return [date, '', '', '', '', ''];
});
dates[0] = [dates[0][0],
  'Prepared queue-order, live transfer, packaging and seven-day retention guidance.',
  'Commands shared in this chat; server execution has not been confirmed.',
  'Need server output to verify actual queue and retention changes.',
  'Check queue order and confirm EXPORT_TTL_HOURS=168 after a safe service restart.',
  ''];
dates[2] = [dates[2][0],
  'Audited export storage and database retention state. Prepared client, dataset, queue, failure and filesystem monitoring commands. Designed a safe seven-day retention cutover and targeted failed-export cleanup workflow.',
  'Server output showed /data/exports at 7.1 TB. exports_test held 66 exports with 182 ready ZIP parts totaling 6,184 GB; exports had no ready parts. Active services used exports_test with a 72-hour setting. Root-only export.env access was confirmed.',
  'The seven-day cutover has not been confirmed complete. The current single worker cannot download the next export while packaging. The first cutover attempt stopped before pausing the queue because exportsrv could not read export.env directly.',
  'Run the corrected root-assisted cutover after the active attempt finishes. Verify API and worker both load 168 hours, ZIP and job deadlines match, cleanup is active, and the queue is resumed.',
  'No'];
dates[3] = [dates[3][0],
  'Reviewed the ZIP packaging path and prepared a complete operations dashboard for queue, download, packaging, completed exports, ready ZIP parts, ticket generation, failures, expiration and disk use.',
  'Code review confirmed store-only ZIP64 packaging with 50 GiB parts, inline SHA-256 and sequential file entry processing. Monitoring and optimization commands were supplied in this chat; no server benchmark output was provided.',
  'Current packaging throughput is not measured, and no optimization has been deployed. Ready ZIP parts remain unavailable to clients until the whole job completes. Download and packaging still share one worker job slot.',
  'Capture pidstat, iostat and ZIP-part timing for a large export. Prioritize exposing ready parts during packaging, then design download and packaging as separately limited pipeline stages with shared disk reservation.',
  'No'];
dates[4] = [dates[4][0],
  'Prepared safe BullMQ commands to prioritize client 6313 exports, prioritize all queued exports below a configurable size threshold, and list the complete active, waiting, prioritized and delayed queue order.',
  'Commands use a temporary global queue pause, parameterized PostgreSQL queries, BullMQ changePriority with LIFO placement, state validation and automatic queue resume. No server execution output was provided.',
  'Actual queue reordering is not confirmed. Client 6313 can have only one active export across queued, downloading and packaging states, so E-Library and Video Courses cannot both be queued concurrently.',
  'Run the queue-order report after each priority change and confirm the selected export appears at position 1 while the queue remains resumed.',
  'No'];
dates[5] = [dates[5][0],
  'Created a categorized export-server command runbook with collapsible operational and monitoring playbooks. Compacted terminal tables, pinned SQL to exports_test, disabled production database commands, and fixed shell-unsafe percentage aliases. Reviewed whether every dataset can be queued for every client without Shaman changes.',
  'Local files updated: export-service/EXPORT_SERVER_COMMAND_RUNBOOK.md and export-service/README.md. The runbook contains balanced collapsible sections/code fences and git diff formatting checks passed. Code review confirmed one non-terminal export per client and sequential processing requirements. No server command was executed.',
  'The runbook changes are local and not deployed. All five datasets cannot be queued simultaneously for one client: the unique active-client index and can_create_export behavior permit one non-terminal export per client. A bulk sequential dispatcher does not exist.',
  'Run selected compact monitoring commands on the test server and capture their output. Decide whether to implement a secured sequential dispatcher or continue submitting the next dataset only after the prior client export becomes terminal.',
  'No'];

daily.getRange('A2').values = [['Export project daily updates']];
daily.getRange('A3').values = [['Record only work completed that day. Add a log, commit, test result or export ID as evidence. Leave unknown days blank.']];
daily.getRange('A5:F5').values = [[
  'Date', 'Completed today', 'Evidence / result', 'Blocker or risk', 'Next action', 'Manager update sent?'
]];
daily.getRange('A6:F35').values = dates;
daily.getRange('A6:A35').setNumberFormat('dd mmm yyyy');
daily.getRange('F6:F35').dataValidation = { rule: { type: 'list', values: ['Yes', 'No', 'Not needed'] } };
daily.tables.add('A5:F35', true, 'DailyUpdatesTable');
daily.freezePanes.freezeRows(5);
daily.showGridLines = false;
daily.tabColor = '#17365D';
daily.getRange('A2:F35').format.font = { name: 'Arial', size: 10, color: '#202A35' };
daily.getRange('A2').format.font = { name: 'Arial', size: 15, bold: true, color: '#17365D' };
daily.getRange('A3:F3').format.font = { name: 'Arial', size: 10, italic: true, color: '#566575' };
daily.getRange('A5:F5').format = { fill: '#17365D', font: { name: 'Arial', size: 10, bold: true, color: '#FFFFFF' }, rowHeight: 28 };
daily.getRange('A6:F35').format.rowHeight = 38;
daily.getRange('A8:F8').format.rowHeight = 96;
daily.getRange('A9:F9').format.rowHeight = 96;
daily.getRange('A10:F10').format.rowHeight = 96;
daily.getRange('A11:F11').format.rowHeight = 108;
daily.getRange('A6:F35').format.verticalAlignment = 'center';
daily.getRange('B6:E35').format.wrapText = true;
daily.getRange('A:A').format.columnWidth = 15;
daily.getRange('B:B').format.columnWidth = 49;
daily.getRange('C:C').format.columnWidth = 48;
daily.getRange('D:D').format.columnWidth = 39;
daily.getRange('E:E').format.columnWidth = 39;
daily.getRange('F:F').format.columnWidth = 23;
daily.getRange('B6:F35').format.fill = '#FFF9E6';

const milestones = [
  ['2026-10-09', 'Server setup', 'Validated /data mount UUID and export service mount access under systemd sandbox.', 'Observed on server', 'findmnt output shared in chat; exportsrv test succeeded.'],
  ['2026-10-09', 'Acceptance test', 'Ran test-environment acceptance for ten files, tenant rejection, ticket, HEAD, Range and protected path.', 'Observed on server', 'Acceptance output: passed for export 9f32ebff-8462-405e-a2b5-925c0d8e5e97.'],
  ['2026-10-10', 'Manifest upload', 'Moved to complete SQL-row manifest upload; investigated Dropbox OAuth invalid_grant and missing paths.', 'Diagnosed', 'Export logs and Dropbox probes shared in chat.'],
  ['2026-10-12', 'Dropbox path', 'Confirmed the known direct Dropbox path works with access token; investigated stored ID/path failures.', 'Observed on server', 'Metadata size 19,262,998 bytes and temporary link probe passed.'],
  ['2026-10-12', 'Node service', 'Verified API/worker release and path-only upload validation after service restart.', 'Observed on server', 'ready response and verify-upload.js output shared in chat.'],
  ['2026-10-12', 'Test Series', 'Developed Test Series export path; initial PDF dependency deployment failed on Ubuntu 26.04 and was rolled back.', 'Incident / recovery', 'Playwright install error and restored services reported in chat.'],
  ['2026-10-13', 'Client export test', 'Ran client 905 E-Library export end-to-end: 50/50 files, ZIP ticket and completed ZIP download.', 'Observed on server/client', 'Export 5a4964d0-1efc-4aba-bcaa-59322486b11b; downloaded 150,917,372-byte ZIP.'],
  ['2026-11-04', 'Large export', 'Investigated E-Library 4,005-file job at zero progress; metadata stage resolved 2,308 files.', 'Diagnosed', 'Export e35fa8ab-6bf6-4444-a687-d57022c9ff63; SQL counts and worker logs.'],
  ['2026-11-04', 'Availability', 'Investigated Cloudflare 522 from the Shaman origin during export activity.', 'Diagnosed', 'Cloudflare error payload shared in chat; origin connectivity diagnosis.'],
  ['2026-11-05', 'Video limits', 'Diagnosed Video Courses manifest rejected at 7,461 records because estimated source size exceeded configured limit.', 'Diagnosed', 'Request 5b6bbd28-a6c2-4ee1-8e48-5451148005f4; estimated 1.555 TiB.'],
  ['2026-11-12', 'Production transition', 'Restored schema-only export tables to production database and confirmed zero production jobs.', 'Observed on server', 'pg_restore and SELECT count(*) output shared in chat.'],
  ['2026-11-13', 'Test Series scope', 'Confirmed HTML renderer and analyzed mismatch between portal accessible test count and client-owned export query.', 'Code reviewed', 'handlers/wl_admin.py origin_wl_id predicate; export-service HTML renderer.'],
  ['2026-11-13', 'Test Series failure', 'Localized manifest failure at test 51681, chunk 415, record 2: invalid question ID.', 'Diagnosed', 'Export 0ddc6256-1be5-4877-ac0c-9be824476285; error_code transfer2.'],
  ['2026-11-13', 'Test Series fix', 'Implemented registration and skipping of malformed test rows, retaining exact field/reason in export_files.', 'Implemented locally', 'export-service/src/repositories.js; focused Test Series and upload tests passed.'],
  ['2026-11-13', 'Deployment handoff', 'Packaged repositories.js hotfix and supplied server deployment and rollback commands.', 'Packaged / server handoff', 'output/export-service-invalid-test-skip-20261113.zip; server install commands shared.'],
  ['2026-11-14', 'Operations', 'Prepared read-only queue, file transfer and packaging monitoring commands; reviewed expiration and job order controls.', 'Guidance provided', 'Queue/monitor commands in chat; production execution not independently verified.'],
  ['2026-11-16', 'Storage audit', 'Measured retained export data and reconciled filesystem use with export database records.', 'Observed on server', '/data/exports reported 7.1 TB. exports_test reported 66 exports, 182 ready ZIP parts and 6,184 GB; exports reported zero ready parts.'],
  ['2026-11-16', 'Retention cutover', 'Prepared a queue-safe seven-day retention cutover that waits for the active attempt, reloads API/worker settings, synchronizes job and ZIP deadlines, resumes the queue and restarts cleanup.', 'Guidance provided', 'Server execution is pending. The first attempt stopped before queue pause because the manual exportsrv process could not read the root-only environment file.'],
  ['2026-11-16', 'Operations runbook', 'Prepared client, dataset, export, queue, failure, ZIP, disk and terminal-dashboard commands for structured operational records.', 'Guidance provided', 'Commands were supplied in Notion-ready sections. No production execution was independently verified.'],
  ['2026-11-17', 'Packaging analysis', 'Reviewed store-only ZIP64 packaging and identified the minimum 3 TiB local I/O path for a 1.5 TiB export, plus measurement and staged-pipeline options.', 'Code reviewed / guidance provided', 'packaging.js uses store=true, sequential entries, 50 GiB parts and inline SHA-256. No production benchmark or optimization deployment was reported.'],
  ['2026-11-17', 'Monitoring dashboard', 'Prepared overall job-state, active queue, ready ZIP, ticket-generation, download-authorization, failure, expiration and storage commands.', 'Guidance provided', 'Commands use exports_test, PostgreSQL, BullMQ and journal logs. Server execution was not independently verified.'],
  ['2026-11-18', 'Queue prioritization', 'Prepared client/dataset and configurable size-based prioritization commands plus a complete BullMQ queue-order report.', 'Guidance provided', 'Commands validate queued state, pause and resume BullMQ around reordering, and preserve selected size order. Server execution was not independently verified.'],
  ['2026-11-19', 'Export operations runbook', 'Created a collapsible export-server command and monitoring runbook, compacted terminal views, pinned commands to exports_test and documented the one-active-export-per-client bulk-queue limitation.', 'Implemented locally / code reviewed', 'Local Markdown and README changes passed structural and git diff checks. No server deployment or command execution was reported.'],
];

history.getRange('A2').values = [['Export project milestones']];
history.getRange('A3').values = [['Dates reflect evidence in the project conversation. “Observed” describes shared command output; it is not an independent production audit.']];
history.getRange('A5:E5').values = [['Evidence date', 'Workstream', 'Work / outcome', 'Evidence status', 'Reference']];
history.getRange(`A6:E${5 + milestones.length}`).values = milestones.map(row => [new Date(row[0] + 'T00:00:00Z'), ...row.slice(1)]);
history.getRange(`A6:A${5 + milestones.length}`).setNumberFormat('dd mmm yyyy');
history.tables.add(`A5:E${5 + milestones.length}`, true, 'ProjectHistoryTable');
history.freezePanes.freezeRows(5);
history.showGridLines = false;
history.getRange(`A2:E${5 + milestones.length}`).format.font = { name: 'Arial', size: 10, color: '#202A35' };
history.getRange('A2').format.font = { name: 'Arial', size: 15, bold: true, color: '#17365D' };
history.getRange('A3:E3').format.font = { name: 'Arial', size: 10, italic: true, color: '#566575' };
history.getRange('A5:E5').format = { fill: '#17365D', font: { name: 'Arial', size: 10, bold: true, color: '#FFFFFF' }, rowHeight: 28 };
history.getRange(`A6:E${5 + milestones.length}`).format.rowHeight = 43;
history.getRange('A22:E24').format.rowHeight = 72;
history.getRange('A25:E26').format.rowHeight = 72;
history.getRange('A27:E27').format.rowHeight = 72;
history.getRange('A28:E28').format.rowHeight = 72;
history.getRange(`A6:E${5 + milestones.length}`).format.verticalAlignment = 'center';
history.getRange(`B6:E${5 + milestones.length}`).format.wrapText = true;
history.getRange('A:A').format.columnWidth = 17;
history.getRange('B:B').format.columnWidth = 22;
history.getRange('C:C').format.columnWidth = 76;
history.getRange('D:D').format.columnWidth = 24;
history.getRange('E:E').format.columnWidth = 78;

workbook.recalculate();
for (const [sheetName, range, previewName] of [
  ['Daily updates','A2:F11','Daily-updates'],
  ['Project history','A2:E9','Project-history'],
  ['Project history','A24:E28','Project-history-latest']
]) {
  const inspected = await workbook.inspect({ kind: 'table', range: `${sheetName}!${range}`, include: 'values,formulas', tableMaxRows: 10, tableMaxCols: 6 });
  console.log(sheetName, inspected.ndjson);
  const preview = await workbook.render({ sheetName, range, scale: 1.4, format: 'png' });
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, `${previewName}.png`), new Uint8Array(await preview.arrayBuffer()));
}
const errors = await workbook.inspect({ kind: 'match', searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!', options: { useRegex: true, maxResults: 20 } });
console.log('Formula errors', errors.ndjson);
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(path.join(outputDir, 'export-project-work-tracker.xlsx'));
console.log('Saved', path.join(outputDir, 'export-project-work-tracker.xlsx'));
