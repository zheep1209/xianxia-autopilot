'use strict';
// 只读：定位 quest_start→questKind 转换、进度累加函数 Il/zl、法术选择
const fs = require('fs');
const NEW = { main: fs.readFileSync('index-BLs62wmU.js','utf8'), chores: fs.readFileSync('island-chores-D7IPcKmW.js','utf8') };
function around(s, idx, b, a){ return s.slice(Math.max(0,idx-b), idx+a).replace(/\n/g,' '); }
function show(s, kw, max, b, a){
  let i=s.indexOf(kw), n=0;
  while(i!==-1 && n<max){ console.log(`  @${i}: ${around(s,i,b,a)}`); i=s.indexOf(kw,i+1); n++; }
  if(n===0) console.log('  (无)');
}

console.log('=== tz(questId) 历练→工作 转换 NEW.chores @746133 ===');
console.log(around(NEW.chores, 746133, 0, 900));

console.log('\n=== 函数 zl (进度判定) NEW.chores ===');
const zi = NEW.chores.indexOf('function zl(');
console.log(around(NEW.chores, zi, 0, 700));

console.log('\n=== quests.daily 进度累加 search questKind ===');
show(NEW.chores, 'questKind', 5, 150, 250);

console.log('\n=== 法术选择 spell= / plan.spell ===');
show(NEW.chores, 'spell:', 5, 100, 180);
show(NEW.main, 'spell:', 3, 100, 180);

console.log('\n=== 法术相克选择：skillElement / targetElement ===');
show(NEW.chores, 'skillElement', 4, 120, 220);
