'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 找所有 market 相关命令 c:`...`
const set = new Set();
for (const m of s.matchAll(/c:`([\w]+)`/g)) set.add(m[1]);
for (const k of [...set].filter(x=>/market|buy|shop|trader|store|grant|craft|cook/i.test(x)).sort()) {
  console.log(k);
}
console.log('\n=== fight 周常领奖命令 ===');
for (const m of s.matchAll(/c:`([\w]+)`/g)) {
  if (/quest|claim|weekly|reward/i.test(m[1])) console.log(m[1]);
}
