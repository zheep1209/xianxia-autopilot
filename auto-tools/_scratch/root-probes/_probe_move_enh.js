'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
function show(label, src, p, before, after){
  console.log('\n===== '+label+' @'+p+' =====');
  if(p>=0) console.log(src.slice(Math.max(0,p-before),p+after).replace(/\n/g,' '));
  else console.log('(none)');
}
// move 命令
for(const kw of ['e.c===`move`','c:`move`','`move`','e.c===`walk`','e.c===`relocate`','e.c===`travel`']){
  show('kw '+kw, idx, idx.indexOf(kw), 40, 380);
}
// relocate 完整
show('relocate 完整', idx, idx.indexOf('e.c===`relocate`'), 20, 500);
// 强化材料名字
for(const kw of ['强化砂','护器符','reinforce_sand','ward_talisman','forge_sand','enhance']){
  show('kw '+kw, idx, idx.indexOf('`'+kw+'`')>=0?idx.indexOf('`'+kw+'`'):idx.indexOf(kw), 80, 180);
}
// technique_buy 的 UI 前置: atLibrary 变量 l 的定义
let lp = idx.indexOf('function Iwe');
show('Iwe 前上下文', idx, idx.lastIndexOf('atLibrary',lp), 600, 100);
