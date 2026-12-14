// 最后补两块：品质倍率 du、本境修为容量 capacity、服丹扣额度实现
const fs = require('fs');
const dir = __dirname + '/../../../';
const m = fs.readFileSync(dir + 'index-BLs62wmU.js', 'utf8');
const s = fs.readFileSync(dir + 'island-chores-D7IPcKmW.js', 'utf8');
function show(label, src, kw, before, after, max) {
  let p = 0, n = 0;
  while ((p = src.indexOf(kw, p)) >= 0 && n < max) {
    console.log(`\n--- [${label}] ${kw} @${p} ---\n` + src.slice(Math.max(0, p - before), p + after));
    p += kw.length; n++;
  }
}
// 品质倍率 du 在主包的定义（形如 du=[...] 或 ,du=[...]）
show('main', m, 'du=[', 60, 260, 3);
show('main', m, '品质倍率', 120, 400, 2);
// capacity 本境可存修为上限
show('chores', s, 'capacity:', 120, 240, 6);
show('chores', s, 'function df(', 40, 700, 2);
// 服丹扣额度 halfUnits 的消耗点（consume 处理）
show('main', m, 'halfUnits-', 200, 300, 3);
show('main', m, 'halfUnits+=', 200, 300, 3);
