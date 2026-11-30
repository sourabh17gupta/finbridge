/**
 * Privacy filter: builds a strict allowlist-only payload of non-identifying findings.
 * Never includes names, ID numbers, DOBs, emails, phone numbers, URLs, or raw OCR text.
 */
function buildAllowlistedAiPayload(application) {
  const docs = application.documents || {};
  const documentFindings = {};

  for (const docType of ['aadhaar', 'pan']) {
    const doc = docs[docType];
    if (!doc) {
      documentFindings[docType] = { uploaded: false, fields: {} };
      continue;
    }

    const allowedFields = {};
    for (const fieldName of ['name', 'dob', 'idNumber', 'gender', 'fatherName']) {
      const f = doc.fields?.[fieldName];
      if (!f) continue;
      allowedFields[fieldName] = {
        present: Boolean(f.currentValue),
        confidenceLevel: f.confidence?.level || 'NOT_EXTRACTED',
        formatValid: f.formatValid ?? null,
        matchStatus: f.matchStatus || 'NOT_EXTRACTED',
        manuallyCorrected: Boolean(f.corrected),
      };
    }

    documentFindings[docType] = {
      uploaded: true,
      fields: allowedFields,
    };
  }

  return {
    applicationStatus: application.status,
    documents: documentFindings,
    crossDocumentChecks: {
      nameMatch: application.validationSummary?.crossDocumentChecks?.nameMatch || 'NOT_EXTRACTED',
      dobMatch: application.validationSummary?.crossDocumentChecks?.dobMatch || 'NOT_EXTRACTED',
    },
    validationFlags: [...(application.validationSummary?.flags || [])],
    overallValid: Boolean(application.validationSummary?.overallValid),
  };
}

module.exports = { buildAllowlistedAiPayload };
