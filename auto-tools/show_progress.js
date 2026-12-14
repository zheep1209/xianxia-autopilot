'use strict';
// =============================================================================
// show_progress.js — 进度查看（只读本地缓存，零游戏连接）
// -----------------------------------------------------------------------------
// 直接从 _logs/overview.json 读状态并格式化成带进度条的文本。
// 关键：不连游戏、不下发任何命令——挂机脚本正持有游戏连接时再开连接会
//       把挂机踢下线（code=replaced），所以这里一律走 30 秒一次的状态快照缓存。
// 用法：
//   node show_progress.js            # 命令行打印
//   launcher.js 通过 formatProgress() 复用，供网页「📈 查看进度」按钮显示到日志区
// =============================================================================
const fs = require('fs');
const path = require('path');

const OV = path.join(__dirname, '_logs', 'overview.json');

function load() {
  try { return JSON.parse(fs.readFileSync(OV, 'utf8')); }
  catch (e) { return null; }
}

// 等宽进度条（日志 pre 里显示）
function bar(p, t, w) {
  w = w || 24;
  if (t == null) return '[∞ 无限兜底]';
  const pct = t > 0 ? Math.min(1, Math.max(0, p / t)) : 0;
  const n = Math.round(pct * w);
  return '[' + '█'.repeat(n) + '░'.repeat(w - n) + '] ' + Math.round(pct * 100) + '%';
}

function fmt(o) {
  if (!o) return '（暂无状态快照，先点一次「刷新状态」或等 30 秒自动刷新）';
  const L = [];
  L.push('===== 实时进度 · ' + o.updated + ' =====');
  L.push('境界: ' + o.realm + '  修为: ' + Number(o.cultivation).toFixed(2) +
    '  灵石: ' + o.stones + '  丹药额度剩: ' + o.quotaLeft + ' 份');
  L.push('位置: ' + o.pos + '  功法: ' + o.technique + ' ' + o.meditateRate + '/h @' + o.medPlace);

  const td = o.taskDetail;
  L.push('\n【当前工作】' + o.task);
  if (td) {
    // 队列批次计数 vs 周常进度是两套独立体系，分开显示，别让人误读成周常完成度
    L.push('  队列·本批 ' + td.workName + ': ' + td.completed + '/' +
      (td.quantity == null ? '∞' : td.quantity) + '  ' + bar(td.completed, td.quantity, 20));
    if (td.boundQuest) L.push('  绑定周常 ' + td.workName + ': ' + td.boundQuest.p + '/' +
      td.boundQuest.t + '  ' + bar(td.boundQuest.p, td.boundQuest.t, 20) +
      (td.boundQuest.rewarded ? '  已领' : (td.boundQuest.done ? '  可领奖' : '')));
    if (td.nextWorkName) L.push('  下一项: ' + td.nextWorkName + ' (' + td.nextWorkId + ')');
  }

  for (const [label, arr] of [['每日历练', o.daily], ['周常任务', o.weekly]]) {
    L.push('\n【' + label + '】');
    if (!arr || !arr.length) { L.push('  无'); continue; }
    for (const e of arr)
      L.push('  ' + (e.done ? '✓' : ' ') + ' ' + e.name + ' ' + e.p + '/' + e.t +
        '  ' + bar(e.p, e.t, 16) + (e.done ? '  已领奖' : ''));
  }

  const bs = o.bounties || [];
  L.push('\n【今日猎令】' + (o.bountyIsToday ? '' : ' (昨日残留)'));
  if (!bs.length) L.push('  无');
  for (const e of bs)
    L.push('  ' + (e.done ? '✓' : ' ') + ' ' + e.name + ' ' + e.p + '/' + e.t +
      '  ' + bar(e.p, e.t, 16) + (e.done ? '  已领' : ''));

  L.push('\n【百艺等级】');
  const lv = o.baiyiLevels || [];
  if (!lv.length) L.push('  无');
  for (const b of lv)
    L.push('  ' + b.name + ' Lv' + b.lv + '  ' + b.cur + '/' + b.need +
      '  ' + bar(b.cur, b.need, 14));

  L.push('\n（只读快照，未连游戏、未下发任何命令；每 30 秒自动刷新）');
  return L.join('\n');
}

module.exports = { formatProgress: fmt, load, bar };

if (require.main === module) console.log(fmt(load()));
