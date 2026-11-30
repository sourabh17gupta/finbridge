const mongoose = require('mongoose');

const aiReviewSchema = new mongoose.Schema(
  {
    summary: { type: String, default: '' },
    reviewPriority: {
      type: String,
      enum: ['ROUTINE', 'ELEVATED', 'HIGH'],
      default: 'ROUTINE',
    },
    recommendedAction: {
      type: String,
      enum: ['APPROVE_CANDIDATE', 'MANUAL_INSPECTION', 'REQUEST_REUPLOAD'],
      default: 'MANUAL_INSPECTION',
    },
    uncertainFields: [{ type: String }],
    nextSteps: [{ type: String }],
    isFallback: { type: Boolean, default: false },
    generatedAt: { type: Date, default: null },
  },
  { _id: false }
);

module.exports = aiReviewSchema;
