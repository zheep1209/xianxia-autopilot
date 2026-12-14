'use strict';
// 只读：精确定位 (1) 五行相克相生表 (2) counter 变化 (3) quest cycle 结算函数 (4) 战斗历练领地映射
const fs = require('fs');
const OLD = { main: fs.readFileSync('index-iA9QraQh.js','utf8'), chores: fs.readFileSync('island-chores-DTS3amrE.js','utf8') };
const NEW = { main: fs.readFileSync('index-BLs62wmU.js','utf8'), chores: fs.readFileSync('island-chores-D7IPcKmW.js','utf8') };

function around(s, idx, before, after){ return s.slice(Math.max(0,idx-before), idx+after).replace(/\n/g,' '); }
function allHits(s, kw, max=20){
  const out=[]; let i=s.indexOf(kw);
  while(i!==-1 && out.length<max){ out.push({idx:i, txt:around(s,i,80,160)}); i=s.indexOf(kw,i+1); }
  return out;
}

for (const [tag, bundle] of [['OLD',OLD],['NEW',NEW]]) {
  console.log(`\n\n========================== ${tag} ==========================`);
  // 1) 五行表完整定义（相克 nt/rt + 相生）
  const idx = bundle.chores.indexOf('wood:`fire`');
  console.log(`\n[五行表 @${idx}]\n`, around(bundle.chores, idx, 180, 220));

  // 2) counter 全部出现
  console.log(`\n[counter 全部出现]`);
  for (const h of allHits(bundle.chores,'counter',20)) console.log(`  @${h.idx}: ${h.txt}`);

  // 3) quest cycle 结算函数：Ll(OLD)/Bl(NEW) 定义
  const fnName = tag==='OLD' ? 'function Ll(' : 'function Bl(';
  const fi = bundle.chores.indexOf(fnName);
  console.log(`\n[${fnName} @${fi}]\n`, fi>=0 ? around(bundle.chores, fi, 0, 500) : '(未找到)');

  // 4) deferredQuestCycles 全部
  console.log(`\n[deferredQuestCycles]`);
  for (const h of allHits(bundle.chores,'deferredQuestCycles',6)) console.log(`  @${h.idx}: ${h.txt}`);
}

// 5) 战斗历练领地映射：从 fight_metal_6 定义往前找领地 id 数组
console.log(`\n\n###### 战斗历练定义区 NEW @315930 前后 ######`);
console.log(around(NEW.chores, 315930, 600, 1400));
