'use strict';
const fs = require('fs');
const chores = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js', 'utf8');
function show(label, re, limit=8) {
  console.log('\n===== '+label+' =====');
  let m,n=0; re.lastIndex=0;
  while((m=re.exec(chores))&&n++<limit){const i=m.index;console.log(`@${i}: ...${chores.slice(Math.max(0,i-240),i+300).replace(/\n/g,' ')}...`)}
}
show('orders ids 生成', /orders:\{[^}]{0,120}|`order:\$\{|ordersPerDay/g, 8);
show('quests.orders 赋值', /quests[^;]{0,30}orders|orders\s*=\s*\{[^}]{0,80}day/g, 8);
show('Lm( orders day', /Lm\([^)]*orders|orders\?\.day|orders\.day/g, 8);
show('dl( 函数', /function dl\(|dl=\(/g, 5);
