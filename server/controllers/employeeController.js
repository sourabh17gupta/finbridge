const Application = require('../models/Application');
const AuditEntry = require('../models/AuditEntry');
const { getSignedDocumentUrl } = require('../services/storageService');
const { validateApplication } = require('../services/validationService');
const { buildAllowlistedAiPayload } = require('../services/privacyService');
const { generateAiReview } = require('../services/claudeService');

async function listApplications(req, res) {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const apps = await Application.find(filter)
      .populate('customer', 'name email')
      .populate(Application.POPULATE_PATHS)
      .sort({ createdAt: -1 });

    return res.json({ applications: apps });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to list applications' });
  }
}

async function getApplicationReview(req, res) {
  try {
    const app = await Application.findById(req.params.id)
      .populate('customer', 'name email')
      .populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const signedUrls = {
      aadhaar: app.documents?.aadhaar
        ? getSignedDocumentUrl(
            app.documents.aadhaar.cloudinaryPublicId,
            app.documents.aadhaar.cloudinaryUrl,
            app.documents.aadhaar.resourceType
          )
        : null,
      pan: app.documents?.pan
        ? getSignedDocumentUrl(
            app.documents.pan.cloudinaryPublicId,
            app.documents.pan.cloudinaryUrl,
            app.documents.pan.resourceType
          )
        : null,
    };

    return res.json({ application: app, signedUrls });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch application review' });
  }
}

async function correctField(req, res) {
  try {
    const { id } = req.params;
    const { docType, fieldName, newValue, reason } = req.body || {};

    if (!['aadhaar', 'pan'].includes(docType)) {
      return res.status(400).json({ error: 'docType must be aadhaar or pan' });
    }
    if (!fieldName || newValue === undefined || !String(reason || '').trim()) {
      return res.status(400).json({ error: 'fieldName, newValue, and a non-empty reason are required' });
    }

    const app = await Application.findById(id).populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const doc = app.documents?.[docType];
    if (!doc || !doc.fields?.[fieldName]) {
      return res.status(404).json({ error: `Field ${fieldName} not found on ${docType} document` });
    }

    const field = doc.fields[fieldName];
    const previousValue = field.currentValue;
    field.currentValue = String(newValue).trim();
    field.corrected = true;
    field.correctionReason = String(reason).trim();
    field.correctedBy = req.user._id;
    field.correctedAt = new Date();

    await doc.save();

    validateApplication(app);

    const hooks = req.app.locals.testHooks || {};
    const allowlistedPayload = buildAllowlistedAiPayload(app);
    app.aiReview = await generateAiReview(allowlistedPayload, hooks.claudeClient || null);

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'OCR_FIELD_CORRECTED',
      actor: req.user._id,
      actorRole: req.user.role,
      docType,
      field: fieldName,
      previousValue,
      newValue: field.currentValue,
      reason: field.correctionReason,
    });

    app.auditTrail.push(auditEntry._id);

    await app.save();
    await app.populate(Application.POPULATE_PATHS);
    return res.json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to correct field' });
  }
}

async function decideApplication(req, res) {
  try {
    const { id } = req.params;
    const { status, reason } = req.body || {};

    if (!['UNDER_REVIEW', 'REUPLOAD_REQUIRED', 'APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid decision status' });
    }

    if ((status === 'REJECTED' || status === 'REUPLOAD_REQUIRED') && !String(reason || '').trim()) {
      return res.status(400).json({ error: `A reason is required when setting status to ${status}` });
    }

    const app = await Application.findById(id).populate(Application.POPULATE_PATHS);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }

    if (!Application.isValidTransition(app.status, status)) {
      return res.status(400).json({
        error: `Invalid status transition from ${app.status} to ${status}`,
      });
    }

    const previousStatus = app.status;
    app.status = status;

    if (['APPROVED', 'REJECTED', 'REUPLOAD_REQUIRED'].includes(status)) {
      app.decision = {
        status,
        reason: String(reason || '').trim(),
        decidedBy: req.user._id,
        decidedAt: new Date(),
      };
    }

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'STATUS_DECISION',
      actor: req.user._id,
      actorRole: req.user.role,
      previousValue: previousStatus,
      newValue: status,
      reason: String(reason || '').trim() || `Status updated to ${status}`,
    });

    app.auditTrail.push(auditEntry._id);

    await app.save();
    await app.populate(Application.POPULATE_PATHS);
    return res.json({ application: app });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update application decision' });
  }
}

module.exports = {
  listApplications,
  getApplicationReview,
  correctField,
  decideApplication,
};
