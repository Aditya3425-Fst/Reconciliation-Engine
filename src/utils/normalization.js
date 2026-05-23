const { assetsMatch, normalizeAssetKey } = require('./assetAliases');

const TRANSFER_IN = 'TRANSFER_IN';
const TRANSFER_OUT = 'TRANSFER_OUT';

function normalizeType(type) {
  if (type == null || type === '') return '';
  return String(type).trim().toUpperCase().replace(/\s+/g, '_');
}

// user ka TRANSFER_IN exchange ke TRANSFER_OUT se same txn ho sakta hai
function areTransferOpposites(typeA, typeB) {
  const a = normalizeType(typeA);
  const b = normalizeType(typeB);
  return (
    (a === TRANSFER_IN && b === TRANSFER_OUT) ||
    (a === TRANSFER_OUT && b === TRANSFER_IN)
  );
}

function typesMatch(userType, exchangeType) {
  const normalizedUser = normalizeType(userType);
  const normalizedExchange = normalizeType(exchangeType);

  if (!normalizedUser || !normalizedExchange) return false;
  if (normalizedUser === normalizedExchange) return true;
  return areTransferOpposites(normalizedUser, normalizedExchange);
}

function parseTimestamp(value) {
  if (value == null || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseQuantity(value) {
  if (value == null || value === '') return null;
  const cleaned = String(value).replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

// default ±5 min — env ya request body se override ho sakta hai
function timestampWithinTolerance(dateA, dateB, toleranceSeconds) {
  if (!dateA || !dateB) return false;
  const diffMs = Math.abs(dateA.getTime() - dateB.getTime());
  return diffMs <= toleranceSeconds * 1000;
}

function quantityWithinTolerance(qtyA, qtyB, tolerancePct) {
  if (qtyA == null || qtyB == null) return false;
  if (qtyA === 0 && qtyB === 0) return true;

  const reference = Math.max(Math.abs(qtyA), Math.abs(qtyB), Number.EPSILON);
  const diffPct = (Math.abs(qtyA - qtyB) / reference) * 100;
  return diffPct <= tolerancePct;
}

function getTimestampDiffSeconds(dateA, dateB) {
  if (!dateA || !dateB) return null;
  return Math.abs(dateA.getTime() - dateB.getTime()) / 1000;
}

function getQuantityDiffPct(qtyA, qtyB) {
  if (qtyA == null || qtyB == null) return null;
  const reference = Math.max(Math.abs(qtyA), Math.abs(qtyB), Number.EPSILON);
  return (Math.abs(qtyA - qtyB) / reference) * 100;
}

module.exports = {
  normalizeType,
  typesMatch,
  areTransferOpposites,
  parseTimestamp,
  parseQuantity,
  normalizeAssetKey,
  assetsMatch,
  timestampWithinTolerance,
  quantityWithinTolerance,
  getTimestampDiffSeconds,
  getQuantityDiffPct,
};
