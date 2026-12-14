'use strict';
// 只读：核实 ①所有 hunt_ workId ②猎令 element/broken/territory 入账判断 ③相克函数
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');

function win(kw, before=200, after=600, max=8) {
  console.log(`\n===== ${kw} =====`);
  let i=0, n=0;
  while ((i = ch.indexOf(kw, i)) >= 0 && n < max) {
    console.log(`--- @${i} ---`);
    console.log(ch.slice(Math.max(0,i-before), i+after));
    i += kw.length; n++;
  }
  if (n===0) console.log('(无匹配)');
}

// 1. 所有 hunt_ 字面量
console.log('===== 所有 hunt_* 字符串 =====');
const hs = new Set();
for (const m of ch.matchAll(/hunt_[A-Za-z0-9_]+/g)) hs.add(m[0]);
console.log([...hs].sort().join('\n'));
console.log(`共 ${hs.size} 个`);

// 2. bountiesCredited 入账
win('bountiesCredited', 300, 900, 6);
// 3. element 猎令判断（bounties 相关）
win('bounties', 150, 400, 4);
// 4. 相克 at 函数 / nt 表
win('wood:`earth`', 200, 500, 3);
// 5. kind 字段与 element 的战斗结算
win('.element', 200, 400, 6);
