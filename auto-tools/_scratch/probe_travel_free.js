// [一次性探针] 只读：舆图快速旅行(travel)是否收费、是否受灵石限制
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../../index-BLs62wmU.js', 'utf8');
const pats = ['舆图', '快速旅行', 'travelMove', 'moveNow('];
for (const pat of pats) {
  console.log('===== ' + pat + ' =====');
  let i = s.indexOf(pat), n = 0;
  while (i >= 0 && n < 10) {
    n++;
    console.log('@' + i + ' :: ' + s.slice(Math.max(0, i - 300), i + 300).replace(/\n/g, ' '));
    console.log('');
    i = s.indexOf(pat, i + 1);
  }
}
