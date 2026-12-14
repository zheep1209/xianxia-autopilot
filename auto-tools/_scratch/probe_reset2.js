'use strict';
const fs = require('fs');
const main = fs.readFileSync(__dirname + '/../index-BLs62wmU.js', 'utf8');
const chores = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js', 'utf8');
function show(label, src, re, limit=8) {
  console.log('\n===== '+label+' =====');
  let m,n=0; re.lastIndex=0;
  while((m=re.exec(src))&&n++<limit){const i=m.index;console.log(`@${i}: ...${src.slice(Math.max(0,i-220),i+260).replace(/\n/g,' ')}...`)}
}
// M 函数定义（猎令 day 判定）
show('function M( chores', chores, /function M\(/g, 5);
show('M= (chores 短名)', chores, /\bM=\(/g, 5);
// I_ 调用点（猎令惰性重置）
show('I_( 调用', chores, /I_\(/g, 10);
// town_deliver 客户端构造（委托交付）
show('town_deliver 构造 main', main, /c:`town_deliver`/g, 8);
// 订单数据 town 帧
show('orders 数据 chores', chores, /orderId|quests\.orders/g, 6);
