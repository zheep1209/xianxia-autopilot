'use strict';
// 只读：从 island-chores 分片提取战斗怪/狩猎地域/工作定义
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
console.log('文件长度',s.length);
function slice(kw,before,after,max=3){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n--- ${kw} #${n+1} @${i} ---`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
for(const kw of ['fight_earth','fight_wood','stone_beetle','t_canyon','t_meadow','hunt_','territory','elements','element:']) slice(kw,150,500,2);
