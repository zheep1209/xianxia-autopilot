'use strict';
// 只读：搞清楚猎令 progress 是怎么被推进的，尤其 element 令到底认哪个字段
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');

// 1) 入账 emission 段完整（@218700-219100）
console.log('===== 猎令入账 emission 218700-219150 =====');
console.log(ch.slice(218700,219150));

// 2) bounties 结算消费端：搜 credited / bountiesCredited / progress 递增
for (const kw of ['bountiesCredited','bounties.entries','credited','progress:','bounty']) {
  let idx = ch.indexOf(kw), n = 0;
  console.log(`\n########## kw=${kw} ##########`);
  while (idx !== -1 && n < 4) {
    console.log(`\n--- @${idx} ---`);
    console.log(ch.slice(Math.max(0,idx-400), idx+600));
    idx = ch.indexOf(kw, idx+1); n++;
  }
}
