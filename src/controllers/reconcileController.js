const reconciliationService = require('../services/reconciliationService');

// POST /reconcile — optional tolerance overrides body se aa sakte hain
async function reconcile(req, res, next) {
  try {
    const {
      timestampToleranceSeconds,
      quantityTolerancePct,
      userCsvPath,
      exchangeCsvPath,
    } = req.body || {};

    const result = await reconciliationService.runReconciliation({
      tolerances: {
        timestampToleranceSeconds,
        quantityTolerancePct,
      },
      userCsvPath,
      exchangeCsvPath,
    });

    res.status(201).json({
      message: 'Reconciliation completed',
      runId: result.runId,
      status: result.status,
      tolerances: result.tolerances,
      summary: result.summary,
      ingest: result.ingest,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { reconcile };
