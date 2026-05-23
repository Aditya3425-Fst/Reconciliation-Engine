const {
  assetsMatch,
  typesMatch,
  timestampWithinTolerance,
  quantityWithinTolerance,
  getTimestampDiffSeconds,
  getQuantityDiffPct,
} = require('../utils/normalization');

// pehle asset + type check — timestamp/quantity baad me tolerance se
function isCandidatePair(userTxn, exchangeTxn) {
  if (!userTxn.isValid || !exchangeTxn.isValid) return false;
  if (!assetsMatch(userTxn.asset, exchangeTxn.asset)) return false;
  if (!typesMatch(userTxn.type, exchangeTxn.type)) return false;
  return true;
}

function evaluatePair(userTxn, exchangeTxn, tolerances) {
  if (!isCandidatePair(userTxn, exchangeTxn)) {
    return null;
  }

  const timestampOk = timestampWithinTolerance(
    userTxn.timestamp,
    exchangeTxn.timestamp,
    tolerances.timestampToleranceSeconds
  );
  const quantityOk = quantityWithinTolerance(
    userTxn.quantity,
    exchangeTxn.quantity,
    tolerances.quantityTolerancePct
  );

  const timestampDiffSeconds = getTimestampDiffSeconds(
    userTxn.timestamp,
    exchangeTxn.timestamp
  );
  const quantityDiffPct = getQuantityDiffPct(
    userTxn.quantity,
    exchangeTxn.quantity
  );

  const failures = [];
  if (!timestampOk) {
    failures.push(
      `timestamp difference ${timestampDiffSeconds?.toFixed(2)}s exceeds tolerance of ${tolerances.timestampToleranceSeconds}s`
    );
  }
  if (!quantityOk) {
    failures.push(
      `quantity difference ${quantityDiffPct?.toFixed(6)}% exceeds tolerance of ${tolerances.quantityTolerancePct}%`
    );
  }

  // close match hai par tolerance cross — CONFLICTING category
  const category =
    timestampOk && quantityOk ? 'MATCHED' : 'CONFLICTING';

  return {
    category,
    reason:
      category === 'MATCHED'
        ? 'All matching criteria within configured tolerances'
        : `Potential match with conflicts: ${failures.join('; ')}`,
    matchDetails: {
      timestampDiffSeconds,
      quantityDiffPct,
      typeMatch: true,
      assetMatch: true,
    },
    score:
      (timestampDiffSeconds ?? Number.MAX_SAFE_INTEGER) +
      (quantityDiffPct ?? Number.MAX_SAFE_INTEGER) * 0.01,
  };
}

// ek exchange txn sirf ek user se match — lowest score wala best pick
function findBestExchangeMatch(userTxn, exchangeTxns, tolerances, usedExchangeIds) {
  let best = null;

  for (const exchangeTxn of exchangeTxns) {
    if (usedExchangeIds.has(String(exchangeTxn._id))) continue;

    const evaluation = evaluatePair(userTxn, exchangeTxn, tolerances);
    if (!evaluation) continue;

    if (!best || evaluation.score < best.evaluation.score) {
      best = { exchangeTxn, evaluation };
    }
  }

  return best;
}

function reconcileTransactions(userTxns, exchangeTxns, tolerances) {
  const results = [];
  const usedExchangeIds = new Set();
  const usedUserIds = new Set();

  const validUser = userTxns.filter((t) => t.isValid);
  const validExchange = exchangeTxns.filter((t) => t.isValid);
  const invalidUser = userTxns.filter((t) => !t.isValid);
  const invalidExchange = exchangeTxns.filter((t) => !t.isValid);

  for (const userTxn of validUser) {
    const best = findBestExchangeMatch(
      userTxn,
      validExchange,
      tolerances,
      usedExchangeIds
    );

    if (!best) {
      results.push({
        category: 'UNMATCHED_USER',
        reason: 'No exchange transaction found with matching asset and type',
        userTxn,
        exchangeTxn: null,
        matchDetails: null,
      });
      usedUserIds.add(String(userTxn._id));
      continue;
    }

    const { exchangeTxn, evaluation } = best;
    usedExchangeIds.add(String(exchangeTxn._id));
    usedUserIds.add(String(userTxn._id));

    results.push({
      category: evaluation.category,
      reason: evaluation.reason,
      userTxn,
      exchangeTxn,
      matchDetails: evaluation.matchDetails,
    });
  }

  // jo exchange rows pair nahi hui — UNMATCHED_EXCHANGE
  for (const exchangeTxn of validExchange) {
    if (usedExchangeIds.has(String(exchangeTxn._id))) continue;

    results.push({
      category: 'UNMATCHED_EXCHANGE',
      reason: 'No user transaction found with matching asset and type',
      userTxn: null,
      exchangeTxn,
      matchDetails: null,
    });
  }

  for (const userTxn of invalidUser) {
    results.push({
      category: 'UNMATCHED_USER',
      reason: `Invalid user row: ${userTxn.validationErrors.join('; ')}`,
      userTxn,
      exchangeTxn: null,
      matchDetails: null,
    });
  }

  for (const exchangeTxn of invalidExchange) {
    if (usedExchangeIds.has(String(exchangeTxn._id))) continue;
    results.push({
      category: 'UNMATCHED_EXCHANGE',
      reason: `Invalid exchange row: ${exchangeTxn.validationErrors.join('; ')}`,
      userTxn: null,
      exchangeTxn,
      matchDetails: null,
    });
  }

  return results;
}

function buildSummary(results) {
  return results.reduce(
    (acc, item) => {
      switch (item.category) {
        case 'MATCHED':
          acc.matched += 1;
          break;
        case 'CONFLICTING':
          acc.conflicting += 1;
          break;
        case 'UNMATCHED_USER':
          acc.unmatchedUser += 1;
          break;
        case 'UNMATCHED_EXCHANGE':
          acc.unmatchedExchange += 1;
          break;
        default:
          break;
      }
      return acc;
    },
    {
      matched: 0,
      conflicting: 0,
      unmatchedUser: 0,
      unmatchedExchange: 0,
    }
  );
}

module.exports = {
  isCandidatePair,
  evaluatePair,
  reconcileTransactions,
  buildSummary,
};
