'use strict';
const fs=require('fs');
const idx=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function find(s,kw,before,after,max=5){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n--- [${s===idx?'idx':'chores'}] ${kw} #${n+1} @${i} ---`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
// combat 字段结构
find(idx,'combat:{',300,500,6);
find(idx,'combat?.',200,300,4);
find(idx,'.combat=',200,300,4);
// _8 校验函数完整
find(idx,'function _8',100,1500,2);
// hunt 工作定义：hunt_t_mud_valley 怎么做
find(ch,'hunt_t_mud_valley',300,500,3);
find(ch,'Jp=',100,400,3);
