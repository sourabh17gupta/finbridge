const ALLOWED_PRIORITIES = new Set(['ROUTINE', 'ELEVATED', 'HIGH']);
const ALLOWED_ACTIONS = new Set([
  'APPROVE_CANDIDATE',
  'MANUAL_INSPECTION',
  'REQUEST_REUPLOAD',
]);

/**
 * Validate and sanitize Claude's structured JSON response before storing it.
 * Throws an error if the response violates the expected schema or contains unsupported values.
 */
function validateAiResponse(rawResponse) {
  let parsed = rawResponse;
  if (typeof rawResponse === 'string') {
    try {
      parsed = JSON.parse(rawResponse);
    } catch {
      throw new Error('AI response is not valid JSON');
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AI response must be a JSON object');
  }

  if (typeof parsed.summary !== 'string' || !parsed.summary.trim()) {
    throw new Error('AI response missing valid summary');
  }

  if (!ALLOWED_PRIORITIES.has(parsed.reviewPriority)) {
    throw new Error(`Unsupported reviewPriority: ${parsed.reviewPriority}`);
  }

  if (!ALLOWED_ACTIONS.has(parsed.recommendedAction)) {
    throw new Error(`Unsupported recommendedAction: ${parsed.recommendedAction}`);
  }

  if (!Array.isArray(parsed.uncertainFields) || !parsed.uncertainFields.every((x) => typeof x === 'string')) {
    throw new Error('AI response uncertainFields must be an array of strings');
  }

  if (!Array.isArray(parsed.nextSteps) || !parsed.nextSteps.every((x) => typeof x === 'string')) {
    throw new Error('AI response nextSteps must be an array of strings');
  }

  return {
    summary: parsed.summary.trim(),
    reviewPriority: parsed.reviewPriority,
    recommendedAction: parsed.recommendedAction,
    uncertainFields: parsed.uncertainFields.map((s) => s.trim()).filter(Boolean),
    nextSteps: parsed.nextSteps.map((s) => s.trim()).filter(Boolean),
  };
}

module.exports = { validateAiResponse, ALLOWED_PRIORITIES, ALLOWED_ACTIONS };
