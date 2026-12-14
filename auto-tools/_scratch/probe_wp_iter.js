'use strict';
// [一次性探针] 只读：找 waypoints 扁平数组的读取方式（服务端发的是扁平数字）
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../../index-BLs62wmU.js', 'utf8');
const pats = ['waypoints', 'speed:0'];
const seen = new Set();
for (const pat of pats) {
  let i = s.indexOf(pat), n = 0;
  while (i >= 0 && n < 40) {
    n++;
    const ctx = s.slice(Math.max(0, i - 180), i + 240).replace(/\n/g, ' ');
    if (/for\(let .{0,20}.\+=2|\[i\+1\]|,2\)|w\[i\]|wp\[i\]/i.test(ctx) && !seen.has(ctx.slice(0, 60))) {
      seen.add(ctx.slice(0, 60));
      console.log('@' + i + ' :: ' + ctx);
      console.log('');
    }
    i = s.indexOf(pat, i + 1);
  }
}
console.log('done');
