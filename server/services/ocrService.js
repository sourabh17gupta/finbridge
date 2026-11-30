const Tesseract = require('tesseract.js');
const pdfParse = require('pdf-parse');

/**
 * Extract raw text and per-word confidence scores from an image or PDF buffer.
 * Accepts an optional customOcrFn for deterministic testing.
 */
async function extractOcrFromBuffer(buffer, mimeType, customOcrFn = null) {
  if (customOcrFn) {
    return customOcrFn(buffer, mimeType);
  }

  if (mimeType === 'application/pdf') {
    const parsed = await pdfParse(buffer);
    const text = (parsed.text || '').trim();
    const words = text
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => ({ text: w, confidence: 85 }));
    return { text, words };
  }

  const { data } = await Tesseract.recognize(buffer, 'eng');
  const words = (data.words || []).map((w) => ({
    text: (w.text || '').trim(),
    confidence: typeof w.confidence === 'number' ? w.confidence : 0,
  })).filter((w) => w.text.length > 0);

  return {
    text: (data.text || '').trim(),
    words,
  };
}

module.exports = { extractOcrFromBuffer };
