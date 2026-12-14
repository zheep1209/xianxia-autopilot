'use strict';
// 只读：挖 S.broken（相克令入账标记）的触发条件——是相克属性？破甲技能？还是概率？
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
const show = (re, label, max=12) => {
  console.log('\n===== '+label+' =====');
  let n=0, m;
  while((m=re.exec(ch)) && n<max){
    console.log(`@${m.index}: ...${ch.slice(Math.max(0,m.index-180), m.index+220).replace(/\n/g,' ')}...`);
    n++;
  }
  console.log(`(共显示 ${n} 处)`);
};
// broken 赋值/计算
show(/broken\s*[:=]/g, 'broken 赋值');
// 相克表 nt/rt 附近（之前定位 chores @9842 是相对偏移，这里全局搜 it=[ 五行数组）
show(/nt=\{wood:/g, '相克表 nt');
show(/it=\[`metal`/g, '五行数组 it');
// broken 与 element 同现（战斗结算）
show(/broken:.{0,40}element|element:.{0,40}broken/g, 'broken+element 同现');
