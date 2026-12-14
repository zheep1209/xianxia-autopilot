'use strict';
// 只读：提取狩猎工作定义(wE数组)、combat quest 目标怪、hunt 工作启动参数
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
function slice(kw,before,after,max=3){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n--- ${kw} #${n+1} @${i} ---`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
slice('var wE=',50,3000,1);
slice('Zh=',50,1500,2);  // combat  quest 目标怪
slice('OE=',50,1000,2);  // 从workId取work
slice('hunt:',100,600,3);
