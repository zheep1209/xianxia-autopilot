// 验证：服丹 mf() 全貌、成丹率 Nh、晋阶丹 sf/uw、升层 realm_advance 处理
const fs = require('fs');
const dir = __dirname + '/../../../';
const s = fs.readFileSync(dir + 'island-chores-D7IPcKmW.js', 'utf8');
const m = fs.readFileSync(dir + 'index-BLs62wmU.js', 'utf8');
function show(label, src, kw, before, after, max) {
  let p = 0, n = 0;
  while ((p = src.indexOf(kw, p)) >= 0 && n < max) {
    console.log(`\n--- [${label}] ${kw} @${p} ---\n` + src.slice(Math.max(0, p - before), p + after));
    p += kw.length; n++;
  }
}
show('chores', s, 'function mf(e,t,n,r=', 30, 900, 1);   // 服丹数量计算
show('chores', s, 'Nh={', 30, 500, 2);                    // 成丹率配置
show('chores', s, 'function sf(e,t)', 20, 400, 1);       // 晋阶丹需求
show('chores', s, 'function uw(e,t,n,r)', 20, 400, 1);   // 已有晋阶丹效力
show('main', m, 'c:`realm_advance`', 250, 350, 3);       // 升层命令构造
show('chores', s, 'realm_advance', 300, 500, 4);         // 升层处理
