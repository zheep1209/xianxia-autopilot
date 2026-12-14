'use strict';
// 只读：从所有 island/chore bundle 里暴力搜 element:`xxx` 附近的怪 kind 定义，建 kind->element 表
const fs = require('fs');
const files = fs.readdirSync('.').filter(f=>/^(island|.*chore).*\.js$/.test(f));
console.log('扫描文件:', files.join(', '));
const emap = {};
const seen = new Set();
for (const f of files) {
  const ch = fs.readFileSync(f,'utf8');
  // 匹配 kind:`xxx` ... element:`yyy`（500 字窗口内，先后都收）
  for (const m of ch.matchAll(/kind:`([\w]+)`/g)) {
    const k = m[1];
    if (seen.has(k+':'+f)) continue;
    seen.add(k+':'+f);
    const win = ch.slice(Math.max(0,m.index-150), m.index+250);
    const em = win.match(/element:`(metal|wood|water|fire|earth)`/);
    if (em) { if (!emap[k]) emap[k]=new Set(); emap[k].add(em[1]); }
  }
  // 反过来 element:`yyy` 后面 250 字找 kind
  for (const m of ch.matchAll(/element:`(metal|wood|water|fire|earth)`/g)) {
    const win = ch.slice(m.index, m.index+350);
    const km = win.match(/kind:`([\w]+)`/);
    if (km) { if (!emap[km[1]]) emap[km[1]]=new Set(); emap[km[1]].add(m[1]); }
  }
}
console.log('\n===== kind → element =====');
for (const [k,v] of Object.entries(emap)) console.log(`${k}: ${[...v].join('/')}`);

// 领地 -> kinds -> 属性集合
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
const terr=[];
const re=/G\(\{id:`(t_\w+)`,name:`([^`]+)`,[^`]*?,band:(\d+),kinds:\[([^\]]*)\]/g;
let m;
while((m=re.exec(ch))){
  const kinds=[...m[4].matchAll(/kind:`([\w]+)`/g)].map(x=>x[1]);
  terr.push({id:m[1],name:m[2],band:+m[3],kinds});
}
console.log('\n===== 领地 → 五行属性（来自怪 kind）=====');
for(const t of terr){
  const els=new Set();
  for(const k of t.kinds){
    const fm=k.match(/^fight_(metal|wood|water|fire|earth)(?:_\d+)?/);
    if(fm) els.add(fm[1]);
    if(emap[k]) for(const e of emap[k]) els.add(e);
  }
  console.log(`${t.id}(${t.name}) band${t.band}: ${[...els].join(',')||'?'}`);
}
