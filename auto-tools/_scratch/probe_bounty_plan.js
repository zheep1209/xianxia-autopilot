'use strict';
// 只读：确认 ① workId 拼接规则 ②猎令→最佳狩猎工作规划(tv/q_) ③hunt work 定义形态
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function show(kw,before,after,max){
  let i=0,n=0;
  while((i=ch.indexOf(kw,i))>=0 && n<max){
    console.log(`\n=== ${kw} #${++n} @${i} ===\n`+ch.slice(Math.max(0,i-before),i+after));
    i+=kw.length;
  }
  if(!n) console.log(`\n=== ${kw}: 无匹配 ===`);
}
show('hunt_',120,160,12);        // workId 拼接
show('function tv(',60,900,2);   // 猎令→最佳领地规划
show('function q_(',60,700,2);   // 候选 work 列表
show('kind:`combat`',120,300,4); // hunt work 定义
