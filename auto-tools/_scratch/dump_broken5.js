'use strict';
// 只读：zT/RT（相克表）定义 + Vy 参数 n 是什么，彻底确认 broken 触发条件
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
for(const name of ['zT','RT']){
  const re=new RegExp('(?:var |,)'+name+'=\\{[^}]*\\}','g');
  let m;
  while((m=re.exec(ch))) console.log(`${name} @${m.index}: ${m[0]}`);
}
// Vy(n,...) 的 n 来自 Hy 第3参，回溯调用处 Ry(...)
console.log('\n===== Hy 调用处 =====');
let m; const re=/Hy\(/g; let c=0;
while((m=re.exec(ch))&&c<6){ console.log(`@${m.index}: ...${ch.slice(m.index-120,m.index+200)}...`); c++; }
