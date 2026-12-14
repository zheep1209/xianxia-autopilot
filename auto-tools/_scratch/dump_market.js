'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// market case: 服务端校验 (在命令解析大 switch 里)
for (const m of s.matchAll(/case`market`/g)) {
  console.log('\n=== case`market` @' + m.index + ' ===');
  console.log(s.slice(Math.max(0,m.index-100), m.index+2200).replace(/\n/g,' '));
}
