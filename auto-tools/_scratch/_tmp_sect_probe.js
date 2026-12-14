'use strict';
const fs = require('fs');
const idx = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function find(s, kw, before, after, max){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n=== [${s===idx?'idx':'chores'}] ${kw} #${n+1} @${i} ===`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n=== ${kw}: 无匹配 ===`);
}
// 宗门名常量：找 sect.name 的赋值来源，或五行宗门名
find(idx,'sectName',200,300,6);
find(idx,'宗门',120,220,10);
find(ch,'宗门',120,220,10);
find(idx,'青云',150,250,4);
find(idx,'sect:`',100,200,6);
