'use strict';
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');

// 1) 所有怪定义：抓 W({id:'xxx',...element:'yyy',...band:N}) —— 只取一段范围内
const beastRe = /W\(\{id:`([a-z0-9_]+)`,name:`[^`]*`,(?:(?!\}\)).)*?element:`([a-z]+)`(?:(?!\}\)).)*?band:(\d+)/g;
const beasts = new Map(); let m;
while ((m = beastRe.exec(ch))) beasts.set(m[1], { element:m[2], band:+m[3] });
console.log('=== 木系怪(全部档位) ===');
for (const [id,b] of beasts) if (b.element==='wood') console.log(`  ${id} band=${b.band}`);

// 2) 领地表 HA：抓 G({id:'t_xxx',...,band:N,kinds:[{kind:'k',count:n},...]})
const terrRe = /G\(\{id:`(t_[a-z0-9_]+)`,name:`[^`]*`,x:[^,]+,y:[^,]+,rx:[^,]+,ry:[^,]+,band:(\d+),kinds:\[(.*?)\]/g;
console.log('\n=== band>=2 且含木系怪的领地 ===');
while ((m = terrRe.exec(ch))) {
  const band = +m[2], kindsStr = m[3];
  const kIds = [...kindsStr.matchAll(/kind:`([a-z0-9_]+)`/g)].map(x=>x[1]);
  const wood = kIds.filter(k => beasts.get(k)?.element==='wood');
  if (band>=2 && wood.length) console.log(`  ${m[1]} band=${band} 木系怪=[${wood.join(',')}] 全部=[${kIds.join(',')}]`);
}

// 3) 全部 band>=2 领地速览
console.log('\n=== 全部 band>=2 领地 ===');
while ((m = terrRe.exec(ch))) {
  if (+m[2]<2) continue;
  const kIds = [...m[3].matchAll(/kind:`([a-z0-9_]+)`/g)].map(x=>x[1]);
  const els = kIds.map(k=>`${k}:${beasts.get(k)?.element||'?'}`).join(' ');
  console.log(`  ${m[1]} band=${m[2]} ${els}`);
}
