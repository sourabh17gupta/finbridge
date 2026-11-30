const { scoreFieldConfidence } = require('./confidenceService');

/**
 * Find word confidence entries matching the tokens of an extracted field value.
 */
function findMatchingWords(value, words = []) {
  if (!value || !words.length) return [];
  const tokens = String(value)
    .toLowerCase()
    .split(/[\s:/-]+/)
    .filter((t) => t.length > 0);

  const matched = [];
  for (const token of tokens) {
    const found = words.find((w) => w.text.toLowerCase().replace(/[^a-z0-9]/g, '') === token.replace(/[^a-z0-9]/g, ''));
    if (found) {
      matched.push(found);
    }
  }
  return matched;
}

function buildFieldResult(value, words) {
  const trimmed = value ? String(value).trim() : '';
  const matchedWords = findMatchingWords(trimmed, words);
  return {
    ocrValue: trimmed,
    currentValue: trimmed,
    confidence: scoreFieldConfidence(trimmed, matchedWords),
  };
}

function cleanLineValue(line, labelRegex) {
  return line.replace(labelRegex, '').replace(/^[:\-\s]+/, '').trim();
}

/**
 * Parse synthetic Aadhaar OCR text into structured fields.
 */
function parseAadhaar(text, words = []) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let name = '';
  let dob = '';
  let idNumber = '';
  let gender = '';

  for (const line of lines) {
    if (!name && /^name\s*[:\-]/i.test(line)) {
      name = cleanLineValue(line, /^name/i);
    } else if (!dob && /(dob|date of birth|yob)\s*[:\-]?/i.test(line)) {
      const m = line.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})/);
      dob = m ? m[1] : cleanLineValue(line, /(dob|date of birth|yob)/i);
    } else if (!gender && /(male|female|transgender|gender)/i.test(line)) {
      const g = line.match(/\b(Female|Male|Transgender)\b/i);
      if (g) gender = g[1].toUpperCase();
    }
  }

  // Fallback for Aadhaar 12-digit number (with or without spaces)
  const aadhaarMatch = text.match(/\b(\d{4}\s?\d{4}\s?\d{4})\b/);
  if (aadhaarMatch) {
    idNumber = aadhaarMatch[1].replace(/\s+/g, '');
  }

  // Fallback name if not labeled with "Name:"
  if (!name) {
    const candidate = lines.find(
      (l) =>
        !/government of india|unique identification|aadhaar|dob|male|female|\d{4}/i.test(l) &&
        /^[A-Za-z\s.]{3,50}$/.test(l)
    );
    if (candidate) name = candidate;
  }

  return {
    name: buildFieldResult(name, words),
    dob: buildFieldResult(dob, words),
    idNumber: buildFieldResult(idNumber, words),
    gender: buildFieldResult(gender, words),
    fatherName: buildFieldResult('', words),
  };
}

/**
 * Parse synthetic PAN OCR text into structured fields.
 */
function parsePan(text, words = []) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let name = '';
  let fatherName = '';
  let dob = '';
  let idNumber = '';

  for (const line of lines) {
    if (!name && /^name\s*[:\-]/i.test(line)) {
      name = cleanLineValue(line, /^name/i);
    } else if (!fatherName && /^father(?:'s)?\s*name\s*[:\-]/i.test(line)) {
      fatherName = cleanLineValue(line, /^father(?:'s)?\s*name/i);
    } else if (!dob && /(dob|date of birth)\s*[:\-]?/i.test(line)) {
      const m = line.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})/);
      dob = m ? m[1] : '';
    }
  }

  // Standard PAN format or near-miss alphanumeric 10-char token after PAN label
  const panLabeled = text.match(/(?:PAN|Permanent Account Number)\s*[:\-]?\s*([A-Z0-9]{8,12})/i);
  const panStandard = text.match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/);
  if (panStandard) {
    idNumber = panStandard[1].toUpperCase();
  } else if (panLabeled) {
    idNumber = panLabeled[1].toUpperCase();
  }

  if (!dob) {
    const dobMatch = text.match(/\b(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})\b/);
    if (dobMatch) dob = dobMatch[1];
  }

  return {
    name: buildFieldResult(name, words),
    dob: buildFieldResult(dob, words),
    idNumber: buildFieldResult(idNumber, words),
    gender: buildFieldResult('', words),
    fatherName: buildFieldResult(fatherName, words),
  };
}

function parseDocument(docType, ocrResult) {
  const text = ocrResult?.text || '';
  const words = ocrResult?.words || [];
  if (docType === 'aadhaar') {
    return parseAadhaar(text, words);
  }
  if (docType === 'pan') {
    return parsePan(text, words);
  }
  throw new Error(`Unsupported document type: ${docType}`);
}

module.exports = { parseDocument, parseAadhaar, parsePan };
