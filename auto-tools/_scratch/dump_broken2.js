'use strict';
// 只读：定位战斗结算里 broken 标记(_)的赋值条件——相克技能？破防？概率？
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
const s = ch.slice(219850, 220750);
console.log('===== Hy 函数完整体 (219850-220750) =====');
console.log(s);
console.log('\n===== _=!0 全局搜索 =====');
let m; const re=/_=!0/g; let n=0;
while((m=re.exec(ch)) && n<20){
  if (m.index>219000 && m.index<221500) console.log(`@${m.index}: ...${ch.slice(m.index-260,m.index+180)}...`);
  n++;
}
