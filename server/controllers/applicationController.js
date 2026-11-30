const Application = require('../models/Application');
const ApplicationDocument = require('../models/ApplicationDocument');
const AuditEntry = require('../models/AuditEntry');
const { uploadDocumentToCloudinary } = require('../services/storageService');
const { extractOcrFromBuffer } = require('../services/ocrService');
const { parseDocument } = require('../services/documentParser');
const { validateApplication } = require('../services/validationService');
const { buildAllowlistedAiPayload } = require('../services/privacyService');
const { generateAiReview } = require('../services/claudeService');

async function createApplication(req, res) {
  try {
    const { fullName, dob, email, phone, aadhaarNumber, panNumber, address } = req.body || {};
    if (!fullName || !dob || !email || !phone || !aadhaarNumber || !panNumber) {
      return res.status(400).json({
        error: 'fullName, dob, email, phone, aadhaarNumber, and panNumber are required',
      });
    }

    const app = new Application({
      customer: req.user._id,
      applicantDetails: {
        fullName,
        dob,
        email,
        phone,
        aadhaarNumber: String(aadhaarNumber).replace(/\s+/g, ''),
        panNumber: String(panNumber).trim().toUpperCase(),
        address: address || '',
      },
      status: 'DRAFT',
    });

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'APPLICATION_CREATED',
      actor: req.user._id,
      actorRole: req.user.role,
      reason: 'Customer created onboarding application',
    });

    app.auditTrail.push(auditEntry._id);
    await app.save();
    await app.populate(Application.POPULATE_PATHS);

    return res.status(201).json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create application' });
  }
}

async function getMyApplications(req, res) {
  try {
    const apps = await Application.find({ customer: req.user._id })
      .populate(Application.POPULATE_PATHS)
      .sort({ createdAt: -1 });
    return res.json({ applications: apps });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch applications' });
  }
}

async function getApplicationById(req, res) {
  try {
    const app = await Application.findById(req.params.id).populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    if (req.user.role === 'customer' && app.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden: cannot access another customer application' });
    }
    return res.json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch application' });
  }
}

async function uploadDocument(req, res) {
  try {
    const { id, docType } = req.params;
    if (!['aadhaar', 'pan'].includes(docType)) {
      return res.status(400).json({ error: 'Invalid document type. Must be aadhaar or pan.' });
    }

    const app = await Application.findById(id).populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    if (app.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden: cannot upload to another customer application' });
    }
    if (['APPROVED', 'REJECTED'].includes(app.status)) {
      return res.status(400).json({ error: `Cannot upload documents when application is ${app.status}` });
    }

    // Allow injecting test hooks via req.app.locals.testHooks
    const hooks = req.app.locals.testHooks || {};

    const uploaded = await uploadDocumentToCloudinary(
      req.file.buffer,
      {
        docType,
        applicationId: app._id.toString(),
        mimeType: req.file.mimetype,
        originalFilename: req.file.originalname,
      },
      hooks.uploadFn || null
    );

    const ocrResult = await extractOcrFromBuffer(
      req.file.buffer,
      req.file.mimetype,
      hooks.ocrFn || null
    );

    const parsedFields = parseDocument(docType, ocrResult);

    const docPayload = {
      application: app._id,
      docType,
      cloudinaryPublicId: uploaded.publicId,
      cloudinaryUrl: uploaded.url,
      resourceType: uploaded.resourceType,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      uploadedAt: new Date(),
      rawOcrText: ocrResult.text || '',
      fields: parsedFields,
    };

    let doc;
    if (app.documents?.[docType]?._id) {
      doc = await ApplicationDocument.findByIdAndUpdate(app.documents[docType]._id, docPayload, {
        new: true,
        runValidators: true,
      });
    } else {
      doc = await ApplicationDocument.create(docPayload);
    }

    app.documents[docType] = doc._id;
    await app.populate(['documents.aadhaar', 'documents.pan']);

    validateApplication(app);

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'DOCUMENT_UPLOADED',
      actor: req.user._id,
      actorRole: req.user.role,
      docType,
      reason: `Uploaded ${docType} document (${req.file.originalname})`,
    });

    app.auditTrail.push(auditEntry._id);

    await app.save();
    await app.populate(Application.POPULATE_PATHS);
    return res.json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Document upload failed' });
  }
}

async function submitApplication(req, res) {
  try {
    const app = await Application.findById(req.params.id).populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    if (app.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden: cannot submit another customer application' });
    }

    if (!Application.isValidTransition(app.status, 'SUBMITTED')) {
      return res.status(400).json({ error: `Invalid status transition from ${app.status} to SUBMITTED` });
    }

    if (!app.documents?.aadhaar || !app.documents?.pan) {
      return res.status(400).json({ error: 'Both Aadhaar and PAN documents must be uploaded before submitting' });
    }

    app.status = 'SUBMITTED';
    validateApplication(app);

    const hooks = req.app.locals.testHooks || {};
    const allowlistedPayload = buildAllowlistedAiPayload(app);
    app.aiReview = await generateAiReview(allowlistedPayload, hooks.claudeClient || null);

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'APPLICATION_SUBMITTED',
      actor: req.user._id,
      actorRole: req.user.role,
      reason: 'Customer submitted application for review',
    });

    app.auditTrail.push(auditEntry._id);

    await app.save();
    await app.populate(Application.POPULATE_PATHS);
    return res.json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to submit application' });
  }
}

module.exports = {
  createApplication,
  getMyApplications,
  getApplicationById,
  uploadDocument,
  submitApplication,
};
