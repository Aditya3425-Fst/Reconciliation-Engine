const mongoose = require('mongoose');

// user CSV alag collection — exchange se mix nahi karte
const userTransactionSchema = new mongoose.Schema(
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

userTransactionSchema.index({ ingestBatchId: 1 });
userTransactionSchema.index({ externalId: 1 });

module.exports = mongoose.model('UserTransaction', userTransactionSchema);
