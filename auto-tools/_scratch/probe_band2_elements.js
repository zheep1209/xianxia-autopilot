'use strict';
// 只读：dump band2 领地的完整定义 + 每种怪 kind 的五行属性，找"打得动又能相克"的领地
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');

// 领地定义区 499800-502000，按 id 切块打印
const seg = ch.slice(499800, 502000);
console.log('===== band2 领地完整定义原文 =====');
for (const id of ['t_canyon','t_wolf_heath','t_forest_deep','t_bandit_camp','t_stone_plain','t_marsh_edge','t_highlands','t_red_hills']) {
  const i = seg.indexOf('id:`'+id+'`');
  if (i<0) { console.log(id+' 未找到'); continue; }
  const start = seg.lastIndexOf('G({', i);
  // 找匹配的 kinds:[...]
  const k = seg.indexOf('kinds:[', i);
  let end = k;
  if (k>=0) { const close = seg.indexOf(']', k); end = close+1; }
  console.log('\n--- '+id+' @'+(499800+start)+' ---');
  console.log(seg.slice(start, Math.min(end, start+600)).replace(/\n/g,' '));
}

// 全局：kind -> element 映射（fight_xxx 命名 + element 字段）
console.log('\n===== fight kind → element（从定义抽）=====');
const emap = {};
for (const m of ch.matchAll(/id:`(fight_[\w]+)`[^}]{0,300}?element:`(metal|wood|water|fire|earth)`/g)) {
  emap[m[1]] = m[2];
}
for (const m of ch.matchAll(/element:`(metal|wood|water|fire|earth)`[^}]{0,200}?id:`(fight_[\w]+)`/g)) {
  if(!emap[m[2]]) emap[m[2]] = m[1];
}
for (const [k,v] of Object.entries(emap)) console.log(`${k}: ${v}`);
console.log('共 '+Object.keys(emap).length+' 种');
