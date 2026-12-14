'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ranges=[
  [35500,36600,'mastery_apply 完整校验'],
  [39450,40100,'sect_deliver 完整校验'],
  [1273200,1274600,'宗门交付界面 orderId/target 来源'],
  [1423550,1423950,'一键领奖逻辑'],
];
for(const [a,b,t] of ranges){
  console.log('\n\n========== '+t+' @'+a+'-'+b+' ==========');
  console.log(s.slice(a,b));
}
// 找 mastery_apply 在 UI 里的调用（怎么算 ranks）
console.log('\n\n========== mastery_apply UI 调用 ==========');
const re=/mastery_apply/g;let m,n=0;
while((m=re.exec(s))&&n<10){n++;console.log('\n--- @'+m.index+' ---\n'+s.slice(Math.max(0,m.index-350),m.index+350));}
