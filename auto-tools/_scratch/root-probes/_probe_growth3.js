'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');

// 1. 功法表 wO 全文
console.log('===== 功法表 wO (chores @406258) =====');
console.log(chores.slice(406240, 409200));

// 2. 反查 index 中这些别名的真实导出名
console.log('\n===== import 别名反查 =====');
const line2 = idx.split('\n')[1] || '';
for (const alias of ['ov','L_','Vi','ze','Zl','To','tr','Ss','eee','To']) {
  const re = new RegExp('([A-Za-z_$][\\w$]*)\\s+as\\s+'+alias.replace(/[$]/g,'\\$')+'\\b','g');
  const m = line2.match(re);
  console.log(alias, '<=', m ? m.join(', ') : '(本地函数或无匹配)');
}

// 3. chores 里搜功法相关函数 (grade + mastery + layer, 以及 rate)
console.log('\n===== chores 里功法相关函数 =====');
function findFns(label, re, max) {
  console.log('\n--- '+label+' ---');
  let m, n=0, rx=new RegExp(re,'g');
  while((m=rx.exec(chores)) && n<max){
    const ln=chores.slice(0,m.index).split('\n').length;
    console.log(`\n[L${ln} @${m.index}] `+chores.slice(m.index, m.index+400));
    n++;
  }
  if(!n) console.log('未匹配');
}
findFns('grade+mastery+layer', /function\s+\w+\([^)]*\)\s*\{[^}]{0,200}(?:mastery|grade)[^}]{0,200}layer/, 5);
findFns('层倍率 layer*', /layer[\s\S]{0,80}\*|perRankPercent[\s\S]{0,120}/g, 3);
findFns('功法rate / grade 倍率映射', /(?:huang|xuan|di|tian)[^,;]{0,60}(?:1\.|\d*\.\d+)/g, 8);
