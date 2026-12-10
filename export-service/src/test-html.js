import { load } from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import { hasOptions, normalizeTest, languageName, questionAttachmentPath } from './test-data.js';

const ASSET_BASE = 'https://testseries.edugorilla.com';
const MATHJAX = '<script type="text/javascript" id="MathJax-script" async src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.0/es5/tex-mml-chtml.js"></script>';
const escape = text => String(text ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function assetUrl(source, base = ASSET_BASE) {
  if (typeof source !== 'string' || !source.trim()) return null;
  if (/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(source)) return source;
  try {
    const url = new URL(source, base);
    const approved = url.hostname === 'edugorilla.com' || url.hostname.endsWith('.edugorilla.com');
    return url.protocol === 'https:' && !url.username && !url.password && approved ? url.href : null;
  } catch { return null; }
}

export function safeFragment(source, base = ASSET_BASE) {
  const $ = load(String(source ?? ''), {}, false);
  $('script').each((_, element) => {
    const type = ($(element).attr('type') || '').toLowerCase();
    if (type.startsWith('math/tex')) {
      const math = $(element).text();
      $(element).replaceWith(type.includes('display') ? '\\[' + escape(math) + '\\]' : '\\(' + escape(math) + '\\)');
    } else $(element).remove();
  });
  $('.MathJax_Preview, .MathJax, .MathJax_Display, mjx-container').remove();
  $('style,iframe,object,embed,form,input,button').remove();
  $('img').each((_, element) => {
    const image = $(element), url = assetUrl(image.attr('src'), base);
    if (url) image.attr('src', url);
    else image.remove();
  });
  $('a').each((_, element) => {
    const anchor = $(element), url = assetUrl(anchor.attr('href'), base);
    if (url) anchor.attr('href', url).attr('target', '_blank').attr('rel', 'noopener noreferrer');
    else anchor.removeAttr('href').removeAttr('target').removeAttr('rel');
  });
  const mathTags = ['math','mrow','mi','mn','mo','ms','mtext','mspace','msup','msub','msubsup','mfrac','msqrt',
    'mroot','mfenced','mtable','mtr','mtd','mover','munder','munderover','semantics','annotation'];
  return sanitizeHtml($.html(), {
    allowedTags: ['p','div','span','br','b','strong','i','em','u','s','sub','sup','a','table','thead','tbody',
      'tfoot','tr','th','td','caption','ul','ol','li','img','blockquote','hr','h1','h2','h3','h4','h5','h6', ...mathTags],
    allowedAttributes: { '*': ['dir','style'], a: ['href','target','rel'], img: ['src','alt','title','width','height'],
      td: ['colspan','rowspan'], th: ['colspan','rowspan'], ol: ['type','start'], math: ['display','xmlns'],
      annotation: ['encoding'] },
    allowedStyles: { '*': {
      'text-align': [/^(left|right|center|justify|start|end)$/i],
      'font-weight': [/^(normal|bold|[1-9]00)$/i], 'font-style': [/^(normal|italic|oblique)$/i],
      'text-decoration': [/^(underline|line-through)$/i], 'vertical-align': [/^(top|middle|bottom|sub|super)$/i],
    } },
    allowedSchemes: ['https','data'], allowedSchemesByTag: { img: ['https','data'], a: ['https'] },
  });
}

function addWarning(test, code, language) {
  const current = test.warnings.find(item => item.code === code && item.language_id === language);
  if (current) current.count += 1;
  else test.warnings.push({ code, language_id: language, count: 1 });
}

export class TestHtmlRenderer {
  constructor(config = {}, log = null) {
    this.log = log; this.attachments = new Map();
    this.maxBytes = Number(config.htmlAttachmentMaxBytes) || 8 * 1024 * 1024;
  }
  async attachment(path) {
    if (this.attachments.has(path)) return this.attachments.get(path);
    const task = (async () => {
      const url = assetUrl(path);
      if (!url) throw new Error('html_attachment_denied');
      let response;
      try { response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) }); }
      catch { throw new Error('html_attachment_unavailable'); }
      if (!response.ok) throw new Error('html_attachment_unavailable');
      const declared = Number(response.headers.get('content-length') || 0);
      if (declared > this.maxBytes) throw new Error('html_attachment_too_large');
      const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
      if (type.startsWith('image/')) return '<img src="' + url.href + '" alt="">';
      if (!['text/html', 'application/xhtml+xml'].includes(type)) throw new Error('html_attachment_invalid');
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > this.maxBytes) throw new Error('html_attachment_too_large');
      const $ = load(bytes.toString('utf8'));
      return safeFragment($('body').html() ?? '', url);
    })();
    this.attachments.set(path, task);
    try { return await task; } catch (error) { this.attachments.delete(path); throw error; }
  }
  async render(row, language) {
    const languageId = String(language), test = normalizeTest(row), embedded = new Map();
    if (!test.languages.includes(languageId)) throw new Error('html_language_invalid');
    for (const section of test.sections) {
      for (const question of section.sec_questions) {
        const content = question.que?.[languageId];
        const path = content?.fname ? questionAttachmentPath(question.fid, content.fname) : null;
        if (!path || embedded.has(path)) continue;
        try { embedded.set(path, await this.attachment(path)); }
        catch (error) {
          embedded.set(path, null);
          addWarning(test, 'attachment_content_unavailable_omitted', languageId);
          this.log?.warn({ event: 'test_html_attachment_unavailable', code: error.message },
            'Attached Test Series content could not be embedded');
        }
      }
    }
    const buffer = testHtml(test, languageId, embedded);
    return { buffer, bytes: buffer.length, questionCount: test.questionCount,
      warnings: test.warnings.filter(item => !item.language_id || item.language_id === languageId) };
  }
  close() { this.attachments.clear(); }
}

function optionLabel(index) {
  let label = '';
  for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
    label = String.fromCharCode(65 + (number - 1) % 26) + label;
  }
  return label;
}

function correctAnswer(question, values) {
  if (hasOptions(question)) return values.flatMap((flag, index) => flag ? [optionLabel(index)] : []).join(', ');
  if (question.qtmpl === 4 && values.length) {
    const [minimum, maximum] = values.map(Number);
    return minimum === maximum ? String(minimum) : minimum + ' to ' + maximum;
  }
  return values[0]?.trim() ? safeFragment(values[0]) : '';
}

export function testHtml(test, language, embeddedAttachments = new Map()) {
  const languageLabel = languageName(language), direction = ['13', '15'].includes(language) ? 'rtl' : 'ltr';
  const languageCode = ({ '1': 'en', '2': 'hi' })[language] || 'und';
  let questions = '', solutions = '', answerRows = '', globalNumber = 0, hasSolutions = false;
  for (const section of test.sections) {
    if (!section.sec_questions.length) continue;
    const sectionName = section.sec_name?.[language] || 'Section';
    questions += '<section><h2>' + escape(sectionName) + '</h2>';
    let sectionSolutions = '', sectionHasSolutions = false;
    let previousPassage = null, previousSolutionPassage = null, previousAttachment = null;
    for (const question of section.sec_questions) {
      globalNumber += 1;
      const content = question.que[language], answer = test.answers[section.sec_id]?.[question.qid]?.[language];
      const values = answer?.[0] ?? [], attachment = content.fname ? questionAttachmentPath(question.fid, content.fname) : null;
      if (question.pid && question.pid !== previousPassage) {
        const passage = section.passages?.[question.pid]?.[language];
        if (typeof passage === 'string') {
        questions += '<div class="passage"><strong>Passage</strong>' +
          safeFragment(passage) + '</div>';
        }
      }
      if (attachment && attachment !== previousAttachment) {
        const embedded = embeddedAttachments.get(attachment);
        if (embedded) questions += '<div class="passage attached-content"><strong>Passage</strong>' + embedded + '</div>';
      }
      previousPassage = question.pid; previousAttachment = attachment;
      questions += '<article class="question"><h3>Question ' + globalNumber +
        '<span class="marks">Marks ' + escape(question.max_marks) + ' &nbsp; Negative ' + escape(question.neg_marks) +
        '</span></h3><div class="question-content">' + safeFragment(content.q_string) + '</div>';
      if (hasOptions(question)) {
        questions += content.q_option.length ? '<ol class="options" type="A">' + content.q_option.map(option =>
          '<li>' + safeFragment(option) + '</li>').join('') + '</ol>' : '';
      } else questions += '<div class="response-line"></div>';
      questions += '</article>';

      const correct = correctAnswer(question, values) || 'Answer unavailable';
      answerRows += '<tr><td>' + globalNumber + '</td><td>' + correct + '</td></tr>';
      let solutionBody = '';
      if (question.spid && question.spid !== previousSolutionPassage) {
        const solutionPassage = test.solutionPassages[section.sec_id]?.[question.spid]?.[language];
        if (typeof solutionPassage === 'string') {
        solutionBody += '<div class="passage"><strong>Solution passage</strong>' +
          safeFragment(solutionPassage) + '</div>';
        }
      }
      previousSolutionPassage = question.spid;
      if (answer?.[1]?.trim()) solutionBody += '<div class="explanation">' + safeFragment(answer[1]) + '</div>';
      if (answer?.[2]?.sh_exp) solutionBody += '<div class="short-explanation">' + safeFragment(answer[2].sh_exp) + '</div>';
      if (solutionBody) {
        sectionHasSolutions = true; hasSolutions = true;
        sectionSolutions += '<article class="solution"><h3>Question ' + globalNumber +
          '</h3><p><strong>Answer:</strong> ' + correct + '</p>' + solutionBody + '</article>';
      }
    }
    questions += '</section>';
    if (sectionHasSolutions) solutions += '<section><h2>' + escape(sectionName) + '</h2>' + sectionSolutions + '</section>';
  }
  return Buffer.from('<!doctype html><html lang="' + languageCode + '" dir="' + direction + '"><head>' +
    '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + escape(test.row.test_name) + ' ' + escape(languageLabel) + '</title>' + MATHJAX +
    '<style>body{font-family:"Noto Sans Devanagari","Nirmala UI","Noto Sans",Arial,sans-serif;line-height:1.65;color:#172233;max-width:960px;margin:0 auto;padding:32px}' +
    'h1{font-size:2rem;margin:0}h2{font-size:1.35rem;border-bottom:1px solid #cbd5e1;padding-bottom:8px;margin-top:32px}h3{font-size:1rem;margin:20px 0 8px}' +
    '.subtitle{color:#526277;margin:6px 0 24px}.marks{float:inline-end;font-size:.82rem;font-weight:normal;color:#526277}.question,.solution{break-inside:avoid;margin-bottom:24px}' +
    '.options{padding-inline-start:32px}.options li{padding:4px 0}.passage{border-inline-start:3px solid #cbd5e1;padding:10px 14px;margin:14px 0;background:#f8fafc}' +
    '.response-line{height:28px;width:60%;border-bottom:1px solid #94a3b8}' +
    'img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d5dce5;padding:7px 10px;text-align:start}' +
    '.answer-key,.solutions{break-before:page}@media print{body{max-width:none;padding:0}.question,.solution{break-inside:avoid}.attachment a{color:#172233}}</style>' +
    '</head><body><header><h1>' + escape(test.row.test_name) + '</h1><div class="subtitle">' +
    escape(languageLabel) + ' &nbsp; ' + test.questionCount + ' questions</div></header>' +
    '<main><div class="question-paper">' + questions + '</div><section class="answer-key"><h1>Answer key</h1>' +
    '<table><thead><tr><th>Question</th><th>Correct answer</th></tr></thead><tbody>' + answerRows +
    '</tbody></table></section>' + (hasSolutions ? '<section class="solutions"><h1>Solutions</h1>' + solutions +
    '</section>' : '') + '</main></body></html>', 'utf8');
}
