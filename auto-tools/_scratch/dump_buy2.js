'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
for (const kw of ['坊市','回春丹','case`buy`','health_pill`:{']) {
  const p = s.indexOf(kw);
  console.log('\n=== ' + kw + ' @' + p + ' ===');
  if (p >= 0) console.log(s.slice(Math.max(0,p-500), p+900).replace(/\n/g,' '));
}
