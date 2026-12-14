'use strict';
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function show(label, kw, before, after, max) {
  let idx = ch.indexOf(kw), n = 0;
  console.log(`\n########## ${label} :: "${kw}" ##########`);
  while (idx !== -1 && n < (max||2)) {
    console.log(`\n--- @${idx} ---`);
    console.log(ch.slice(Math.max(0,idx-(before||200)), idx+(after||900)));
    idx = ch.indexOf(kw, idx+1); n++;
  }
}
// 1) U_ 入账函数定义
show('U_定义','function U_',100,2200,2);
show('U_定义2','U_=(',100,2200,2);
// 2) @218700 往上找 l 的定义（入账上下文）
let at = ch.indexOf('element:l.skill');
console.log(`\n########## 入账上下文 element:l.skill @${at} ##########`);
console.log(ch.slice(Math.max(0,at-3500), at+400));
// 3) 怪物属性表 kA / 领地表 HA / bounty类型 F_
show('kA怪物属性表','kA=',50,1500,1);
show('HA领地表','HA=',50,1200,1);
show('F_bounty类型','F_=[',50,500,1);
