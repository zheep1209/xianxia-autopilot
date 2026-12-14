'use strict';
// 只读：彻底搞清楚 broken(相克)令的入账判定 + 各领地 band 与五行属性，回答"炼气4-6层领地打不过怎么办"
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');

function dump(re,label,max=6,pre=200,post=500){
  console.log('\n===== '+label+' =====');
  let m,n=0;
  while((m=re.exec(ch))&&n<max){ console.log(`@${m.index}: ...${ch.slice(Math.max(0,m.index-pre),m.index+post).replace(/\n/g,' ')}...`); n++; }
  if(!n) console.log('(无)');
}

// 1) H_ 入账判定函数（之前定位在 chores @180199/@180435）
dump(/function H_\(/g,'H_ 入账判定函数',4,100,700);
dump(/H_=\(/g,'H_= 赋值',4,100,500);

// 2) 所有领地定义：id/name/band/kinds
console.log('\n===== 全部领地 id/name/band =====');
let m; const tre=/id:`(t_\w+)`,name:`([^`]+)`[^}]{0,200}?band:(\d+)/g;
while((m=tre.exec(ch))) console.log(`${m[1]} ${m[2]} band${m[3]} @${m.index}`);

// 3) RT/zT/BT/VT 相克链
dump(/BT=\{wood:/g,'BT 表',2,50,200);
console.log('\nzT @302943:', ch.slice(302900,303200));
