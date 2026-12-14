// [一次性探针] 只读：确认 spawn 是什么、travel 是否收费、驿站绝对坐标怎么算
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../../index-BLs62wmU.js', 'utf8');
const pats = ['travel:!0', 'spawn', 'relayFee'];
for (const pat of pats) {
  console.log('===== ' + pat + ' =====');
  let i = s.indexOf(pat), n = 0;
  while (i >= 0 && n < 12) {
    n++;
    const ctx = s.slice(Math.max(0, i - 220), i + 220).replace(/\n/g, ' ');
    if (/move|travel|spawn|relay|fee|stone|Spirit|灵石|舆图|传送/i.test(ctx)) console.log('@' + i + ' :: ' + ctx);
    i = s.indexOf(pat, i + 1);
  }
  console.log('');
}
