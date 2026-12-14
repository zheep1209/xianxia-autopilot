'use strict';
// 只读：提取 start 命令校验 / hunt 工作定义(cj数组) / combat quest进度来源
const fs=require('fs');
const idx=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function find(s,kw,before,after,max=3){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n--- [${s===idx?'idx':'chores'}] ${kw} #${n+1} @${i} ---`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
// start 命令校验
find(idx,'c:`start`',200,900,4);
find(idx,'case`start`',200,900,2);
// cj 工作定义数组(战斗工作)
find(ch,'cj=',100,1500,2);
find(ch,'var cj',100,1500,2);
// hunt 工作定义 kind combat
find(ch,'kind:`combat`',200,700,3);
// combat 周常进度来源
find(idx,'bestiary',200,500,4);
