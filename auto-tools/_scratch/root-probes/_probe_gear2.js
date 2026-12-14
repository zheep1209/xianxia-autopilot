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
// equip/unequip 完整校验
show('equip/unequip 校验', idx, idx.indexOf('(e.c===`equip`||e.c===`unequip`)'), 60, 500);
show('equip/consume 校验', idx, idx.indexOf('(e.c===`equip`||e.c===`consume`)'), 60, 400);
// 强化命令
for(const kw of ['gear_enhance','enhance','reinforce','fortify','strengthen','gear_forge','forge']){
  const p = idx.indexOf('`'+kw+'`');
  if(p>=0) show('cmd '+kw, idx, p, 80, 260);
}
// 移动命令
for(const kw of ['move','travel','goto','walk','waypoint','navigate']){
  let p = idx.indexOf('c===`'+kw+'`');
  if(p<0) p = idx.indexOf('c:`'+kw+'`');
  if(p>=0) show('cmd '+kw, idx, p, 80, 300);
}
// 舆图移动按钮附近
show('舆图前往', idx, idx.indexOf('舆图'), 100, 200);
