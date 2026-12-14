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
// "尚未开放" 来源（前端校验 or 服务端 translation key）
find(idx,'尚未开放',200,200,5);
find(ch,'尚未开放',200,200,5);
// hT 推荐地域 / GE 配置预览 / hunt_ground 命令
find(idx,'function hT',100,900,2);
find(idx,'hT=',100,600,2);
find(idx,'hunt_ground',200,300,4);
// task 发送函数：c:'start' 怎么走
find(idx,'c:`start`',150,250,6);
// queue_add 校验
find(idx,'queue_add',150,350,4);
