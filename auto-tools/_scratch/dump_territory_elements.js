'use strict';
// 只读：提取 ①所有领地(id/name/band/kinds) ②妖兽 kind→element 属性表，用于 element/broken 令选领地
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');

console.log('===== 所有领地定义 =====');
const terr = [];
const re = /G\(\{id:`(t_\w+)`,name:`([^`]+)`,x:(-?\d+),y:(-?\d+),rx:(\d+),ry:(\d+),band:(\d+),kinds:\[([^\]]*)\]/g;
let m;
while ((m = re.exec(ch))) {
  const kinds = [...m[7].matchAll(/kind:`([\w]+)`/g)].map(x=>x[1]);
  terr.push({id:m[1], name:m[2], band:+m[6], kinds});
}
for (const t of terr) console.log(`${t.id}  ${t.name}  band${t.band}  kinds=[${t.kinds.join(',')}]`);
console.log(`共 ${terr.length} 个领地`);

console.log('\n===== 妖兽 kind → element =====');
// 怪定义常见形态：xxx:{name:`..`,element:`water`,...} 或 element:`water` 紧邻 kind id
// 先抓 fight_<element> 命名（自带属性）
const fmap = {};
for (const mm of ch.matchAll(/fight_(metal|wood|water|fire|earth)(?:_\d+|_z\d+)?/g)) { /* 命名即属性 */ }
// 抓所有带 element 字段的定义块：名:`xxx` ... element:`yyy`（窗口 200 字）
const emap = {};
const ere = /\{[^{}]{0,120}?element:`(metal|wood|water|fire|earth)`[^{}]{0,120}?\}/g;
// 更靠谱：找 `id:`xxx`...element:`yyy`` 同块
for (const kind of new Set(terr.flatMap(t=>t.kinds))) {
  const idx = ch.indexOf('`'+kind+'`');
  if (idx < 0) continue;
  const win = ch.slice(idx, idx+400);
  const em = win.match(/element:`(metal|wood|water|fire|earth)`/);
  if (em) emap[kind] = em[1];
}
for (const [k,v] of Object.entries(emap)) console.log(`${k}: ${v}`);

console.log('\n===== 领地→可直接打的妖兽属性（fight_* 命名 + 已知怪）=====');
for (const t of terr) {
  const els = new Set();
  for (const k of t.kinds) {
    const fm = k.match(/^fight_(metal|wood|water|fire|earth)/);
    if (fm) els.add(fm[1]);
    if (emap[k]) els.add(emap[k]);
  }
  console.log(`${t.id}(${t.name}) band${t.band}: ${[...els].join(',') || '?'}`);
}
