'use strict';
// 只读： Ul(进度累加) 调用点 + 战斗胜利是否直接 credit quest
const fs = require('fs');
const C = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function around(s, idx, b, a){ return s.slice(Math.max(0,idx-b), idx+a).replace(/\n/g,' '); }
function show(kw, max, b, a){
  let i=C.indexOf(kw), n=0;
  console.log(`\n=== ${kw} ===`);
  while(i!==-1 && n<max){ console.log(`  @${i}: ${around(C,i,b,a)}`); i=C.indexOf(kw,i+1); n++; }
  if(n===0) console.log('  (无)');
}
show('Ul(', 8, 200, 250);
show('deferredQuestCycles', 8, 250, 350);
// 击杀累加 @246224 完整
console.log('\n=== 击杀累加 @246224 ===');
console.log(around(C, 246224, 1000, 400));
