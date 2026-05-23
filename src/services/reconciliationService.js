const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const UserTransaction = require('../models/UserTransaction');
const ExchangeTransaction = require('../models/ExchangeTransaction');
const ReconciliationRun = require('../models/ReconciliationRun');
const { ReconciliationReport } = require('../models/ReconciliationReport');
const { ingestAllCsvFiles } = require('./csvIngestionService');
const { reconcileTransactions, buildSummary } = require('./matchingEngine');

function formatReportEntry(result) {
  return {
    category: result.category,
    reason: result.reason,
    userRow: result.userTxn
      ? {
          id: result.userTxn._id,
          sourceRowNumber: result.userTxn.sourceRowNumber,
          isValid: result.userTxn.isValid,
          validationErrors: result.userTxn.validationErrors,
          raw: result.userTxn.rawRow,
          parsed: {
            externalId: result.userTxn.externalId,
            timestamp: result.userTxn.timestamp,
            asset: result.userTxn.asset,
            quantity: result.userTxn.quantity,
            type: result.userTxn.type,
          },
        }
      : null,
    exchangeRow: result.exchangeTxn
      ? {
          id: result.exchangeTxn._id,
          sourceRowNumber: result.exchangeTxn.sourceRowNumber,
          isValid: result.exchangeTxn.isValid,
          validationErrors: result.exchangeTxn.validationErrors,
          raw: result.exchangeTxn.rawRow,
          parsed: {
            externalId: result.exchangeTxn.externalId,
            timestamp: result.exchangeTxn.timestamp,
            asset: result.exchangeTxn.asset,
            quantity: result.exchangeTxn.quantity,
            type: result.exchangeTxn.type,
          },
        }
      : null,
    matchDetails: result.matchDetails,
  };
}

// poora flow: CSV ingest → match → report save — har run ka alag runId
async function runReconciliation(options = {}) {
  const runId = uuidv4();
  const tolerances = config.mergeTolerances(options.tolerances || options);
  const ingestBatchId = uuidv4();

  const run = await ReconciliationRun.create({
    runId,
    status: 'running',
    ingestBatchId,
    tolerances,
  });

  try {
    const ingestStats = await ingestAllCsvFiles({
      userCsvPath: options.userCsvPath || config.userTransactionsCsv,
      exchangeCsvPath:
        options.exchangeCsvPath || config.exchangeTransactionsCsv,
      ingestBatchId,
      clearPrevious: options.clearPrevious !== false,
    });

    const [userTxns, exchangeTxns] = await Promise.all([
      UserTransaction.find({ ingestBatchId }).lean(),
      ExchangeTransaction.find({ ingestBatchId }).lean(),
    ]);

    const results = reconcileTransactions(userTxns, exchangeTxns, tolerances);
    const summary = buildSummary(results);

    // original CSV rows report me rakhte hain — debugging easy rehti hai
    const reportDocs = results.map((result) => ({
      runId,
      category: result.category,
      reason: result.reason,
      userTransactionId: result.userTxn?._id,
      exchangeTransactionId: result.exchangeTxn?._id,
      userRow: result.userTxn?.rawRow ?? null,
      exchangeRow: result.exchangeTxn?.rawRow ?? null,
      matchDetails: result.matchDetails,
    }));

    if (reportDocs.length > 0) {
      await ReconciliationReport.insertMany(reportDocs);
    }

    const fullSummary = {
      ...summary,
      invalidUserRows: ingestStats.user.invalidRows,
      invalidExchangeRows: ingestStats.exchange.invalidRows,
    };

    await ReconciliationRun.updateOne(
      { runId },
      {
        status: 'completed',
        summary: fullSummary,
        completedAt: new Date(),
      }
    );

    return {
      runId,
      status: 'completed',
      tolerances,
      ingest: ingestStats,
      summary: fullSummary,
      results: results.map(formatReportEntry),
    };
  } catch (error) {
    await ReconciliationRun.updateOne(
      { runId },
      {
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date(),
      }
    );
    throw error;
  }
}

async function getRun(runId) {
  return ReconciliationRun.findOne({ runId }).lean();
}

async function getFullReport(runId) {
  const run = await getRun(runId);
  if (!run) return null;

  const entries = await ReconciliationReport.find({ runId })
    .sort({ createdAt: 1 })
    .lean();

  return {
    runId: run.runId,
    status: run.status,
    tolerances: run.tolerances,
    summary: run.summary,
    completedAt: run.completedAt,
    createdAt: run.createdAt,
    entries: entries.map((entry) => ({
      category: entry.category,
      reason: entry.reason,
      userRow: entry.userRow,
      exchangeRow: entry.exchangeRow,
      matchDetails: entry.matchDetails,
      userTransactionId: entry.userTransactionId,
      exchangeTransactionId: entry.exchangeTransactionId,
    })),
  };
}

async function getReportSummary(runId) {
  const run = await getRun(runId);
  if (!run) return null;

  return {
    runId: run.runId,
    status: run.status,
    summary: {
      matched: run.summary?.matched ?? 0,
      conflicting: run.summary?.conflicting ?? 0,
      unmatched:
        (run.summary?.unmatchedUser ?? 0) +
        (run.summary?.unmatchedExchange ?? 0),
      unmatchedUser: run.summary?.unmatchedUser ?? 0,
      unmatchedExchange: run.summary?.unmatchedExchange ?? 0,
    },
  };
}

async function getUnmatchedReport(runId) {
  const run = await getRun(runId);
  if (!run) return null;

  const entries = await ReconciliationReport.find({
    runId,
    category: { $in: ['UNMATCHED_USER', 'UNMATCHED_EXCHANGE'] },
  })
    .sort({ createdAt: 1 })
    .lean();

  return {
    runId: run.runId,
    status: run.status,
    entries: entries.map((entry) => ({
      category: entry.category,
      reason: entry.reason,
      userRow: entry.userRow,
      exchangeRow: entry.exchangeRow,
    })),
  };
}

module.exports = {
  runReconciliation,
  getRun,
  getFullReport,
  getReportSummary,
  getUnmatchedReport,
};
