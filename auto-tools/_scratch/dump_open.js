'use strict';
// 只读：查 "这项工作尚未开放" 校验条件 + 战斗工作开放判定 + start 的位置门槛
const fs=require('fs');
const idx=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function find(s,kw,before,after,max=4){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n--- [${s===idx?'idx':'chores'}] ${kw} #${n+1} @${i} ---`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
find(idx,'尚未开放',400,300,5);
find(ch,'尚未开放',400,300,5);
find(idx,'工作尚未',400,300,5);
find(ch,'工作尚未',400,300,5);
// 战斗工作开放条件：livingOnly / unlocked / available
find(ch,'livingOnly',200,400,4);
find(idx,'canStart',200,600,3);
find(ch,'canStart',200,600,3);
