'use strict';
// 只读：搞清楚「百艺/累计积分/妖兽志/里程碑」系统到底给什么实际收益
const fs = require('fs');
const files = ['island-chores-D7IPcKmW.js','index-BLs62wmU.js','en-CYVpyvZy.js','rolldown-runtime-CbXtAM7H.js','react-D_Gb36iS.js'];
const kws = ['百艺','累计积分','妖兽志','里程碑','已开始物品','即将获得积分','只记录亲手','积分','craftXp','artPoints','artScore','mastery','achievement'];
for (const f of files) {
  let ch;
  try { ch = fs.readFileSync(f,'utf8'); } catch { continue; }
  for (const kw of kws) {
    let i = ch.indexOf(kw), n = 0;
    while (i !== -1 && n < 3) {
      console.log(`\n===== ${f} / ${kw} @${i} =====`);
      console.log(ch.slice(Math.max(0,i-300), i+500));
      i = ch.indexOf(kw, i+1); n++;
    }
  }
}
