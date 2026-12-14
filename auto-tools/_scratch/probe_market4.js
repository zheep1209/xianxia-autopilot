const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
function ctx(k, n = 5, len = 500) {
  console.log(`\n===== ${k} =====`);
  let i = -1, c = 0;
  while ((i = s.indexOf(k, i + 1)) >= 0 && c < n) {
    console.log(`#${c} @${i}:\n${s.slice(Math.max(0, i - len), i + len).replace(/\s+/g, ' ')}\n`);
    c++;
  }
}
// 市场配置常量 X_ 与 hl
ctx('taxPercent:', 6, 500);
ctx('cancelFeePercent:', 4, 400);
ctx('maxUnitPrice:', 4, 400);
ctx('maxQuantity:', 4, 300);
ctx('listingFeePercent:', 4, 400);
