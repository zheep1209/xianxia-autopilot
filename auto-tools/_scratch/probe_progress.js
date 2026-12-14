'use strict';
// 只读：战斗历练 progress 累加 / Rl 函数 / 工作停止条件
const fs = require('fs');
const C = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function around(s, idx, b, a){ return s.slice(Math.max(0,idx-b), idx+a).replace(/\n/g,' '); }
function show(kw, max, b, a){
  let i=C.indexOf(kw), n=0;
  console.log(`\n=== ${kw} ===`);
  while(i!==-1 && n<max){ console.log(`  @${i}: ${around(C,i,b,a)}`); i=C.indexOf(kw,i+1); n++; }
  if(n===0) console.log('  (无)');
}
// Rl 函数定义
const ri = C.indexOf('function Rl(');
console.log('=== Rl 定义 ===');
console.log(around(C, ri, 0, 600));
// quest progress 累加：搜 `.progress++` 或 `progress:` 附近 quest
show('.progress++', 5, 250, 150);
show('progress+', 5, 200, 120);
// 战斗胜利后 quest credit：搜 rewarded / quest 结算在战斗路径
show('deferredQuest', 3, 200, 400);
// 工作停止/中断条件
show('phase:`resting`', 3, 300, 250);
show('resting', 2, 150, 250);
// 战斗失败判定
show('victory', 4, 150, 200);
show('defeat', 4, 150, 200);
