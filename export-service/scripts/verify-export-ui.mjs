// Browser regression checks against the actual export UI functions and jQuery.
// API responses are mocked; this never contacts Tornado or submits an export job.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = await fs.readFile(path.join(root, 'static/js/wl_admin/homepage.js'), 'utf8');
const ui = source.slice(source.indexOf("const WL_ADMIN_EXPORT_URL ="));
const jquery = await fs.readFile(path.join(root, 'static/node_modules/coreui/dist/vendors/jquery/js/jquery.min.js'), 'utf8');
const template = await fs.readFile(path.join(root, 'template/wl_admin/homepage.html'), 'utf8');
const baseTemplate = await fs.readFile(path.join(root, 'template/wl_admin/base.html'), 'utf8');
const panelMarkup = template.slice(template.indexOf('<div class="card mt-3" id="wl_admin_export_panel">'),
  template.indexOf('        {% end %}', template.indexOf('<div class="card mt-3" id="wl_admin_export_panel">')));
const tickerMarkup = baseTemplate.match(/<div class="admin-notice-row">[\s\S]*?<\/div>/)[0];
const coreCss = await fs.readFile(path.join(root, 'static/node_modules/coreui/dist/css/style.css'), 'utf8');
const args = process.argv.slice(2);
const index = args.indexOf('--browser');
const browser = await chromium.launch({ headless: true, ...(index >= 0 ? { executablePath: args[index + 1] } : {}) });
const page = await browser.newPage();
const pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message));
const jobId = '11111111-1111-4111-8111-111111111111';
const partId = '22222222-2222-4222-8222-222222222222';
const job = { id: jobId, dataset_key: 'test_series', dataset_label: 'Test Series', status: 'manifest_building',
  progress_percent: 0, file_count: 2, downloaded_count: 0, parts: [] };
const wrap = data => ({ status: true, result: { data } });
let jobs = [], history = [], rejectCreate = false;
let allowedDatasets = ['test_series', 'e_library', 'users'];
const counts = { features: 0, status: 0, create: 0, ticket: 0, download: 0 };
const state = () => ({ allowed_datasets: allowedDatasets, active_jobs: jobs,
  previous_exports: history, can_create_export: !jobs.length, disabled_reason: jobs.length ? 'An export is already in progress.' : null });
try {
  await page.route('http://export-ui.test/', route => route.fulfill({ contentType: 'text/html', body: `
    <body class="app header-fixed sidebar-fixed sidebar-lg-show admin-notice-enabled">
    <header class="app-header"></header><div class="app-body"><div class="sidebar"></div>
    <main class="main">${tickerMarkup}<div style="max-width:360px;padding:16px">${panelMarkup}</div></main></div>
    <div id="pace_overlay" style="display:none"></div></body>` }));
  await page.route('http://export-ui.test/api/v1/generic_handler**', route => {
    counts.features++;
    return route.fulfill({ json: wrap({ allowed_urls: ['/wl_admin/content_export'], ft_allow_test_series: false, ft_allow_e_library: false }) });
  });
  await page.route('http://export-ui.test/wl_admin/content_export**', async route => {
    const request = route.request();
    assert.equal(request.headers()['x-requested-with'], 'XMLHttpRequest');
    if (request.method() === 'GET') {
      counts.status++;
      return route.fulfill({ json: wrap(state()) });
    }
    const body = new URLSearchParams(request.postData());
    assert.equal(body.has('client_id'), false);
    if (body.get('action') === 'create_export') {
      counts.create++;
      assert.equal(body.get('dataset_key'), 'test_series');
      await new Promise(resolve => setTimeout(resolve, 100));
      if (rejectCreate) return route.fulfill({ json: { status: false, result: null, msg: 'No records are available for Test Series in this client.' } });
      jobs = [job];
      return route.fulfill({ status: 202, json: wrap({ created: true, job: { ...job, file_count: 0 }, message: 'Preparing export.' }) });
    }
    assert.equal(body.get('action'), 'get_download_url');
    assert.equal(body.get('export_id'), jobId);
    assert.equal(body.get('part_id'), partId);
    counts.ticket++;
    return route.fulfill({ json: wrap({ url: 'https://exports.edugorilla.org/api/v1/download/fresh-ui-test-ticket' }) });
  });
  await page.route('https://exports.edugorilla.org/api/v1/download/**', route => {
    assert.equal(route.request().url().endsWith('/fresh-ui-test-ticket'), true);
    counts.download++;
    return route.fulfill({ status: 200, headers: { 'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="test.zip"' }, body: Buffer.from('Mock ZIP download') });
  });
  await page.goto('http://export-ui.test/');
  await page.addStyleTag({ content: coreCss });
  await page.addStyleTag({ content: baseTemplate.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/@import[^;]+;/g, '') });
  await page.addStyleTag({ content: template.match(/<style>([\s\S]*?)<\/style>/)[1] });
  await page.addScriptTag({ content: jquery });
  await page.evaluate(() => {
    window.Pace = { ignore: fn => fn() };
    $(document).ajaxStart(() => $('#pace_overlay').show());
    // Drive status refresh explicitly so the mock request counts do not depend on timing.
    window.setInterval = () => 1;
    window.clearInterval = () => {};
  });
  await page.addScriptTag({ content: ui });
  await page.evaluate(() => { initWLAdminContentExports(); initWLAdminContentExports(); });
  await page.waitForFunction(() => $('#wl_export_dataset option[value="e_library"]').length === 1 && !wlAdminExportRequestInFlight);
  assert.equal(await page.locator('#wl_export_dataset option[value="test_series"]').textContent(), 'Test Series');
  assert.equal(await page.locator('label[for="wl_export_dataset"]').textContent(), 'Data item');
  assert.equal(await page.locator('#wl_export_dataset option').first().textContent(), 'Select data item...');
  assert.equal(counts.features, 1); assert.equal(counts.status, 1);
  assert.equal(await page.locator('#wl_export_dataset').inputValue(), '');
  assert.equal(await page.locator('#wl_export_refresh').isVisible(), false);
  assert.equal(await page.locator('#wl_export_last_checked').isVisible(), false);
  assert.equal(await page.locator('#wl_export_panel_message').textContent(), 'Select the data you’d like to download.');
  assert.equal(await page.locator('#wl_export_history_container').isVisible(), false);
  console.log('PASS: initialize once, authoritative datasets, idle refresh and history hidden');
  await page.selectOption('#wl_export_dataset', 'test_series');
  assert.equal(await page.locator('.js-content-export').isEnabled(), true);
  assert.equal(await page.locator('#wl_export_panel_message').textContent(), 'Download rendered questions, answers, images, and equations as HTML files.');
  await page.evaluate(() => { $('.js-content-export').trigger('click'); $('.js-content-export').trigger('click'); });
  assert.equal(await page.locator('#wl_export_dataset').isDisabled(), true);
  assert.equal(await page.locator('#wl_export_refresh').isDisabled(), true);
  await page.waitForFunction(() => !wlAdminExportCreating && !wlAdminExportRequestInFlight);
  assert.equal(counts.create, 1); assert.equal(counts.status, 2);
  assert.equal(await page.locator('#wl_export_active_title').textContent(), 'Test Series: Preparing test data');
  assert.equal(await page.locator('#wl_export_active_text').textContent(), '2 HTML files prepared so far.');
  assert.equal(await page.locator('#wl_export_refresh').isVisible(), true);
  assert.equal(await page.locator('#wl_export_last_checked').isVisible(), true);
  assert.equal(await page.locator('#wl_export_panel_message').textContent(), 'An export is already in progress.');
  assert.equal(await page.locator('#pace_overlay').isVisible(), false);
  console.log('PASS: one Test Series create POST, HTML format shown, one reconciliation, no page overlay');
  jobs = []; history = [{ ...job, status: 'completed', progress_percent: 100,
    parts: [{ id: partId, part_number: 1, can_download: true, download_url: 'https://exports.edugorilla.org/api/v1/download/expired-ticket',
      download_url_expires_at: '2000-01-01T00:00:00Z' }] }];
  await page.click('#wl_export_refresh');
  await page.waitForFunction(() => !wlAdminExportRequestInFlight && $('#wl_export_available_downloads button').length === 1);
  const download = page.waitForEvent('download');
  assert.equal(await page.locator('#wl_export_refresh').isVisible(), false);
  assert.equal(await page.locator('#wl_export_last_checked').isVisible(), false);
  assert.equal(await page.locator('#wl_export_history_container').isVisible(), false);
  await page.click('#wl_export_available_downloads button');
  await download;
  assert.equal(counts.ticket, 1); assert.equal(counts.download, 1); assert.equal(counts.status, 3);
  console.log('PASS: manual refresh shows ready ZIP; download click mints a fresh ticket and GETs its ZIP');
  rejectCreate = true;
  await page.click('.js-content-export');
  await page.waitForFunction(() => !wlAdminExportCreating && !wlAdminExportRequestInFlight);
  assert.equal(await page.locator('#wl_export_panel_message').textContent(), 'No records are available for Test Series in this client.');
  assert.equal(counts.create, 2); assert.equal(counts.status, 4);
  assert.equal(await page.locator('.js-content-export').isDisabled(), false);
  assert.equal(await page.locator('#pace_overlay').isVisible(), false);
  assert.deepEqual(pageErrors, []);
  console.log('PASS: rejected creation reason survives status refresh; controls recover; no JavaScript errors');
  allowedDatasets = ['e_library', 'users'];
  await page.evaluate(() => refreshWLAdminContentExportStatus());
  await page.waitForFunction(() => !wlAdminExportRequestInFlight);
  assert.equal(await page.locator('#wl_export_dataset option[value="test_series"]').count(), 0);
  assert.equal(await page.locator('#wl_export_dataset option[value="e_library"]').count(), 1);
  assert.equal(await page.locator('.js-content-export').isDisabled(), true);
  console.log('PASS: Test Series is removed when the server no longer allows it');
  await page.evaluate(() => {
    renderWLAdminContentExportHistory([
      {dataset_label: 'Users', status: 'expired', created_at: '2026-11-03T10:15:42Z', parts: [{can_download:true}]},
      {dataset_label: 'Test Series', status: 'failed', failure_reason: 'internal error', created_at: '2026-11-03T10:15:42Z', parts: [{can_download:true}]},
      {dataset_label: 'E-Library', status: 'completed', completed_at: '2026-11-03T10:15:42Z', parts: [{can_download:true}]}
    ]);
  });
  await page.click('#wl_export_history_toggle');
  const items = page.locator('#wl_export_history .wl-export-history-item');
  assert.match(await items.nth(0).innerText(), /Download expired/);
  assert.equal(await items.nth(0).locator('button').count(), 0);
  assert.match(await items.nth(1).innerText(), /Unable to complete export/);
  assert.doesNotMatch(await items.nth(1).innerText(), /expired|internal error/i);
  assert.equal(await items.nth(1).locator('button').count(), 0);
  assert.equal(await items.nth(1).locator('.wl-export-history-dot.is-failed').count(), 1);
  assert.equal(await items.nth(2).locator('.wl-export-history-dot:not(.is-failed)').count(), 1);
  assert.ok(await items.nth(0).evaluate(el => getComputedStyle(el).borderTopWidth !== '0px'));
  assert.ok(await page.locator('#wl_export_history').evaluate(el => parseFloat(getComputedStyle(el).rowGap) >= 10));
  assert.equal(await items.nth(2).locator('button').count(), 1);
  assert.doesNotMatch(await items.nth(2).innerText(), /expired/i);
  assert.doesNotMatch(await items.nth(2).locator('.wl-export-history-date').innerText(), /:\d{2}:\d{2}/);
  await page.click('#wl_export_history_toggle');
  await page.evaluate(() => renderWLAdminContentExportHistory([{dataset_label:'Users', status:'failed', parts:[]}]));
  assert.equal(await page.locator('#wl_export_history_container').isVisible(), false);
  for (const width of [1280, 390]) {
    await page.setViewportSize({width, height:900});
    await page.evaluate(() => document.body.classList.remove('sidebar-minimized'));
    await page.waitForTimeout(300);
    const geometry = await page.evaluate(() => {
      const rect = selector => { const r=document.querySelector(selector).getBoundingClientRect(); return {left:r.left,right:r.right,width:r.width}; };
      return {ticker:rect('.admin-notice-ticker'),main:rect('.main'),sidebar:rect('.sidebar'),button:rect('.js-content-export'),select:rect('#wl_export_dataset'), overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.equal(geometry.overflow, false);
    assert.ok(Math.abs(geometry.ticker.left-geometry.main.left)<1);
    if (width >= 992) assert.ok(geometry.ticker.left >= geometry.sidebar.right);
    assert.ok(geometry.button.width < geometry.select.width);
    assert.ok(Math.abs((geometry.button.left+geometry.button.right)-(geometry.select.left+geometry.select.right))<2);
  }
  await page.setViewportSize({width:1280,height:900});
  await page.evaluate(() => document.body.classList.add('sidebar-minimized'));
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => document.querySelector('.admin-notice-ticker').getBoundingClientRect().left >= document.querySelector('.sidebar').getBoundingClientRect().right));
  await page.evaluate(() => {
    document.querySelector('.main').style.minHeight='1800px';
    window.scrollTo(0,300);
  });
  assert.ok(Math.abs(await page.locator('.admin-notice-ticker').evaluate(el => el.getBoundingClientRect().top)-55)<1);
  console.log('PASS: exclusive download/expired/failure states, compact timestamps, collapsed refresh, desktop/mobile/minimized ticker and centered create button');
} finally { await browser.close(); }
