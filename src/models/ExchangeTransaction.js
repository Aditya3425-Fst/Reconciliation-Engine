const mongoose = require('mongoose');

// exchange side ka data alag store — reconciliation dono ko compare karti hai
const exchangeTransactionSchema = new mongoose.Schema(
  {
    sourceRowNumber: { type: Number, required: true },
    rawRow: { type: mongoose.Schema.Types.Mixed, required: true },
    isValid: { type: Boolean, default: true },
    validationErrors: [{ type: String }],
    externalId: { type: String },
    timestamp: { type: Date },
    asset: { type: String },
    quantity: { type: Number },
    type: { type: String },
    ingestBatchId: { type: String, required: true },
  },
  { timestamps: true }
);

exchangeTransactionSchema.index({ ingestBatchId: 1 });
exchangeTransactionSchema.index({ externalId: 1 });

module.exports = mongoose.model(
  'ExchangeTransaction',
  exchangeTransactionSchema
);
