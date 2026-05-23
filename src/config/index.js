require('dotenv').config();

const DEFAULT_TIMESTAMP_TOLERANCE_SECONDS = 300;
const DEFAULT_QUANTITY_TOLERANCE_PCT = 0.01;

function parseNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getDefaultTolerances() {
  return {
    timestampToleranceSeconds: parseNumber(
      process.env.TIMESTAMP_TOLERANCE_SECONDS,
      DEFAULT_TIMESTAMP_TOLERANCE_SECONDS
    ),
    quantityTolerancePct: parseNumber(
      process.env.QUANTITY_TOLERANCE_PCT,
      DEFAULT_QUANTITY_TOLERANCE_PCT
    ),
  };
}

// .env defaults + POST /reconcile body — request wala priority lega
function mergeTolerances(overrides = {}) {
  const defaults = getDefaultTolerances();
  return {
    timestampToleranceSeconds:
      overrides.timestampToleranceSeconds ??
      overrides.timestamp_tolerance_seconds ??
      defaults.timestampToleranceSeconds,
    quantityTolerancePct:
      overrides.quantityTolerancePct ??
      overrides.quantity_tolerance_pct ??
      defaults.quantityTolerancePct,
  };
}

module.exports = {
  port: parseNumber(process.env.PORT, 3001),
  mongoUri:
    process.env.MONGODB_URI ||
    'mongodb://localhost:27017/transaction_reconciliation',
  userTransactionsCsv:
    process.env.USER_TRANSACTIONS_CSV || './data/user_transactions.csv',
  exchangeTransactionsCsv:
    process.env.EXCHANGE_TRANSACTIONS_CSV || './data/exchange_transactions.csv',
  getDefaultTolerances,
  mergeTolerances,
};
