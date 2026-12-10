import { HttpError } from './auth.js';

export const LANGUAGE_NAMES = { '1': 'English', '2': 'Hindi' };
function invalid(field, reason) { throw new HttpError(400, 'invalid_test_record', { field, reason }); }
function parsed(value, field) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { invalid(field, 'invalid_json'); }
}

export function hasOptions(question) {
  return question.qtmpl >= 1 && question.qtmpl <= 3;
}

export function questionAttachmentPath(fid, fname) {
  const parts = [String(fid), fname];
  if (parts.some(part => !part || part === '.' || part === '..' || /[/\\%\x00-\x1f\x7f]/.test(part))) return null;
  return '/static/media/qdump/' + parts.map(encodeURIComponent).join('/');
}

function addAnswerWarning(warnings, code, language) {
  const current = warnings.find(warning => warning.code === code && warning.language_id === language);
  if (current) current.count += 1;
  else warnings.push({ code, language_id: language, count: 1 });
}

function validateAnswer(solution, question, content, warnings, language) {
  if (solution == null) return false;
  if (!Array.isArray(solution) || !Array.isArray(solution[0]) ||
      (solution[1] != null && typeof solution[1] !== 'string')) {
    addAnswerWarning(warnings, 'invalid_answer_omitted', language);
    return false;
  }
  const values = solution[0];
  if (!values.length) return false;
  if (hasOptions(question)) {
    let converted = false;
    const normalized = values.map(flag => {
      if (flag === 0 || flag === 1) return flag;
      if (flag === false || flag === '0') { converted = true; return 0; }
      if (flag === true || flag === '1') { converted = true; return 1; }
      return null;
    });
    if (normalized.some(flag => flag == null)) {
      solution[0] = [];
      addAnswerWarning(warnings, 'invalid_option_flags_omitted', language);
      return false;
    }
    if (normalized.length > content.q_option.length && normalized.slice(content.q_option.length).some(Boolean)) {
      solution[0] = [];
      addAnswerWarning(warnings, 'out_of_range_option_flags_omitted', language);
      return false;
    }
    if (normalized.length < content.q_option.length) {
      normalized.push(...Array(content.q_option.length - normalized.length).fill(0));
      addAnswerWarning(warnings, 'legacy_option_flags_padded', language);
    } else if (normalized.length > content.q_option.length) {
      normalized.length = content.q_option.length;
      addAnswerWarning(warnings, 'extra_false_option_flags_trimmed', language);
    }
    if (converted) addAnswerWarning(warnings, 'legacy_option_flags_converted', language);
    solution[0] = normalized;
    return normalized.some(Boolean);
  }
  if (question.qtmpl === 4) {
    if (values.length !== 2 || values.some(value =>
      (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) ||
      !Number.isFinite(Number(value))) || Number(values[0]) > Number(values[1])) {
      solution[0] = [];
      addAnswerWarning(warnings, 'invalid_numeric_answer_omitted', language);
      return false;
    }
    return true;
  }
  if (typeof values[0] !== 'string') {
    solution[0] = [];
    addAnswerWarning(warnings, 'invalid_text_answer_omitted', language);
    return false;
  }
  return Boolean(values[0].trim());
}

export function normalizeTest(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) invalid('record', 'expected_object');
  if (!Number.isSafeInteger(row.test_id)) invalid('test_id', 'integer_required');
  if (typeof row.test_name !== 'string' || !row.test_name.trim()) invalid('test_name', 'required_text');
  const warnings = [];
  const qdata = parsed(row.qdata, 'qdata');
  let answers = parsed(row.answer, 'answer') ?? {};
  let solutionPassages = parsed(row.sol_passage, 'sol_passage') ?? {};
  if (!Array.isArray(qdata?.sec_details) || !qdata.sec_details.length) invalid('qdata', 'sections_required');
  if (typeof answers !== 'object' || Array.isArray(answers)) {
    answers = {};
    warnings.push({ code: 'invalid_answer_container_omitted', count: 1 });
  }
  if (typeof solutionPassages !== 'object' || Array.isArray(solutionPassages)) {
    solutionPassages = {};
    warnings.push({ code: 'invalid_solution_container_omitted', count: 1 });
  }
  const supplied = parsed(row.lang_supported, 'lang_supported');
  const actualLanguages = new Set();
  for (const section of qdata.sec_details) {
    if (!Array.isArray(section?.sec_questions)) invalid('qdata', 'questions_required');
    for (const question of section.sec_questions) {
      for (const language of Object.keys(question?.que || {})) actualLanguages.add(language);
    }
  }
  const languages = Array.isArray(supplied) ? [...new Set(supplied.map(String))] : [...actualLanguages];
  if (!languages.length || languages.some(id => !/^[0-9]{1,3}$/.test(id))) invalid('lang_supported', 'invalid_language_ids');
  let questionCount = 0;
  const seenSections = new Set();
  const missingAnswers = new Map();
  for (const section of qdata.sec_details) {
    if (typeof section.sec_id !== 'string' || !section.sec_id || seenSections.has(section.sec_id)) invalid('qdata', 'invalid_section_id');
    seenSections.add(section.sec_id);
    const seenQuestions = new Set();
    for (const question of section.sec_questions) {
      if (![1, 2, 3, 4, 5].includes(question?.qtmpl)) invalid('qtmpl', 'unsupported_question_template');
      if (typeof question.qid !== 'string' || !question.qid || seenQuestions.has(question.qid)) invalid('qdata', 'invalid_question_id');
      seenQuestions.add(question.qid);
      for (const language of languages) {
        const content = question.que?.[language], solution = answers[section.sec_id]?.[question.qid]?.[language];
        if (typeof content?.q_string !== 'string') invalid('qdata', 'missing_question_language');
        if (hasOptions(question) && (!Array.isArray(content.q_option) || !content.q_option.length)) {
          content.q_option = [];
          addAnswerWarning(warnings, 'missing_options_omitted', language);
        } else if (hasOptions(question) && content.q_option.some(option => typeof option !== 'string')) {
          content.q_option = content.q_option.map(option =>
            ['string', 'number', 'boolean'].includes(typeof option) ? String(option) : 'Option unavailable');
          addAnswerWarning(warnings, 'malformed_options_normalized', language);
        }
        if (question.pid && typeof section.passages?.[question.pid]?.[language] !== 'string') {
          invalid('qdata', 'missing_passage_language');
        }
        if (question.spid && typeof solutionPassages[section.sec_id]?.[question.spid]?.[language] !== 'string') {
          addAnswerWarning(warnings, 'missing_solution_passage_omitted', language);
        }
        if (content.fname && (typeof content.fname !== 'string' ||
            (!Number.isSafeInteger(question.fid) && (typeof question.fid !== 'string' || !question.fid)))) {
          addAnswerWarning(warnings, 'invalid_question_attachment_omitted', language);
          delete content.fname;
        }
        if (!validateAnswer(solution, question, content, warnings, language)) {
          missingAnswers.set(language, (missingAnswers.get(language) ?? 0) + 1);
        }
      }
      questionCount++;
    }
  }
  if (!questionCount) invalid('qdata', 'empty_test');
  if (row.total_question_count != null && Number(row.total_question_count) !== questionCount)
    warnings.push({ code: 'question_count_mismatch', declared: Number(row.total_question_count), actual: questionCount });
  for (const [language, count] of missingAnswers) {
    warnings.push({ code: 'missing_answers', language_id: language, count });
  }
  return { row, sections: qdata.sec_details, answers, solutionPassages, languages, questionCount, warnings };
}
export function languageName(id) { return LANGUAGE_NAMES[id] || 'Language ' + id; }
export function testFolders(row) {
  return ['Test Series', row.category_name, row.exam_group_name, row.exam_name,
    row.section_group_name, row.section_name, row.test_name]
    .filter(value => typeof value === 'string' && value.trim() &&
      !/^unclassified(?:\s|$)/i.test(value.trim()));
}
