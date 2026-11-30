# Architecture

## Overview
- **Frontend:** React (Vite) + Tailwind CSS + React Router + Axios (`client/`)
- **Backend:** Node.js + Express + Mongoose (`server/`)
- **Media Storage:** Cloudinary (`type: 'authenticated'`, short-lived signed URLs for employee review)
- **OCR & Parsing:** Tesseract.js + `pdf-parse` -> layout-specific parsers (`documentParser.js`) -> per-field confidence (`confidenceService.js`)
- **Validation:** Deterministic format & cross-document consistency (`validationService.js`)
- **AI Layer:** Allowlist-only privacy filter (`privacyService.js`) -> Anthropic Claude API (`claudeService.js`) with rule-based fallback -> strict JSON schema validation (`aiResponseValidator.js`)
