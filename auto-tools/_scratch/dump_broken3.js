'use strict';
// 只读：Vy(n, needs) 定义 + essence.needs 结构，确认 broken 触发条件
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function dump(re,label,max=6){
  console.log('\n===== '+label+' =====');
  let m,n=0;
  while((m=re.exec(ch))&&n<max){ console.log(`@${m.index}: ...${ch.slice(Math.max(0,m.index-120),m.index+320)}...`); n++; }
  if(!n) console.log('(无)');
}
dump(/function Vy\(/g,'Vy 函数定义');
dump(/essence:\{needs:/g,'essence.needs 定义');
dump(/needs:\{/g,'needs 结构');
// l.skill 来源：在战斗结算 monitor 段 l 是什么
console.log('\n===== 战斗结算 l 变量 (218600-219000) =====');
console.log(ch.slice(218600,219000));
