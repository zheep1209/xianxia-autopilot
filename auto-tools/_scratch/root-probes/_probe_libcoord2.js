'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');
// Tv 是 import 别名, 找它的真实来源
const line2 = idx.split('\n')[1]||'';
let m = line2.match(/\b([A-Za-z_$][\w$]*)\s+as\s+Tv\b/);
console.log('Tv <=', m?.[1]);
if(m){
  const real=m[1];
  const re=new RegExp('function\\s+'+real+'\\b|'+real+'=\\([^)]*\\)=>|var\\s+'+real+'=');
  for(const [name,src] of [['idx',idx],['chores',chores]]){
    let mm; const rr=new RegExp(re.source,'g');
    while((mm=rr.exec(src))){ console.log(`\n[${name} @${mm.index}] `+src.slice(mm.index,mm.index+400).replace(/\n/g,' ')); }
  }
}
// 直接搜 library 坐标关键词
for(const kw of ['id:`library`','library:',`library'`]){
  let p=chores.indexOf(kw);
  if(p<0)p=idx.indexOf(kw);
  console.log('\nkw '+kw+' @'+p);
  if(p>=0) console.log(idx.slice(Math.max(0,p-200),p+300).replace(/\n/g,' '));
}
