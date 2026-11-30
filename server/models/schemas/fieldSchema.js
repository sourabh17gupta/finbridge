const mongoose = require('mongoose');

const fieldSchema = new mongoose.Schema(
  {
    ocrValue: { type: String, default: '' },
    currentValue: { type: String, default: '' },
    confidence: {
      level: {
        type: String,
        enum: ['HIGH', 'MEDIUM', 'LOW', 'NOT_EXTRACTED'],
        default: 'NOT_EXTRACTED',
      },
      avgScore: { type: Number, default: 0 },
      minWordScore: { type: Number, default: 0 },
    },
    formatValid: { type: Boolean, default: null },
    formatMessage: { type: String, default: '' },
    matchStatus: {
      type: String,
      enum: ['MATCH', 'POSSIBLE_VARIATION', 'MISMATCH', 'NOT_EXTRACTED', 'NOT_APPLICABLE'],
      default: 'NOT_EXTRACTED',
    },
    corrected: { type: Boolean, default: false },
    correctionReason: { type: String, default: '' },
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    correctedAt: { type: Date, default: null },
  },
  { _id: false }
);

module.exports = fieldSchema;
