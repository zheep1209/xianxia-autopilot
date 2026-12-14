'use strict';
// =============================================================================
// live_focus.js — 运行时「执行焦点」实时快照写入器
// -----------------------------------------------------------------------------
// 背景：控制台的 overview.json 由独立进程每 30s 拉一次；任务运行中 refreshOverview
// 还会直接 return（避免第二个游戏连接互踢），所以焦点最长 30s 才动一次。
// 这里让【运行中的任务脚本自己】（它本来就持有唯一游戏连接）在每次收到存档帧时
// 顺手把焦点写成本地文件 _logs/live_focus.json；控制台只读文件，不新建连接。
// → 焦点刷新压到亚秒级，且绝不会造成两处登录互踢。
// =============================================================================
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '_logs', 'live_focus.json');
const MIN_INTERVAL = 250; // 存档推送节流，最多 4 次/秒，够实时且不狂写盘

let lastWrite = 0;
let lastSig = '';

// 工作名映射（与 status_snapshot.js 一致）：从 island-chores 包正则抽中文名
let WORK_CN = null;
function workNames() {
  if (WORK_CN) return WORK_CN;
  WORK_CN = {};
  try {
    const src = fs.readFileSync(path.join(__dirname, '..', 'island-chores-D7IPcKmW.js'), 'utf8');
    const re = /\{id:`([a-z][a-z0-9_]{1,40})`,name:`([^`]{1,24})`/g;
    let m;
    while ((m = re.exec(src))) if (/[\u4e00-\u9fa5]/.test(m[2]) && !WORK_CN[m[1]]) WORK_CN[m[1]] = m[2];
  } catch (e) {}
  return WORK_CN;
}
function workName(id) { return id ? (workNames()[id] || id) : ''; }

/** 把运行时焦点写入快照（同内容/过密则跳过）。force=true 时强制刷 ts（保 TTL 新鲜）。 */
function writeFocus(data, force) {
  const now = Date.now();
  const sig = JSON.stringify(data);
  // 内容没变且非强制时，只节流刷 ts，避免工作不变时狂写盘
  if (sig === lastSig && !force) {
    if (now - lastWrite < 1000) return;
  }
  if (!force && now - lastWrite < MIN_INTERVAL) return;
  lastSig = sig;
  lastWrite = now;
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify({ ...data, ts: now }));
  } catch (e) {}
}

/** 标记当前任务已结束（控制台据此回退到 overview 数据源） */
function clearFocus() {
  lastSig = '';
  try { fs.writeFileSync(FILE, JSON.stringify({ live: false, ts: Date.now() })); } catch (e) {}
}

/** 由 game_client 调用的存档→焦点提取（纯数据，不碰连接） */
function focusFromSave(save, now) {
  const s = save || {};
  const t = s.task;
  const med = s.meditation || {};
  const meditating = !t && med.since > 0 && !!med.placeId;
  // 工作显示：优先当前 task，其次吐纳，最后空闲
  let work = '空闲';
  if (t) {
    const done = t.completed ?? t.cycles ?? 0;
    const qty = t.quantity == null ? '∞' : t.quantity;
    work = `${t.workId} ${done}/${qty}`;
  } else if (meditating) {
    work = `🧘 吐纳中 ${med.rate ?? 0}/h`;
  }
  // 绑定周常：task.questId 指向 weekly.entries 里的一条，取它实时 progress/target
  // （overview.json 在任务运行期被冻结，必须靠任务脚本自己的存档帧来读实时值）
  const rawWeekly = s.quests?.weekly?.entries || [];
  const bq = t?.questId ? rawWeekly.find(e => e.id === t.questId) : null;
  const boundQuest = bq ? {
    name: workName(bq.workId || t.workId || ''),
    p: bq.progress ?? 0,
    t: bq.target ?? 0,
    done: !!bq.rewarded || (bq.progress ?? 0) >= (bq.target ?? 1e9),
    rewarded: !!bq.rewarded,
  } : null;
  return {
    live: true,
    work,
    workId: t ? t.workId : '',
    workName: t ? workName(t.workId) : '',
    completed: t ? (t.completed ?? t.cycles ?? 0) : 0,
    quantity: t ? (t.quantity == null ? null : t.quantity) : null,
    pos: `${s.motion?.x ?? ''},${s.motion?.y ?? ''}`,
    boundQuest,
  };
}

module.exports = { writeFocus, clearFocus, focusFromSave, FILE };
