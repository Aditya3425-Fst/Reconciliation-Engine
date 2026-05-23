const reconciliationService = require('../services/reconciliationService');

async function getReport(req, res, next) {
  try {
    const { runId } = req.params;
    const report = await reconciliationService.getFullReport(runId);

    if (!report) {
      return res.status(404).json({
        error: 'Reconciliation run not found',
        runId,
      });
    }

    res.json(report);
  } catch (error) {
    next(error);
  }
}

async function getReportSummary(req, res, next) {
  try {
    const { runId } = req.params;
    const summary = await reconciliationService.getReportSummary(runId);

    if (!summary) {
      return res.status(404).json({
        error: 'Reconciliation run not found',
        runId,
      });
    }

    res.json(summary);
  } catch (error) {
    next(error);
  }
}

// sirf UNMATCHED_USER + UNMATCHED_EXCHANGE — summary se alag endpoint
async function getUnmatchedReport(req, res, next) {
  try {
    const { runId } = req.params;
    const report = await reconciliationService.getUnmatchedReport(runId);

    if (!report) {
      return res.status(404).json({
        error: 'Reconciliation run not found',
        runId,
      });
    }

    res.json(report);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getReport,
  getReportSummary,
  getUnmatchedReport,
};
