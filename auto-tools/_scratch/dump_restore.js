'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 恢复类丹药字段: 定义里带 health: 数值的对象。找所有 "health:" 出现处附近是否像物品定义
const re = /health:/g;
let m, shown = 0;
while ((m = re.exec(s)) !== null && shown < 25) {
  const seg = s.slice(Math.max(0, m.index - 120), m.index + 160);
  if (/itemId|realmId|quality|pill|restor|health:/.test(seg) && /\d/.test(seg.slice(m.index - m.index))) {
    console.log('@' + m.index + ': ' + seg.replace(/\n/g, ' '));
    shown++;
  }
  // 这里 m.index-m.index=0 无意义, 简化为全部打印前若干
}
console.log('\n=== 含 id= 且 health 的大对象 ===');
// 找 "var id={" 之类, 恢复类字典
for (const pat of [/var id=\{/, /id=\{[^{]{0,80}health/, /restorations:id/]) {
  const mm = re.exec !== null ? s.search(pat) : -1;
  console.log(String(pat) + ' -> ' + mm);
  if (mm >= 0) console.log(s.slice(Math.max(0, mm - 100), mm + 500).replace(/\n/g,' '));
}
