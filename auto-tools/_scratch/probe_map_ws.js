// [一次性探针] 只读，找地图里驿台坐标的合成方式（相对 or 绝对）
const fs = require('fs');
const p = __dirname + '/../../index-BLs62wmU.js';
const s = fs.readFileSync(p, 'utf8');
const pats = ['kind:`waystation`', 'unlockedWaystations', 'arrayFee:', 'alwaysUnlocked'];
for (const pat of pats) {
  console.log('===== ' + pat + ' =====');
  let i = s.indexOf(pat), n = 0;
  while (i >= 0 && n < 4) {
    n++;
    console.log('@' + i + ' :: ' + s.slice(Math.max(0, i - 600), i + 400).replace(/\n/g, ' '));
    console.log('');
    i = s.indexOf(pat, i + 1);
  }
}
