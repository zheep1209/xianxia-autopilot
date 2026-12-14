'use strict';
const fs=require('fs');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function seg(a,b,tag){console.log(`\n=== ${tag} [${a},${b}] ===\n`+ch.slice(a,b));}
// 服务端 start 主处理：搜 "workId not found" / kind combat 校验
for(const kw of ['这项工作的','工作不存在','workId","工作',' Arbeits','尚未开放的工作','未开放的工作']){
  let from=0,n=0,i;
  while(n<4&&(i=ch.indexOf(kw,from))>=0){seg(Math.max(0,i-300),i+300,`chores ${kw} #${n+1} @${i}`);from=i+kw.length;n++;}
}
// 直接搜 c==='start' 或 "case'start'" 在 chore 服务端的分派
for(const kw of [`c===\`start\``,`case\`start\``,`c===\"start\"`,`cmd.c==='start'`,`startWork`]){
  let from=0,n=0,i;
  while(n<3&&(i=ch.indexOf(kw,from))>=0){seg(Math.max(0,i-200),i+600,`chores ${kw} #${n+1} @${i}`);from=i+kw.length;n++;}
}
