const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
function ctx(k, n = 8, len = 400) {
  console.log(`\n===== ${k} =====`);
  let i = -1, c = 0;
  while ((i = s.indexOf(k, i + 1)) >= 0 && c < n) {
    console.log(`#${c} @${i}:\n${s.slice(Math.max(0, i - len), i + len).replace(/\s+/g, ' ')}\n`);
    c++;
  }
}
// 手续费 / 税率 / 挂单费用
ctx('marketFee', 6, 400);
ctx('feeRate', 6, 400);
ctx('交易税', 6, 400);
ctx('税率', 6, 400);
ctx('手续费', 8, 400);
ctx('挂单费', 4, 400);
ctx('listingFee', 4, 400);
ctx('成交价', 4, 300);
// 挂单命令构造
ctx('c:`list`', 6, 400);
ctx('c:`bid`', 6, 400);
ctx('c:`buy`', 6, 400);
ctx('c:`sell`', 6, 400);
ctx('c:`cancel`', 4, 400);
