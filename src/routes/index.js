const express = require('express');
const { reconcile } = require('../controllers/reconcileController');
const {
  getReport,
  getReportSummary,
  getUnmatchedReport,
} = require('../controllers/reportController');

const router = express.Router();

// reconciliation + report APIs — sab yahi se expose
router.post('/reconcile', reconcile);
router.get('/report/:runId', getReport);
router.get('/report/:runId/summary', getReportSummary);
router.get('/report/:runId/unmatched', getUnmatchedReport);

module.exports = router;
