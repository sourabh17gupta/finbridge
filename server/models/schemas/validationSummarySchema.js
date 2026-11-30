const mongoose = require('mongoose');

const validationSummarySchema = new mongoose.Schema(
  {
    overallValid: { type: Boolean, default: false },
    flags: [{ type: String }],
    crossDocumentChecks: {
      nameMatch: { type: String, default: 'NOT_EXTRACTED' },
      dobMatch: { type: String, default: 'NOT_EXTRACTED' },
    },
  },
  { _id: false }
);

module.exports = validationSummarySchema;
