'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');
function show(label, src, p, before, after){
  console.log('\n===== '+label+' @'+p+' =====');
  if(p>=0) console.log(src.slice(Math.max(0,p-before),p+after).replace(/\n/g,' '));
  else console.log('(none)');
}
// goto 完整校验
show('goto 校验', idx, idx.indexOf('e.c===`goto`'), 40, 350);
// enhance 完整校验
show('enhance 校验', idx, idx.indexOf('e.c===`enhance`'), 40, 600);
// technique_buy/use 位置要求 (UI atLibrary 变量定义)
for(const kw of ['atLibrary','藏经阁','technique_use','technique_buy','qingmu','青木林']){
  let p = idx.indexOf(kw);
  show('kw '+kw, idx, p, 120, 240);
}
// 地方 id 列表 (goto target)
show('goto target 用法', idx, idx.indexOf('c:`goto`,target'), 200, 120);
// 器胚/未鉴定 gear 相关
for(const kw of ['器胚','gear_appraise','unidentified','未鉴定']){
  show('kw '+kw, idx, idx.indexOf(kw), 100, 180);
}
