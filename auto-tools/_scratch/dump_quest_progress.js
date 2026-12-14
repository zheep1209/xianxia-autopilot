'use strict';
const fs=require('fs');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function seg(a,b,tag){console.log(`\n=== ${tag} [${a},${b}] ===\n`+ch.slice(a,b));}
// 周常进度更新：搜 kind==='combat' 在任务进度上下文
for(const kw of [`kind===?\`combat\``,`kind===?\"combat\"`,`kind===?\u0060combat\u0060`,'combat:',`case?\`combat\``]) {
  let from=0,n=0,i;
  while(n<6&&(i=ch.indexOf(kw,from))>=0){seg(Math.max(0,i-250),i+400,`chores ${kw} #${n+1} @${i}`);from=i+kw.length;n++;}
}
// quest progress 增加函数：搜 progress+ 或 progress= 附近 e.target
for(const kw of ['progress:', '.progress=', 'progress+', 'questProgress', 'advanceQuest', 'bumpQuest']){
  let from=0,n=0,i;
  while(n<4&&(i=ch.indexOf(kw,from))>=0){seg(Math.max(0,i-200),i+300,`chores ${kw} #${n+1} @${i}`);from=i+kw.length;n++;}
}
