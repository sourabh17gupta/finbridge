const mongoose = require('mongoose');

const decisionSchema = new mongoose.Schema(
  {
    status: { type: String, default: '' },
    reason: { type: String, default: '' },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
  },
  { _id: false }
);

module.exports = decisionSchema;
