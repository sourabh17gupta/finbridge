# Problem Framing

## Evidence vs Assumptions
- **Evidence:** Manual KYC review requires employees to inspect Aadhaar and PAN scans by eye, compare fields across documents, and handle repetitive routine applications.
- **Assumption:** Field-level OCR confidence (`HIGH` / `MEDIUM` / `LOW` / `NOT_EXTRACTED`) combined with deterministic format and cross-document checks reduces review effort while keeping humans in control of final decisions.
- **Privacy Requirement:** Identity documents and PII (names, Aadhaar/PAN numbers, DOBs, raw OCR text) must never be sent to external LLM APIs.
