'use strict';
const fs = require('fs');
const main = fs.readFileSync(__dirname + '/../index-BLs62wmU.js', 'utf8');
const chores = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js', 'utf8');
function show(label, src, re, limit=8) {
  console.log('\n===== '+label+' =====');
  let m,n=0; re.lastIndex=0;
  while((m=re.exec(src))&&n++<limit){const i=m.index;console.log(`@${i}: ...${src.slice(Math.max(0,i-200),i+240).replace(/\n/g,' ')}...`)}
}
// 1) 猎令/委托 跨天重置逻辑
show('bounties 重置 (chores)', chores, /bounties\s*[:=]/g, 10);
show('bounties day 判定 (chores)', chores, /bounties\?\.day|bounties\.day/g, 8);
show('orders 重置 (chores)', chores, /quests[^;]{0,40}orders|orders\s*[:=]\s*\{[^}]{0,60}day/g, 8);
show('bossRewards 重置 (chores)', chores, /bossRewards/g, 6);
show('订单交付 town_deliver (main)', main, /town_deliver|quest_deliver|order_deliver|`order`/g, 8);
show('orders ids 生成 (chores)', chores, /ordersPerDay|order:|`order:`/g, 6);
