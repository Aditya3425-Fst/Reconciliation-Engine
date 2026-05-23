const {
  parseTimestamp,
  parseQuantity,
  normalizeType,
} = require('../utils/normalization');

// messy CSV headers handle — alag column names ko ek schema pe map karte hain
const USER_FIELD_MAP = {
  transaction_id: 'externalId',
  id: 'externalId',
  timestamp: 'timestamp',
  date: 'timestamp',
  asset: 'asset',
  symbol: 'asset',
  quantity: 'quantity',
  amount: 'quantity',
  type: 'type',
  transaction_type: 'type',
};

const EXCHANGE_FIELD_MAP = {
  exchange_txn_id: 'externalId',
  transaction_id: 'externalId',
  id: 'externalId',
  timestamp: 'timestamp',
  date: 'timestamp',
  asset: 'asset',
  symbol: 'asset',
  quantity: 'quantity',
  amount: 'quantity',
  type: 'type',
  transaction_type: 'type',
};

function normalizeHeader(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function mapRow(rawRow, fieldMap) {
  const mapped = {};
  for (const [key, value] of Object.entries(rawRow)) {
    const normalizedKey = normalizeHeader(key);
    const target = fieldMap[normalizedKey];
    if (target) {
      mapped[target] = value;
    }
  }
  return mapped;
}

function validateAndParseRow(rawRow, fieldMap, sourceLabel) {
  const errors = [];
  const mapped = mapRow(rawRow, fieldMap);

  const externalId = mapped.externalId
    ? String(mapped.externalId).trim()
    : '';
  const timestamp = parseTimestamp(mapped.timestamp);
  const quantity = parseQuantity(mapped.quantity);
  const asset = mapped.asset ? String(mapped.asset).trim() : '';
  const type = normalizeType(mapped.type);

  if (!externalId) {
    errors.push(`${sourceLabel}: missing or empty transaction id`);
  }
  if (!mapped.timestamp) {
    errors.push(`${sourceLabel}: missing timestamp`);
  } else if (!timestamp) {
    errors.push(`${sourceLabel}: invalid timestamp "${mapped.timestamp}"`);
  }
  if (!mapped.asset) {
    errors.push(`${sourceLabel}: missing asset`);
  }
  if (mapped.quantity === undefined || mapped.quantity === '') {
    errors.push(`${sourceLabel}: missing quantity`);
  } else if (quantity == null) {
    errors.push(`${sourceLabel}: invalid quantity "${mapped.quantity}"`);
  }
  if (!mapped.type) {
    errors.push(`${sourceLabel}: missing transaction type`);
  } else if (!type) {
    errors.push(`${sourceLabel}: invalid transaction type "${mapped.type}"`);
  }

  // invalid row bhi return hoti hai — drop nahi karte, sirf flag + reason
  return {
    isValid: errors.length === 0,
    validationErrors: errors,
    parsed: {
      externalId: externalId || undefined,
      timestamp: timestamp || undefined,
      asset: asset || undefined,
      quantity: quantity ?? undefined,
      type: type || undefined,
    },
  };
}

module.exports = {
  USER_FIELD_MAP,
  EXCHANGE_FIELD_MAP,
  validateAndParseRow,
  mapRow,
};
