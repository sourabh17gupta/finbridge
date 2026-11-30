const Anthropic = require('@anthropic-ai/sdk');
const { validateAiResponse } = require('./aiResponseValidator');

/**
 * Deterministic rule-based fallback summary when Claude API is unavailable,
 * unconfigured, times out, or returns invalid output.
 */
function buildFallbackSummary(payload) {
  const flags = payload.validationFlags || [];
  const uncertainFields = [];
  const nextSteps = [];

  const hasMissingDoc = !payload.documents?.aadhaar?.uploaded || !payload.documents?.pan?.uploaded;
  const hasLowConf = flags.some((f) => f.includes('LOW_CONFIDENCE'));
  const hasNotExtracted = flags.some((f) => f.includes('NOT_EXTRACTED'));
  const hasInvalidFormat = flags.some((f) => f.includes('INVALID_FORMAT'));
  const hasMismatch = flags.some((f) => f.includes('MISMATCH'));
  const hasVariation = flags.some((f) => f.includes('POSSIBLE_VARIATION'));

  for (const flag of flags) {
    uncertainFields.push(flag.toLowerCase().replace(/_/g, ' '));
  }

  let reviewPriority = 'ROUTINE';
  let recommendedAction = 'APPROVE_CANDIDATE';
  let summary = 'All uploaded documents passed deterministic format, confidence, and consistency checks. Ready for routine employee approval.';

  if (hasMissingDoc) {
    reviewPriority = 'HIGH';
    recommendedAction = 'REQUEST_REUPLOAD';
    summary = 'One or more required identity documents have not been uploaded yet.';
    nextSteps.push('Wait for or request the customer to upload both Aadhaar and PAN documents.');
  } else if (hasMismatch || hasInvalidFormat) {
    reviewPriority = 'HIGH';
    recommendedAction = 'MANUAL_INSPECTION';
    summary = 'Deterministic validation detected format errors or field mismatches across documents. Manual employee inspection is required.';
    nextSteps.push('Inspect the flagged fields side-by-side with the original document images.');
    nextSteps.push('Correct any OCR misreads with an audit reason, or reject/request re-upload if details do not match.');
  } else if (hasLowConf || hasNotExtracted || hasVariation) {
    reviewPriority = 'ELEVATED';
    recommendedAction = hasLowConf ? 'REQUEST_REUPLOAD' : 'MANUAL_INSPECTION';
    summary = 'Some fields have low OCR confidence, were not extracted, or show possible name variations. Employee inspection is recommended before deciding.';
    if (hasLowConf) nextSteps.push('Verify low-confidence fields against the original image or request a clearer re-upload.');
    if (hasNotExtracted) nextSteps.push('Manually verify and enter any unextracted required fields.');
    if (hasVariation) nextSteps.push('Confirm whether the name variation is an acceptable abbreviation or initial.');
  } else {
    nextSteps.push('Perform a quick final visual check and approve the application.');
  }

  return {
    summary,
    reviewPriority,
    recommendedAction,
    uncertainFields,
    nextSteps,
    isFallback: true,
    generatedAt: new Date(),
  };
}

/**
 * Generate an employee-facing review summary from an allowlisted, non-identifying payload.
 * Accepts an optional customClient for testing timeouts, invalid JSON, or mocked responses.
 */
async function generateAiReview(allowlistedPayload, customClient = null) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!customClient && !apiKey) {
    return buildFallbackSummary(allowlistedPayload);
  }

  try {
    const client = customClient || new Anthropic({ apiKey, timeout: 10000 });
    const model = process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514';

    const systemPrompt = [
      'You are an assistant helping an Indian fintech onboarding employee review KYC findings.',
      'You ONLY receive non-identifying metadata (confidence levels, format validity, match statuses, and flags).',
      'Respond with strict JSON only (no markdown fences) matching this schema:',
      '{',
      '  "summary": "concise 1-3 sentence employee summary",',
      '  "reviewPriority": "ROUTINE" | "ELEVATED" | "HIGH",',
      '  "recommendedAction": "APPROVE_CANDIDATE" | "MANUAL_INSPECTION" | "REQUEST_REUPLOAD",',
      '  "uncertainFields": ["string"],',
      '  "nextSteps": ["string"]',
      '}',
    ].join('\n');

    const response = await client.messages.create({
      model,
      max_tokens: 400,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Evaluate these non-identifying onboarding findings:\n${JSON.stringify(allowlistedPayload)}`,
        },
      ],
    });

    const textBlock = response?.content?.find((b) => b.type === 'text')?.text || '';
    const validated = validateAiResponse(textBlock);
    return {
      ...validated,
      isFallback: false,
      generatedAt: new Date(),
    };
  } catch (err) {
    return buildFallbackSummary(allowlistedPayload);
  }
}

module.exports = { generateAiReview, buildFallbackSummary };
