'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const files = ['index-BLs62wmU.js','island-chores-D7IPcKmW.js','homestead-materials-Dqy3WU_R.js','island-files-CBBGPoxh.js'];
const src = Object.fromEntries(files.map(f => [f, fs.readFileSync(dir+f,'utf8')]));

function show(label, kw, before, after, max) {
  let total = 0;
  for (const [f, s] of Object.entries(src)) {
    let p = 0, n = 0;
    while ((p = s.indexOf(kw, p)) >= 0 && n < max && total < max) {
      const line = s.slice(0, p).split('\n').length;
      console.log(`\n--- [${label}] ${kw} @ ${f}:L${line} (offset ${p}) ---`);
      console.log(s.slice(Math.max(0, p - before), p + after));
      p += kw.length; n++; total++;
    }
  }
  if (total === 0) console.log(`\n[${label}] '${kw}' 未找到`);
}

console.log('===== 功法表 / 吐纳 rate =====');
show('technique', 'techniques:', 200, 500, 3);
show('rate', 'rate:', 150, 250, 6);
show('cultivationRate', 'cultivationPer', 100, 200, 3);
show('breath', 'breath', 120, 260, 4);

console.log('\n===== 收藏精通各项效果 =====');
show('perRankPercent', 'perRankPercent', 200, 300, 4);
show('cultivation', 'cultivation', 100, 200, 3);

console.log('\n===== 道途加成 =====');
show('daotu', 'daotu', 100, 300, 3);
show('goals', 'goals', 100, 250, 3);

console.log('\n===== 吐纳命令 =====');
show('meditate cmd', "c:`meditate`", 200, 300, 4);
