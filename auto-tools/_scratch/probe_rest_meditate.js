'use strict';
// 只读：确认「打坐(rest_at_home / care.rest)」与「吐纳(meditate)」是不是一回事，谁回血回蓝
const fs = require('fs');
const files = ['island-chores-D7IPcKmW.js','index-BLs62wmU.js'];
const kws = ['rest_at_home','meditate','restTo','care.rest','`rest`','autoRest','recover','regenerate'];
for (const f of files) {
  let ch; try { ch = fs.readFileSync(f,'utf8'); } catch { continue; }
  console.log(`\n########## ${f} (len=${ch.length}) ##########`);
  for (const kw of kws) {
    let idx = ch.indexOf(kw);
    let n = 0;
    while (idx !== -1 && n < 3) {
      console.log(`\n--- kw=${kw} @${idx} ---`);
      console.log(ch.slice(Math.max(0,idx-350), idx+550));
      idx = ch.indexOf(kw, idx+1); n++;
    }
  }
}
