'use strict';
const fs=require('fs');
const idx=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function seg(s,a,b,tag){console.log(`\n=== ${tag} [${a},${b}] ===\n`+s.slice(a,b));}

// 1) 工作卡片 start 逻辑：dt 构造、focusElement、me
seg(idx,2347200,2349000,'idx 工作卡片 start (dt/me/focusElement)');

// 2) focusElement 服务端校验
let from=0,n=0,i;
while(n<6&&(i=idx.indexOf('focusElement',from))>=0){seg(idx,Math.max(0,i-180),i+220,`idx focusElement #${n+1} @${i}`);from=i+12;n++;}

// 3) Zh(combat工作→地域映射) 与 GE
for(const kw of ['function Zh','Zh=','function GE','GE=']){
  from=0;n=0;
  while(n<2&&(i=idx.indexOf(kw,from))>=0){seg(idx,i,i+700,`idx ${kw} #${n+1} @${i}`);from=i+kw.length;n++;}
}

// 4) 服务端 start 拒绝 "尚未开放的工作" 的真正来源（chores 里 task start handler）
from=0;n=0;
while(n<8&&(i=ch.indexOf('尚未开放的工作',from))>=0){seg(ch,Math.max(0,i-350),i+250,`chores 尚未开放的工作 #${n+1} @${i}`);from=i+7;n++;}
