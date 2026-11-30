const express = require('express');
const {
  createApplication,
  getMyApplications,
  getApplicationById,
  uploadDocument,
  submitApplication,
} = require('../controllers/applicationController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleSingleUpload } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.post('/', requireRole('customer'), createApplication);
router.get('/mine', requireRole('customer'), getMyApplications);
router.get('/:id', getApplicationById);
router.post('/:id/documents/:docType', requireRole('customer'), handleSingleUpload('document'), uploadDocument);
router.post('/:id/submit', requireRole('customer'), submitApplication);

module.exports = router;
