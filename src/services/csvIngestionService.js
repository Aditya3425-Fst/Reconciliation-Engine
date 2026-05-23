const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { v4: uuidv4 } = require('uuid');
const UserTransaction = require('../models/UserTransaction');
const ExchangeTransaction = require('../models/ExchangeTransaction');
const {
  USER_FIELD_MAP,
  EXCHANGE_FIELD_MAP,
  validateAndParseRow,
} = require('./rowValidator');

function parseCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let rowNumber = 1;

    fs.createReadStream(filePath)
      .pipe(csv({ skipLines: 0, strict: false }))
      .on('data', (data) => {
        rows.push({ sourceRowNumber: rowNumber, rawRow: { ...data } });
        rowNumber += 1;
      })
      .on('error', reject)
      .on('end', () => resolve(rows));
  });
}

async function ingestSource({
  filePath,
  Model,
  fieldMap,
  sourceLabel,
  ingestBatchId,
  clearPrevious = true,
}) {
  const absolutePath = path.resolve(filePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`CSV file not found: ${absolutePath}`);
  }

  if (clearPrevious) {
    await Model.deleteMany({});
  }

  const parsedRows = await parseCsvFile(absolutePath);
  const documents = [];
  let validCount = 0;
  let invalidCount = 0;

  for (const { sourceRowNumber, rawRow } of parsedRows) {
    const validation = validateAndParseRow(rawRow, fieldMap, sourceLabel);

    if (validation.isValid) {
      validCount += 1;
    } else {
      invalidCount += 1;
    }

    // galat rows bhi DB me jayengi — audit ke liye rawRow preserve hai
    documents.push({
      sourceRowNumber,
      rawRow,
      isValid: validation.isValid,
      validationErrors: validation.validationErrors,
      externalId: validation.parsed.externalId,
      timestamp: validation.parsed.timestamp,
      asset: validation.parsed.asset,
      quantity: validation.parsed.quantity,
      type: validation.parsed.type,
      ingestBatchId,
    });
  }

  if (documents.length > 0) {
    await Model.insertMany(documents);
  }

  return {
    totalRows: documents.length,
    validRows: validCount,
    invalidRows: invalidCount,
  };
}

async function ingestAllCsvFiles({
  userCsvPath,
  exchangeCsvPath,
  ingestBatchId = uuidv4(),
  clearPrevious = true,
}) {
  const userStats = await ingestSource({
    filePath: userCsvPath,
    Model: UserTransaction,
    fieldMap: USER_FIELD_MAP,
    sourceLabel: 'user_transactions',
    ingestBatchId,
    clearPrevious,
  });

  const exchangeStats = await ingestSource({
    filePath: exchangeCsvPath,
    Model: ExchangeTransaction,
    fieldMap: EXCHANGE_FIELD_MAP,
    sourceLabel: 'exchange_transactions',
    ingestBatchId,
    clearPrevious,
  });

  return {
    ingestBatchId,
    user: userStats,
    exchange: exchangeStats,
  };
}

module.exports = {
  parseCsvFile,
  ingestSource,
  ingestAllCsvFiles,
};
