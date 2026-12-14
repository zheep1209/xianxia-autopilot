const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
function ctx(k, n = 6, len = 400) {
  console.log(`\n===== ${k} =====`);
  let i = -1, c = 0;
  while ((i = s.indexOf(k, i + 1)) >= 0 && c < n) {
    console.log(`#${c} @${i}:\n${s.slice(Math.max(0, i - len), i + len)}\n`);
    c++;
  }
}
ctx('trend', 14, 350);
ctx('quote', 10, 350);
ctx('price7', 4, 300);
ctx('avgPrice', 4, 300);
ctx('lowestPrice', 4, 300);
