'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');

console.log('===== kf 品级完整定义 =====');
console.log(chores.slice(120780, 121350));

console.log('\n===== 功法层数函数群 (If/Lf/Rf/zf/Vf/flow) =====');
console.log(chores.slice(121300, 122400));

console.log('\n===== 功法命令协议 (technique_*) =====');
function ctx(src, kw, before, after, max){
  let p=0,n=0; while((p=src.indexOf(kw,p))>=0 && n<max){
    console.log(`\n[offset ${p}] `+src.slice(Math.max(0,p-before),p+after).replace(/\n/g,' '));
    p+=kw.length;n++;
  } if(!n) console.log('未找到: '+kw);
}
ctx(idx,'technique_buy',300,400,3);
ctx(idx,'technique_set',300,400,3);
ctx(idx,'technique_',150,250,5);

console.log('\n===== 别名真实函数 (wh=rate, Nh=roots, Ch=layer倍率, bh=mastery层) =====');
const line2 = idx.split('\n')[1]||'';
for(const real of ['wh','Nh','Ch','bh','Sv','Ih','Eh','Vm']){
  const re=new RegExp('\\b'+real+'\\s+as\\s+([A-Za-z_$][\\w$]*)','g');
  console.log(real,'=>',(line2.match(re)||[]).join(', '));
}
