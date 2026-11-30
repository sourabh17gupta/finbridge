const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const AADHAAR_REGEX = /^\d{12}$/;
const DOB_REGEX = /^(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})$/;

function normalizeSpaces(str = '') {
  return String(str).trim().replace(/\s+/g, ' ');
}

function normalizeDob(dob = '') {
  const s = normalizeSpaces(dob);
  if (!s) return '';
  const dmy = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) return s;
  return s;
}

function compareNames(a = '', b = '') {
  const na = normalizeSpaces(a).toLowerCase().replace(/\./g, '');
  const nb = normalizeSpaces(b).toLowerCase().replace(/\./g, '');
  if (!na || !nb) return 'NOT_EXTRACTED';
  if (na === nb) return 'MATCH';

  const tokensA = na.split(' ').filter(Boolean);
  const tokensB = nb.split(' ').filter(Boolean);

  // Check if one has initials or subset of tokens (e.g. "R K Sharma" vs "Rajesh Kumar Sharma", or "Aarav Sharma" vs "Aarav K Sharma")
  const [shorter, longer] = tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA];
  const lastMatch = shorter[shorter.length - 1] === longer[longer.length - 1];
  const firstInitialOrMatch =
    shorter[0] === longer[0] ||
    (shorter[0].length === 1 && longer[0].startsWith(shorter[0])) ||
    (longer[0].length === 1 && shorter[0].startsWith(longer[0]));

  if (lastMatch && firstInitialOrMatch) {
    return 'POSSIBLE_VARIATION';
  }

  // Token overlap check
  const setA = new Set(tokensA);
  const overlap = tokensB.filter((t) => setA.has(t)).length;
  if (overlap > 0) {
    return 'POSSIBLE_VARIATION';
  }

  return 'MISMATCH';
}

function validateFieldFormat(docType, fieldName, value) {
  const val = normalizeSpaces(value);
  if (!val) {
    return { formatValid: null, formatMessage: 'Field not extracted' };
  }

  if (fieldName === 'idNumber') {
    if (docType === 'pan') {
      const ok = PAN_REGEX.test(val.toUpperCase());
      return {
        formatValid: ok,
        formatMessage: ok ? 'Valid PAN format' : 'Invalid PAN format (expected AAAAA9999A)',
      };
    }
    if (docType === 'aadhaar') {
      const digits = val.replace(/\s+/g, '');
      const ok = AADHAAR_REGEX.test(digits);
      return {
        formatValid: ok,
        formatMessage: ok ? 'Valid 12-digit Aadhaar format' : 'Invalid Aadhaar format (expected 12 digits)',
      };
    }
  }

  if (fieldName === 'dob') {
    const ok = DOB_REGEX.test(val);
    return {
      formatValid: ok,
      formatMessage: ok ? 'Valid date format' : 'Invalid date format (expected DD/MM/YYYY or YYYY-MM-DD)',
    };
  }

  if (fieldName === 'name' || fieldName === 'fatherName') {
    const ok = /^[A-Za-z.\s]{2,80}$/.test(val);
    return {
      formatValid: ok,
      formatMessage: ok ? 'Valid name format' : 'Unexpected characters in name',
    };
  }

  if (fieldName === 'gender') {
    const ok = /^(MALE|FEMALE|TRANSGENDER)$/i.test(val);
    return {
      formatValid: ok,
      formatMessage: ok ? 'Valid gender value' : 'Unexpected gender value',
    };
  }

  return { formatValid: true, formatMessage: 'OK' };
}

/**
 * Run deterministic format, required-field, and cross-document/application consistency checks.
 * Mutates and returns updated validationSummary.
 */
function validateApplication(application) {
  const flags = [];
  const details = application.applicantDetails || {};
  const docs = application.documents || {};

  const requiredFields = ['name', 'dob', 'idNumber'];

  for (const docType of ['aadhaar', 'pan']) {
    const doc = docs[docType];
    if (!doc) {
      flags.push(`${docType.toUpperCase()}_MISSING`);
      continue;
    }

    const fields = doc.fields || {};
    for (const [fieldName, fieldObj] of Object.entries(fields)) {
      if (!fieldObj || typeof fieldObj !== 'object') continue;
      const val = fieldObj.currentValue || '';

      if (!val) {
        if (requiredFields.includes(fieldName)) {
          fieldObj.confidence = { level: 'NOT_EXTRACTED', avgScore: 0, minWordScore: 0 };
          fieldObj.formatValid = null;
          fieldObj.formatMessage = 'Required field not extracted';
          fieldObj.matchStatus = 'NOT_EXTRACTED';
          flags.push(`${docType.toUpperCase()}_${fieldName.toUpperCase()}_NOT_EXTRACTED`);
        } else {
          fieldObj.matchStatus = 'NOT_APPLICABLE';
        }
        continue;
      }

      const { formatValid, formatMessage } = validateFieldFormat(docType, fieldName, val);
      fieldObj.formatValid = formatValid;
      fieldObj.formatMessage = formatMessage;
      if (formatValid === false) {
        flags.push(`${docType.toUpperCase()}_${fieldName.toUpperCase()}_INVALID_FORMAT`);
      }

      if (fieldObj.confidence?.level === 'LOW') {
        flags.push(`${docType.toUpperCase()}_${fieldName.toUpperCase()}_LOW_CONFIDENCE`);
      }

      // Match against applicantDetails
      if (fieldName === 'name') {
        fieldObj.matchStatus = compareNames(val, details.fullName);
      } else if (fieldName === 'dob') {
        const d1 = normalizeDob(val);
        const d2 = normalizeDob(details.dob);
        fieldObj.matchStatus = !d1 || !d2 ? 'NOT_EXTRACTED' : d1 === d2 ? 'MATCH' : 'MISMATCH';
      } else if (fieldName === 'idNumber') {
        const expected = docType === 'aadhaar' ? details.aadhaarNumber : details.panNumber;
        const v1 = normalizeSpaces(val).replace(/\s+/g, '').toUpperCase();
        const v2 = normalizeSpaces(expected).replace(/\s+/g, '').toUpperCase();
        fieldObj.matchStatus = !v1 || !v2 ? 'NOT_EXTRACTED' : v1 === v2 ? 'MATCH' : 'MISMATCH';
      } else {
        fieldObj.matchStatus = 'NOT_APPLICABLE';
      }

      if (fieldObj.matchStatus === 'POSSIBLE_VARIATION') {
        flags.push(`${docType.toUpperCase()}_${fieldName.toUpperCase()}_POSSIBLE_VARIATION`);
      } else if (fieldObj.matchStatus === 'MISMATCH') {
        flags.push(`${docType.toUpperCase()}_${fieldName.toUpperCase()}_MISMATCH`);
      }
    }
  }

  // Cross-document name & dob checks (Aadhaar vs PAN)
  let nameMatch = 'NOT_EXTRACTED';
  let dobMatch = 'NOT_EXTRACTED';
  if (docs.aadhaar && docs.pan) {
    const aName = docs.aadhaar.fields?.name?.currentValue || '';
    const pName = docs.pan.fields?.name?.currentValue || '';
    nameMatch = compareNames(aName, pName);
    if (nameMatch === 'POSSIBLE_VARIATION') {
      flags.push('CROSS_DOC_NAME_POSSIBLE_VARIATION');
    } else if (nameMatch === 'MISMATCH') {
      flags.push('CROSS_DOC_NAME_MISMATCH');
    }

    const aDob = normalizeDob(docs.aadhaar.fields?.dob?.currentValue || '');
    const pDob = normalizeDob(docs.pan.fields?.dob?.currentValue || '');
    dobMatch = !aDob || !pDob ? 'NOT_EXTRACTED' : aDob === pDob ? 'MATCH' : 'MISMATCH';
    if (dobMatch === 'MISMATCH') {
      flags.push('CROSS_DOC_DOB_MISMATCH');
    }
  }

  const uniqueFlags = [...new Set(flags)];
  application.validationSummary = {
    overallValid: uniqueFlags.length === 0,
    flags: uniqueFlags,
    crossDocumentChecks: { nameMatch, dobMatch },
  };

  return application.validationSummary;
}

module.exports = {
  validateApplication,
  validateFieldFormat,
  compareNames,
  normalizeDob,
};
