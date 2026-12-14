'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');

function hits(src, label, re, max){
  console.log('\n===== '+label+' =====');
  let m,n=0; while((m=re.exec(src)) && n<max){
    console.log(`[${m.index}] `+src.slice(Math.max(0,m.index-120),m.index+260).replace(/\n/g,' '));
    n++;
  } if(!n) console.log('(none)');
}
// 命令白名单里的 gear 相关校验
hits(idx,'协议 c=== 校验', /e\.c===`(equip|unequip|wear|unwear|gear_[a-z]+|reinforce|identify|appraise|reforge|wash|attune|smelt|repair|salvage|loadout[a-z_]*)`/g, 40);
// UI onClick 里的命令
hits(idx,'UI 下发的 c: 命令', /c:`(equip|unequip|wear|unwear|gear_[a-z]+|reinforce|identify|appraise|reforge|wash|attune|smelt|repair|salvage|loadout[a-z_]*)`/g, 40);
// chores 里的命令定义
hits(chores,'chores 协议', /c===`(equip|unequip|wear|unwear|gear_[a-z]+|reinforce|identify|appraise|reforge|wash|attune|smelt|repair|salvage|loadout[a-z_]*)`/g, 40);
