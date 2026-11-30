const express = require('express');
const {
  listApplications,
  getApplicationReview,
  correctField,
  decideApplication,
} = require('../controllers/employeeController');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('employee'));

router.get('/applications', listApplications);
router.get('/applications/:id', getApplicationReview);
router.patch('/applications/:id/correct', correctField);
router.patch('/applications/:id/decision', decideApplication);

module.exports = router;
