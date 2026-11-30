const mongoose = require('mongoose');
const fieldSchema = require('./schemas/fieldSchema');

const applicationDocumentSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
    },
    docType: { type: String, enum: ['aadhaar', 'pan'], required: true },
    cloudinaryPublicId: { type: String, required: true },
    cloudinaryUrl: { type: String, required: true },
    resourceType: { type: String, default: 'image' },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
    rawOcrText: { type: String, default: '' },
    fields: {
      name: { type: fieldSchema, default: () => ({}) },
      dob: { type: fieldSchema, default: () => ({}) },
      idNumber: { type: fieldSchema, default: () => ({}) },
      gender: { type: fieldSchema, default: () => ({}) },
      fatherName: { type: fieldSchema, default: () => ({}) },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ApplicationDocument', applicationDocumentSchema);
