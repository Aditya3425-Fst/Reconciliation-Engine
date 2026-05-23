const mongoose = require('mongoose');

// har match ka outcome — MATCHED se UNMATCHED_EXCHANGE tak
const RECONCILIATION_CATEGORIES = [
  'MATCHED',
  'CONFLICTING',
  'UNMATCHED_USER',
  'UNMATCHED_EXCHANGE',
];

const reconciliationReportSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: RECONCILIATION_CATEGORIES,
      required: true,
    },
    reason: { type: String, required: true },
    userTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserTransaction',
    },
    exchangeTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExchangeTransaction',
    },
    userRow: { type: mongoose.Schema.Types.Mixed },
    exchangeRow: { type: mongoose.Schema.Types.Mixed },
    matchDetails: {
      timestampDiffSeconds: { type: Number },
      quantityDiffPct: { type: Number },
      typeMatch: { type: Boolean },
      assetMatch: { type: Boolean },
    },
  },
  { timestamps: true }
);

reconciliationReportSchema.index({ runId: 1, category: 1 });

module.exports = {
  ReconciliationReport: mongoose.model(
    'ReconciliationReport',
    reconciliationReportSchema
  ),
  RECONCILIATION_CATEGORIES,
};
