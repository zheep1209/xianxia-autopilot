'use strict';
// 只读：战斗历练 combat entry 在线进度结算路径 + supplies 中断影响
const fs = require('fs');
const C = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function around(s, idx, b, a){ return s.slice(Math.max(0,idx-b), idx+a).replace(/\n/g,' '); }
function show(kw, max, b, a){
  let i=C.indexOf(kw), n=0;
  console.log(`\n=== ${kw} ===`);
  while(i!==-1 && n<max){ console.log(`  @${i}: ${around(C,i,b,a)}`); i=C.indexOf(kw,i+1); n++; }
  if(n===0) console.log('  (无)');
}
// @91485 进度累加 s(e) 完整上下文（看 t、n 来源）
console.log('=== 进度累加 @91485 上下文 ===');
console.log(around(C, 91485, 900, 200));
// finishReason supplies
show('finishReason:`supplies`', 4, 300, 250);
show('supplies', 6, 120, 150);
// questId 在进度结算中的使用
show('questId', 6, 120, 200);
// combat kind 历练判定
show('`combat`', 6, 150, 180);
