// BTC = Bitcoin jaise aliases — case-insensitive asset match ke liye
const ASSET_ALIASES = {
  BTC: ['BITCOIN', 'XBT'],
  BITCOIN: ['BTC', 'XBT'],
  ETH: ['ETHEREUM'],
  ETHEREUM: ['ETH'],
  USDT: ['TETHER'],
  TETHER: ['USDT'],
  SOL: ['SOLANA'],
  SOLANA: ['SOL'],
};

function normalizeAssetKey(asset) {
  if (asset == null || asset === '') return '';
  return String(asset).trim().toUpperCase();
}

function getAliasSet(asset) {
  const key = normalizeAssetKey(asset);
  if (!key) return new Set();

  const aliases = ASSET_ALIASES[key] || [];
  return new Set([key, ...aliases.map(normalizeAssetKey)]);
}

function assetsMatch(assetA, assetB) {
  const setA = getAliasSet(assetA);
  const setB = getAliasSet(assetB);
  if (!setA.size || !setB.size) return false;

  for (const value of setA) {
    if (setB.has(value)) return true;
  }
  return false;
}

module.exports = {
  ASSET_ALIASES,
  normalizeAssetKey,
  assetsMatch,
};
