'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// case `buy` 校验片段; 以及 shop/town NPC 购买
for (const kw of ['case`buy`', 'case`shop`', 'function Nb(', 'function _8(', 'supplyDefaults']) {
  let p = 0, n = 0;
  while ((p = s.indexOf(kw, p)) >= 0 && n < 3) {
    console.log('\n=== ' + kw + ' @' + p + ' ===');
    console.log(s.slice(Math.max(0, p - 300), p + 900).replace(/\n/g, ' '));
    p += kw.length; n++;
  }
}
