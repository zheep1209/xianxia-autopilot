// 估算：各采集技能从当前等级到 60 级需要多少纯工作时间
// 规则来自 island-chores 包：
//   - 升级经验：1→2 级 100，之后每级 ×1.12（99 级后另算，这里用不到）
//   - 速度 = 1 + 技能等级高于工作要求的部分 × 0.5% + 工具加成
//   - 每完成一次采集：固定耗时 durationMs，固定经验 xp
// 工具加成：青铜 10%（1 级可装），铁 20%（15 级），玄铁 30%（30 级），紫金 40%（45 级），庚金 50%（60 级）
// 这里按「买对应档工具」和「只用青铜」两种口径算

const WORK = {
  mining: [
    { lv: 1,  dur: 3000, xp: 3 },  // 白锡矿，1 级可挖，经验最高的 1 级矿
    { lv: 15, dur: 3600, xp: 5 },  // 精铁矿
    { lv: 30, dur: 4200, xp: 9 },  // 玄铁矿
    { lv: 45, dur: 4800, xp: 14 }, // 紫金矿
    { lv: 60, dur: 5400, xp: 20 }, // 庚金矿
  ],
  herbalism: [
    { lv: 1,  dur: 3000, xp: 2 },  // 灵草
    { lv: 15, dur: 3600, xp: 5 },  // 云花
    { lv: 30, dur: 4200, xp: 9 },  // 赤芝
    { lv: 45, dur: 4800, xp: 14 }, // 九叶参
    { lv: 60, dur: 5400, xp: 20 }, // 雪莲
  ],
};

function xpNeed(lv) { // 从 lv 升到 lv+1 所需经验
  let need = 100;
  for (let i = 1; i < lv; i++) need = Math.ceil(need * 1.12);
  return need;
}
function xpCum(lv) { // 到 lv 级（含）的累计经验
  let c = 0;
  for (let i = 1; i < lv; i++) c += xpNeed(i);
  return c;
}
// 当前累计经验（来自 _logs/save_probe.json）
const cur = { mining: 1211, herbalism: 21141, woodcutting: 5107 };
function lvOf(exp) { let lv = 1, c = 0; for (;;) { const n = xpNeed(lv); if (exp < c + n) return lv; c += n; lv++; } }

// toolBonusAt(lv, buy): buy=true 表示到对应档位就买该档工具
function toolBonus(lv, buy) {
  if (!buy) return 0.10;
  if (lv >= 60) return 0.50;
  if (lv >= 45) return 0.40;
  if (lv >= 30) return 0.30;
  if (lv >= 15) return 0.20;
  return 0.10;
}
function rateXpPerHour(skill, lv, buy) {
  const w = [...WORK[skill]].reverse().find(x => x.lv <= lv);
  const bonus = (lv - w.lv) * 0.005 + toolBonus(lv, buy);
  const speed = 1 + bonus;
  const secPerAction = w.dur / speed;
  const xpHour = w.xp / secPerAction * 3600;
  return { w, xpHour, secPerAction };
}
function timeTo(skill, startExp, targetLv, buy) {
  let exp = startExp, lv = lvOf(exp), tHours = 0;
  while (lv < targetLv) {
    const { xpHour } = rateXpPerHour(skill, lv, buy);
    const need = xpCum(lv + 1) - xpCum(lv) - (exp - xpCum(lv));
    // 本段剩余经验 = 下一级门槛要求 - 当前级内已得
    const remain = xpCum(lv + 1) - exp;
    tHours += remain / xpHour;
    exp = xpCum(lv + 1);
    lv++;
  }
  return tHours;
}

for (const skill of ['mining', 'herbalism']) {
  const lv0 = lvOf(cur[skill]);
  console.log(`\n===== ${skill}  当前 Lv${lv0}  累计经验 ${cur[skill]}`);
  for (const buy of [false, true]) {
    console.log(`  口径: ${buy ? '到档就买该档工具' : '只用青铜(+10%)'}`);
    for (const target of [15, 30, 45, 60]) {
      if (target <= lv0) continue;
      const h = timeTo(skill, cur[skill], target, buy);
      console.log(`    → Lv${target}: ${h.toFixed(1)} 小时纯采集（不含赶路/存仓）  经验差 ${xpCum(target) - cur[skill]}`);
    }
  }
}
console.log('\n===== 各级经验门槛(累计)');
for (const l of [15, 30, 45, 60, 70]) console.log(` Lv${l}: ${xpCum(l).toLocaleString()}`);
