import fs from 'node:fs/promises';
import { load } from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { MathML } from 'mathjax-full/js/input/mathml.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { hasOptions, normalizeTest, languageName, questionAttachmentPath } from './test-data.js';

export class PdfError extends Error {
  constructor(code, diagnostics = {}) { super(code); this.code = code; this.diagnostics = diagnostics; }
}
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const tex = new TeX({ packages: AllPackages.filter(name => !['html', 'require', 'autoload'].includes(name)) });
const equations = mathjax.document('', { InputJax: [tex, new MathML()],
  OutputJax: new SVG({ fontCache: 'none' }) });
const escape = text => String(text ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const ASSET_BASE = 'https://testseries.edugorilla.com';
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

function imageData(type, bytes) {
  const magic = bytes.subarray(0, 12);
  const valid = type === 'image/png' ? magic.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
    type === 'image/jpeg' ? magic[0] === 255 && magic[1] === 216 :
    type === 'image/gif' ? /^GIF8[79]a/.test(magic.toString()) : magic.toString('ascii', 0, 4) === 'RIFF' && magic.toString('ascii', 8, 12) === 'WEBP';
  if (!IMAGE_TYPES.includes(type) || !valid) throw new PdfError('pdf_asset_invalid');
  return 'data:' + type + ';base64,' + bytes.toString('base64');
}

export class TestPdfRenderer {
  constructor(config = {}, log = null) {
    this.config = config; this.log = log; this.browser = null;
    this.origins = new Set(config.pdfAssetOrigins || [ASSET_BASE, 'https://edugorilla.com']);
    this.images = new Map(); this.cacheBytes = 0;
  }
  assetUrl(source, base = ASSET_BASE) {
    let url;
    try { url = new URL(source, base); }
    catch { throw new PdfError('pdf_asset_invalid'); }
    if (url.protocol !== 'https:' || url.username || url.password || !this.origins.has(url.origin)) throw new PdfError('pdf_asset_denied');
    return url;
  }
  async fetchAsset(url) {
    let response;
    try { response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) }); }
    catch { throw new PdfError('pdf_asset_unavailable'); }
    if (!response.ok) throw new PdfError(response.status === 404 ? 'pdf_asset_missing' :
      [401, 403].includes(response.status) ? 'pdf_asset_denied' : 'pdf_asset_unavailable', { httpStatus: response.status });
    return response;
  }
  async image(source, base) {
    if (source.startsWith('data:')) {
      const match = /^data:(image\/[a-z]+);base64,([a-z0-9+/=\s]+)$/i.exec(source);
      if (!match) throw new PdfError('pdf_asset_invalid');
      return imageData(match[1].toLowerCase(), Buffer.from(match[2], 'base64'));
    }
    const url = this.assetUrl(source, base);
    if (this.images.has(url.href)) return this.images.get(url.href);
    const task = (async () => {
      const response = await this.fetchAsset(url);
      const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
      if (!IMAGE_TYPES.includes(type)) throw new PdfError('pdf_asset_invalid');
      const bytes = Buffer.from(await response.arrayBuffer());
      const data = imageData(type, bytes);
      this.cacheBytes += bytes.length;
      return data;
    })();
    this.images.set(url.href, task);
    try { return await task; } catch (error) { this.images.delete(url.href); throw error; }
  }
  async attachment(path) {
    const url = this.assetUrl(path);
    const response = await this.fetchAsset(url);
    const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
    if (IMAGE_TYPES.includes(type)) {
      const data = imageData(type, Buffer.from(await response.arrayBuffer()));
      return '<img src="' + data + '" alt="">';
    }
    if (type !== 'text/html' && type !== 'application/xhtml+xml') throw new PdfError('pdf_asset_invalid');
    const $ = load(await response.text());
    return this.html($('body').html() ?? '', url);
  }
  equation(source, format = 'TeX', display = true) {
    try {
      const svg = adaptor.outerHTML(equations.convert(source, { format, display }));
      if (svg.includes('data-mjx-error')) throw new Error('bad_equation');
      return svg;
    } catch { throw new PdfError('pdf_equation_invalid'); }
  }
  async html(fragment, base) {
    const $ = load(fragment, {}, false), math = [];
    $('[data-export-math]').removeAttr('data-export-math');
    const placeholder = (source, format, display) => {
      const index = math.push(this.equation(source, format, display)) - 1;
      return '<span data-export-math="' + index + '"></span>';
    };
    const replace = (element, source, format = 'TeX', display = true) => {
      $(element).replaceWith(placeholder(source, format, display));
    };
    // Preserve equation source, discard stale browser-generated MathJax markup.
    $('script').each((_, element) => {
      const type = ($(element).attr('type') || '').toLowerCase();
      if (type.startsWith('math/tex')) replace(element, $(element).text(), 'TeX', type.includes('display'));
      else $(element).remove();
    });
    $('.MathJax_Preview, .MathJax, .MathJax_Display, mjx-container, style, iframe, object').remove();
    $('math').each((_, element) => replace(element, $.html(element), 'MathML', $(element).attr('display') === 'block'));
    $('div,p,span').has('br').each((_, element) => {
      const node = $(element);
      if (node.find('[data-export-math],img,svg').length || node.children().not('br').length) return;
      const text = node.text().trim();
      if (/^\\begin\{(?:equation|align|array)\}/.test(text) && /\\end\{(?:equation|align|array)\}$/.test(text)) replace(element, text);
    });
    for (const node of [$.root()[0], ...$('*').toArray()]) {
      for (const child of (node.children || []).filter(child => child.type === 'text')) {
        const source = child.data;
        const matches = tex.findMath([source]);
        if (!matches.length) continue;
        let html = '', end = 0;
        for (const match of matches) {
          html += escape(source.slice(end, match.start.n));
          html += match.display === null ? escape(match.math) : placeholder(match.math, 'TeX', match.display);
          end = match.end.n;
        }
        $(child).replaceWith(html + escape(source.slice(end)));
      }
    }
    for (const element of $('img').toArray()) {
      const source = $(element).attr('src');
      if (!source) throw new PdfError('pdf_asset_invalid');
      $(element).attr('src', await this.image(source, base));
    }
    let clean = sanitizeHtml($.html(), { allowedTags: ['p','div','span','br','b','strong','i','em','u','s','sub','sup',
      'table','thead','tbody','tfoot','tr','th','td','caption','ul','ol','li','img','blockquote','hr','h1','h2','h3','h4','h5','h6'],
      allowedAttributes: { '*': ['dir', 'style'], span: ['data-export-math'], img: ['src','alt'], td: ['colspan','rowspan'],
        th: ['colspan','rowspan'], ol: ['type','start'] },
      allowedStyles: { '*': {
        'text-align': [/^(left|right|center|justify|start|end)$/i],
        'font-weight': [/^(normal|bold|[1-9]00)$/i],
        'font-style': [/^(normal|italic|oblique)$/i],
        'text-decoration': [/^(underline|line-through)$/i],
        'vertical-align': [/^(top|middle|bottom|sub|super)$/i],
      } },
      allowedSchemes: ['data'], allowedSchemesByTag: { img: ['data'] } });
    clean = clean.replace(/<span data-export-math="(\d+)"><\/span>/g, (_, index) => math[Number(index)]);
    return clean;
  }
  async document(test, language) {
    let questions = '', solutions = '', keys = '';
    const attachments = new Map();
    for (const section of test.sections) {
      if (!section.sec_questions.length) continue;
      const title = section.sec_name?.[language] || 'Section';
      const heading = '<h2>' + escape(title) + '</h2>';
      questions += heading;
      solutions += heading;
      keys += heading + '<table class="answer-key"><thead><tr><th>Question</th><th>Correct answer</th></tr></thead><tbody>';
      let number = 0, previousPassage, previousAttachment, previousSolutionPassage;
      for (const question of section.sec_questions) {
        number++;
        const content = question.que[language];
        const answer = test.answers[section.sec_id]?.[question.qid]?.[language];
        const values = answer?.[0] ?? [];
        const path = content.fname ? questionAttachmentPath(question.fid, content.fname) : null;
        if (content.fname && !path) throw new PdfError('pdf_asset_invalid');
        if (path && path !== previousAttachment) {
          if (!attachments.has(path)) attachments.set(path, await this.attachment(path));
          questions += '<div class="passage">' + attachments.get(path) + '</div>';
        }
        if (question.pid && question.pid !== previousPassage) {
          questions += '<div class="passage">' + await this.html(section.passages[question.pid][language]) + '</div>';
        }
        previousAttachment = path;
        previousPassage = question.pid;
        questions += '<article><h3>Question ' + number + '<span class="marks">Marks: ' + escape(question.max_marks) +
          ' | Negative: ' + escape(question.neg_marks) + '</span></h3><div>' +
          await this.html(content.q_string.replace(/&nbsp;/g, '&nbsp; ')) + '</div>';
        let correct = '', correctOptions = '';
        if (hasOptions(question)) {
          const options = [];
          for (const option of content.q_option) options.push(await this.html(option));
          questions += '<ol class="options" type="A"><li>' + options.join('</li><li>') + '</li></ol>';
          const correctIndices = values.flatMap((flag, index) => flag ? [index] : []);
          correct = correctIndices.map(index => String.fromCharCode(65 + index)).join(', ');
          if (correctIndices.length) {
            correctOptions = '<ol class="options" type="A">' + correctIndices.map(index =>
              '<li value="' + (index + 1) + '">' + options[index] + '</li>').join('') + '</ol>';
          }
        } else {
          questions += '<div class="response-line"></div>';
          if (values.length && question.qtmpl === 4) {
            correct = Number(values[0]) === Number(values[1]) ? escape(values[0]) :
              escape(values[0]) + ' to ' + escape(values[1]);
          } else if (values.length) {
            correct = await this.html(values[0]);
          }
        }
        correct ||= 'Answer unavailable';
        questions += '</article>';
        keys += '<tr><td>' + number + '</td><td>' + correct + '</td></tr>';
        solutions += '<article><h3>Question ' + number + '</h3><div class="solution-answer"><strong>Answer:</strong> ' +
          correct + correctOptions + '</div>';
        if (question.spid && question.spid !== previousSolutionPassage) {
          const passage = test.solutionPassages[section.sec_id][question.spid][language];
          solutions += '<div class="passage">' + await this.html(passage) + '</div>';
        }
        previousSolutionPassage = question.spid;
        if (answer?.[1]) solutions += '<div>' + await this.html(answer[1]) + '</div>';
        solutions += '</article>';
      }
      keys += '</tbody></table>';
    }
    const notices = [];
    for (const warning of test.warnings) {
      if (warning.code === 'question_count_mismatch') {
        notices.push('Source metadata lists ' + escape(warning.declared) +
          ' questions. This PDF contains the ' + test.questionCount + ' question records present in the supplied data.');
      } else if (warning.code === 'missing_answers' && warning.language_id === language) {
        notices.push('No correct answer was recorded for ' + warning.count + ' of the questions.');
      }
    }
    const direction = ['13', '15'].includes(language) ? 'rtl' : 'ltr';
    const sectionId = test.row.section_id == null ? '' : ' | Section ' + escape(test.row.section_id);
    return '<!doctype html><html dir="' + direction + '"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src \'none\'">' +
      '<title>' + escape(test.row.test_name) + '</title>' +
      '<style>@page{size:A4}body{font-family:"Noto Sans Devanagari","Nirmala UI","Noto Sans",Arial,sans-serif;font-size:11px;line-height:1.65;color:#172233;margin:0}' +
      'h1{font-size:24px;line-height:1.35;margin:0 0 10px}h2{font-size:17px;border-bottom:1px solid #cbd5e1;padding-bottom:7px;margin:24px 0 14px;break-after:avoid}' +
      'h3{font-size:12px;margin:18px 0 8px;break-after:avoid}.subtitle{color:#526277;margin-bottom:20px}.marks{float:inline-end;font-size:10px;font-weight:normal}' +
      '.notice{border-inline-start:3px solid #b7791f;padding:9px 12px;background:#fff7e6;margin:14px 0}article{margin-bottom:18px}.options{padding-inline-start:24px}.options li{padding:3px 0;break-inside:avoid}' +
      '.question-paper article{margin-bottom:12px}.question-paper h3{margin-top:12px}.question-paper .options{margin:6px 0}.question-paper .options li{padding:1px 0}' +
      '.passage{border-inline-start:2px solid #cbd5e1;padding-inline-start:12px;margin:10px 0;break-after:avoid}.response-line{height:18px;width:55%;border-bottom:1px solid #94a3b8;margin:10px 0}' +
      '.answer-key{width:100%}.answer-key tr{break-inside:avoid}.answer-key td:first-child{width:25%}.solution-answer{margin-bottom:8px}' +
      'img{max-width:100%;max-height:290px;object-fit:contain}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #d5dce5;padding:5px 10px}' +
      'mjx-container svg{max-width:100%;height:auto}mjx-container[display="true"]{display:block;margin:8px 0;max-width:100%}.new-page{break-before:page}p{margin:5px 0}</style></head><body>' +
      '<h1>' + escape(test.row.test_name) + '</h1><div class="subtitle">Test ' + test.row.test_id + ' | ' + escape(languageName(language)) +
      ' | ' + test.questionCount + ' questions' + sectionId + '</div>' +
      notices.map(notice => '<div class="notice">' + notice + '</div>').join('') + '<div class="question-paper">' + questions + '</div>' +
      '<div class="new-page"><h1>Answer key</h1>' + keys + '</div>' +
      '<div class="new-page"><h1>Solutions</h1>' + solutions + '</div></body></html>';
  }
  async render(row, language, filename) {
    const test = normalizeTest(row);
    if (!test.languages.includes(language)) throw new PdfError('pdf_language_invalid');
    if (!this.browser) {
      const { chromium } = await import('playwright');
      try {
        this.browser = await chromium.launch({ headless: true, chromiumSandbox: process.platform === 'linux',
          ...(this.config.pdfExecutablePath ? { executablePath: this.config.pdfExecutablePath } : {}) });
      } catch { throw new PdfError('pdf_browser_unavailable'); }
    }
    const context = await this.browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', route => route.abort());
    try {
      await page.setContent(await this.document(test, language), { waitUntil: 'load', timeout: 30000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      await page.pdf({ path: filename, format: 'A4', printBackground: true, displayHeaderFooter: true,
        headerTemplate: '<span></span>', footerTemplate: '<div style="font-family:Arial;font-size:9px;width:100%;text-align:center;color:#64748b">Test ' +
          row.test_id + ' - ' + escape(languageName(language)) + ' | <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
        margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' } });
      const bytes = (await fs.stat(filename)).size;
      const warnings = test.warnings.filter(warning => !warning.language_id || warning.language_id === language);
      return { bytes, questionCount: test.questionCount, warnings };
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw new PdfError('pdf_render_failed');
    } finally {
      await context.close().catch(() => {});
      if (this.cacheBytes > 100 * 1024 * 1024) { this.images.clear(); this.cacheBytes = 0; }
    }
  }
  async close() { await this.browser?.close().catch(() => {}); this.browser = null; this.images.clear(); }
}
