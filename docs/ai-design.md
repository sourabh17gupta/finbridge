# AI Design Note

- **Strict Allowlist:** `privacyService.js` builds a non-identifying JSON payload containing only document upload presence, field presence, confidence levels (`HIGH`/`MEDIUM`/`LOW`/`NOT_EXTRACTED`), format validity booleans, match statuses (`MATCH`/`POSSIBLE_VARIATION`/`MISMATCH`), and validation flags.
- **Prompt Injection Defense:** Raw OCR text never leaves the backend; prompt-injection strings inside uploaded documents cannot reach Claude.
- **Schema Validation & Fallback:** `aiResponseValidator.js` enforces allowed `reviewPriority` (`ROUTINE`, `ELEVATED`, `HIGH`) and `recommendedAction` (`APPROVE_CANDIDATE`, `MANUAL_INSPECTION`, `REQUEST_REUPLOAD`). Any timeout, API error, or invalid JSON falls back to `buildFallbackSummary`.
