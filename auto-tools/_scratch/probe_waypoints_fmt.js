'use strict';
// [一次性探针] 只读：确认 motion.waypoints 的编码格式（扁平数字数组 or {x,y} 对象）
const fs = require('fs');
const p = __dirname + '/../../index-BLs62wmU.js';
const s = fs.readFileSync(p, 'utf8');
const idx = s.indexOf('waypoints.length===0');
console.log('@' + idx);
console.log(s.slice(Math.max(0, idx - 900), idx + 900).replace(/\n/g, ' '));
