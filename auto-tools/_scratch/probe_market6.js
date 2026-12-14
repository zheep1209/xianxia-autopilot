const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
for (const k of ['maxSellListings', 'cancelFeePercent:', 'taxPercent:', 'listingFeePercent:', 'maxBuyOrders', 'maxUnitPrice:']) {
  console.log(`\n## ${k} count=${(s.match(new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length}`);
  let i = -1, c = 0;
  while ((i = s.indexOf(k, i + 1)) >= 0 && c < 5) {
    console.log(`@${i}: ${s.slice(Math.max(0, i - 200), i + 260).replace(/\s+/g, ' ')}`);
    console.log('--');
    c++;
  }
}
