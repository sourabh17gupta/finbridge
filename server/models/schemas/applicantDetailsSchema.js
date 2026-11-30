const mongoose = require('mongoose');

const applicantDetailsSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    dob: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    aadhaarNumber: { type: String, required: true, trim: true },
    panNumber: { type: String, required: true, uppercase: true, trim: true },
    address: { type: String, default: '', trim: true },
  },
  { _id: false }
);

module.exports = applicantDetailsSchema;
