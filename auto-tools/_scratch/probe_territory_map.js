'use strict';
// 只读：列出所有 territory id 与显示名的对应，确认 t_marsh_edge 等
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
const main = fs.readFileSync('index-BLs62wmU.js','utf8');
for (const [label, s] of [['main',main],['chores',ch]]) {
  for (const kw of ['t_marsh_edge','t_lake_south','沼泽边缘','月泉湖南岸']) {
    let i = s.indexOf(kw), n = 0;
    while (i >= 0 && n < 2) {
      console.log(`\n[${label}] ${kw} @${i}: ` + s.slice(Math.max(0,i-180), i+220).replace(/\n/g,' '));
      i = s.indexOf(kw, i+kw.length); n++;
    }
  }
}
