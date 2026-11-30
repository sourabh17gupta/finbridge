const mongoose = require('mongoose');
const applicantDetailsSchema = require('./schemas/applicantDetailsSchema');
const validationSummarySchema = require('./schemas/validationSummarySchema');
const aiReviewSchema = require('./schemas/aiReviewSchema');
const decisionSchema = require('./schemas/decisionSchema');

const applicationSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    applicantDetails: {
      type: applicantDetailsSchema,
      required: true,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REUPLOAD_REQUIRED', 'APPROVED', 'REJECTED'],
      default: 'DRAFT',
    },
    documents: {
      aadhaar: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ApplicationDocument',
        default: null,
      },
      pan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ApplicationDocument',
        default: null,
      },
    },
    validationSummary: {
      type: validationSummarySchema,
      default: () => ({}),
    },
    aiReview: {
      type: aiReviewSchema,
      default: () => ({}),
    },
    decision: {
      type: decisionSchema,
      default: () => ({}),
    },
    auditTrail: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AuditEntry',
      },
    ],
  },
  { timestamps: true }
);

const ALLOWED_TRANSITIONS = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'REUPLOAD_REQUIRED', 'APPROVED', 'REJECTED'],
  UNDER_REVIEW: ['REUPLOAD_REQUIRED', 'APPROVED', 'REJECTED'],
  REUPLOAD_REQUIRED: ['SUBMITTED', 'UNDER_REVIEW'],
  APPROVED: [],
  REJECTED: [],
};

applicationSchema.statics.POPULATE_PATHS = [
  'documents.aadhaar',
  'documents.pan',
  'auditTrail',
];

applicationSchema.statics.isValidTransition = function isValidTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
};

module.exports = mongoose.model('Application', applicationSchema);
