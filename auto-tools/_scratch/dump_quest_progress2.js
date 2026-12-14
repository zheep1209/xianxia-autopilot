'use strict';
const fs=require('fs');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function seg(a,b,tag){console.log(`\n=== ${tag} [${a},${b}] ===\n`+ch.slice(a,b));}
// Tl 函数完整（quest 生成）
seg(86200,86500,'chores Tl quest生成');
// 找 s=e=>({...e,entries... 调用上下文（progress更新主逻辑） 
seg(90500,91600,'chores quest progress更新主逻辑');
// 搜 fight_earth 在 chores 出现位置（周常生成绑定）
let from=0,n=0,i;
while(n<6&&(i=ch.indexOf('fight_earth',from))>=0){seg(Math.max(0,i-300),i+400,`chores fight_earth #${n+1} @${i}`);from=i+11;n++;}
