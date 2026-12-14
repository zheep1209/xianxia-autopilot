'use strict';
// [一次性探针] 只读：找 motion 的插值函数(fr/Hn/Tr)与 waypoints 扁平化解码
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../../index-BLs62wmU.js', 'utf8');
const pats = ['function fr(', 'function Hn(', 'function Tr(', 'waypoints:[]', 'waypoints:[...'];
for (const pat of pats) {
  const i = s.indexOf(pat);
  console.log('===== ' + pat + ' @' + i + ' =====');
  if (i >= 0) console.log(s.slice(Math.max(0, i - 200), i + 900).replace(/\n/g, ' '));
  console.log('');
}
