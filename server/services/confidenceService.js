function getThresholds() {
  return {
    highAvg: Number(process.env.OCR_HIGH_AVG || 80),
    highMinWord: Number(process.env.OCR_HIGH_MIN_WORD || 60),
    mediumAvg: Number(process.env.OCR_MEDIUM_AVG || 60),
  };
}

/**
 * Score OCR confidence for a single extracted field value using matched word confidences.
 */
function scoreFieldConfidence(value, matchedWords = []) {
  if (!value || !String(value).trim()) {
    return {
      level: 'NOT_EXTRACTED',
      avgScore: 0,
      minWordScore: 0,
    };
  }

  if (!matchedWords.length) {
    return {
      level: 'LOW',
      avgScore: 0,
      minWordScore: 0,
    };
  }

  const scores = matchedWords.map((w) => Number(w.confidence || 0));
  const avgScore = Math.round((scores.reduce((sum, s) => sum + s, 0) / scores.length) * 10) / 10;
  const minWordScore = Math.round(Math.min(...scores) * 10) / 10;

  const { highAvg, highMinWord, mediumAvg } = getThresholds();

  let level = 'LOW';
  if (avgScore >= highAvg && minWordScore >= highMinWord) {
    level = 'HIGH';
  } else if (avgScore >= mediumAvg) {
    level = 'MEDIUM';
  }

  return { level, avgScore, minWordScore };
}

module.exports = { scoreFieldConfidence, getThresholds };
