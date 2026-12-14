'use strict';
// =============================================================================
// material_engine.js — 通用全物品材料反推 + 执行引擎
// -----------------------------------------------------------------------------
// 目标：无论任务是「采集 / 制作 / 战斗」哪一种，都能自动完成。
//   · 采集类 → 直接下发对应采集工作（自动检测当前境界最高级）
//   · 制作类 → 给定目标物品 + 数量，反推完整合成树：
//        目标物品 ← 直接原料 ← 中间产物 ← 基础材料
//       扣掉现有库存 → 只采真正缺的基础材料 → 回仓
//       → 按依赖拓扑顺序制作中间产物 → 下发目标
//   · 战斗类 → 映射地域狩猎工作（由调用方处理）
//
// 数据来源：recipe_data.json（131 个工作：105 配方 + 26 采集）、
//           item_names.json（物品中文名），均由 _extract_recipes.js 从客户端提取。
//
// 关键机制（auto_pill.js 真跑实证）：
//   服务端制作工作是「自己从仓库领料、加工、回仓」。
//   所以我们只需保证仓库里有足够的基础材料 + 中间产物，服务端会逐级消耗。
//   采集/制作产出都落 carried，下一步制作前必须 deposit 回仓。
// =============================================================================
const fs = require('fs');
const path = require('path');

const WORKS = JSON.parse(fs.readFileSync(path.join(__dirname, 'recipe_data.json'), 'utf8'));
const ITEM_NAMES = JSON.parse(fs.readFileSync(path.join(__dirname, 'item_names.json'), 'utf8'));

// 品质/取整缓冲：采集量放大系数，默认 1（精确量 + 服务端报错兜底补料）。
const BUFFER = Number(process.env.BAIYI_MATERIAL_BUFFER || 1);

// 基础品质概率（图鉴 codex/game-codex.json:2794，非"至少"、无保底）：
// 普通 97.358333% / 罕见 2.3% / 稀有 0.316667% / 史诗 0.023333% / 传说 0.001667%。
// 采集一次"恰好普通"的概率 = COMMON_RATE。要 N 个普通料需采 ceil(N / COMMON_RATE) 次。
// 品质加成（灵眼识珍/瑞气香/喜帖/丰年/仙坛）只抬高非普通权重，会压低普通率，
// 故 1/COMMON_RATE 是"无加成"的最保守下限；有加成时靠 watchWeekly 断料重算兜底。
const COMMON_RATE = 0.97358333;
const QUALITY_BUFFER = 1 / COMMON_RATE; // ≈1.0271，采 211 个普通木 → 217 次

// itemId → 最低级采集工作（inputs 为空且 outputs 含该 item）
const ITEM_SOURCE = {};
// itemId → 所有能产出它的制作工作
const ITEM_CRAFTS = {};
for (const w of Object.values(WORKS)) {
  const noInput = Object.keys(w.inputs).length === 0;
  for (const itemId of Object.keys(w.outputs)) {
    if (noInput) {
      if (!ITEM_SOURCE[itemId] || w.level < ITEM_SOURCE[itemId].level) {
        ITEM_SOURCE[itemId] = { work: w.id, level: w.level, name: w.name };
      }
    } else {
      (ITEM_CRAFTS[itemId] || (ITEM_CRAFTS[itemId] = [])).push(w);
    }
  }
}
// 兼容旧接口：itemId → 单个制作工作（取等级最低）
const ITEM_CRAFT = {};
for (const [id, arr] of Object.entries(ITEM_CRAFTS)) {
  ITEM_CRAFT[id] = arr.slice().sort((a, b) => a.level - b.level)[0];
}

const itemName = id => ITEM_NAMES[id] || id;
/** 中文名或 id → itemId */
function resolveItem(q) {
  if (!q) return null;
  if (ITEM_SOURCE[q] || ITEM_CRAFT[q]) return q;
  const hit = Object.entries(ITEM_NAMES).find(([, n]) => n === q) ||
              Object.entries(ITEM_NAMES).find(([, n]) => n.includes(q));
  return hit ? hit[0] : null;
}
/** workId → 能产出该 work 主产物的 itemId */
function workProduces(workId) {
  const w = WORKS[workId];
  return w ? Object.keys(w.outputs)[0] : null;
}
/** 根据技能枚举某类工作（供"自动最高级"用），返回按 level 降序 */
function worksBySkill(skill, craftOnly = false) {
  return Object.values(WORKS)
    .filter(w => w.skill === skill && (craftOnly ? Object.keys(w.inputs).length : true))
    .sort((a, b) => b.level - a.level);
}

/** 库存快照：storage + carried + inventory 全算（与服务端制作领料口径一致） */
function snapshotStock(save) {
  const stock = {};
  const add = (k, v) => { if (v > 0) stock[k] = (stock[k] || 0) + v; };
  for (const [k, v] of Object.entries(save?.storage || {})) add(k, v);
  for (const [k, v] of Object.entries(save?.carried || {})) add(k, v);
  for (const [k, v] of Object.entries(save?.inventory || {})) add(k, v);
  return stock;
}

/**
 * 反推「得到 qty 个 itemId」需要什么。
 * @returns {{gather:Array, crafts:Array, missing:Array, plan:string[], tree:string[]}}
 *   gather: [{itemId,work,name,level,qty,have}]  基础材料采集清单
 *   crafts: [{work,name,times,forItem,depth}]    中间产物制作清单（含 depth 供拓扑排序）
 *   missing:[{itemId,qty,why}]                  无法自动获取的
 */
function planItem(itemId, qty, save, opts = {}) {
  const { excludeWork = null, label = null } = opts;
  const stock = snapshotStock(save);
  const gather = new Map();
  const crafts = new Map();
  const missing = [];
  const tree = [];
  const seen = new Set();

  function consume(id, need, depth, prefix) {
    if (need <= 0) return;
    if (depth > 12) { missing.push({ itemId: id, qty: need, why: '递归过深' }); return; }
    // 先扣库存
    const have = stock[id] || 0;
    if (have > 0) {
      const used = Math.min(have, need);
      stock[id] -= used;
      need -= used;
      if (prefix) tree.push(`${prefix}${itemName(id)} 用库存 ${used}`);
    }
    if (need <= 0) return;

    const src = ITEM_SOURCE[id];
    if (src) {
      const g = gather.get(id) || { itemId: id, work: src.work, name: src.name, level: src.level, qty: 0, have };
      g.qty += need;
      gather.set(id, g);
      if (prefix) tree.push(`${prefix}${itemName(id)} ×${need} ← 采集「${src.name}」(${src.work})`);
      return;
    }

    const craft = ITEM_CRAFT[id];
    if (craft && craft.id !== excludeWork && !seen.has(craft.id)) {
      const outQty = craft.outputs[id] || 1;
      const times = Math.ceil(need / outQty);
      const c = crafts.get(craft.id) || { work: craft.id, name: craft.name, times: 0, forItem: id, depth, perOut: outQty };
      c.times += times;
      crafts.set(craft.id, c);
      if (prefix) tree.push(`${prefix}${itemName(id)} ×${need} ← 制作「${craft.name}」(${craft.id}) ×${times}`);
      seen.add(craft.id);
      const inputsDesc = Object.entries(craft.inputs).map(([k, v]) => `${itemName(k)}×${v}`).join(' + ');
      if (prefix) tree.push(`${prefix}  每批: ${inputsDesc}`);
      for (const [inId, inQty] of Object.entries(craft.inputs)) {
        consume(inId, inQty * times, depth + 1, prefix + '  ');
      }
      seen.delete(craft.id);
      return;
    }

    missing.push({ itemId: id, qty: need, why: '无采集/制作来源' });
    if (prefix) tree.push(`${prefix}⚠ ${itemName(id)} ×${need} 无法自动获取`);
  }

  const targetName = label || itemName(itemId);
  tree.push(`目标：${targetName} ×${qty}`);
  consume(itemId, qty, 0, '');

  const gatherArr = [...gather.values()].map(g => ({
    ...g, rawQty: g.qty, qty: Math.ceil(g.qty * BUFFER),
  })).sort((a, b) => a.level - b.level);
  const craftsArr = [...crafts.values()].sort((a, b) => b.depth - a.depth); // 靠基础材料的先做

  const plan = [];
  plan.push(`目标「${targetName}」×${qty}`);
  if (gatherArr.length) {
    plan.push('需采集基础材料：');
    for (const g of gatherArr) {
      plan.push(`  · ${itemName(g.itemId)}(${g.itemId}) ×${g.qty} ← ${g.name}(${g.work})${BUFFER !== 1 ? ` 含×${BUFFER}缓冲` : ''}`);
    }
  }
  if (craftsArr.length) {
    plan.push('中间产物制作（按依赖顺序）：');
    for (const c of craftsArr) plan.push(`  · ${c.name}(${c.work}) ×${c.times} → ${itemName(c.forItem)}`);
  }
  for (const m of missing) plan.push(`  ⚠ 无法自动获取：${itemName(m.itemId)} ×${m.qty}（${m.why}）`);
  if (!gatherArr.length && !craftsArr.length) plan.push('库存已足够，无需采集/制作');

  return { gather: gatherArr, crafts: craftsArr, missing, plan, tree };
}

/**
 * 反推「把 workId 做 times 次」需要的材料（周常/制作任务用）。
 * 兼容旧 recipe_table.planMaterials 的返回字段（gather/craft/missing/plan），
 * craft 是 crafts 的别名。
 */
function planWork(workId, times, save, opts = {}) {
  // buffer: 基础材料采集放大系数，默认用全局 BUFFER(=1，按背包实际库存精确反推)。
  // quality=true: 再按图鉴普通品质概率把"要 N 个普通料"换成"采 N/0.9736 次"（周常备料用）。
  // 断料时由调用方(watchWeekly)按实时库存重新精算补料兜底。
  const buffer = opts.buffer === undefined ? BUFFER : Number(opts.buffer);
  const w = WORKS[workId];
  if (!w) {
    return { gather: [], crafts: [], craft: [], missing: [{ itemId: workId, qty: times, why: '未知工作' }],
             plan: [`未知工作: ${workId}`], tree: [], workId, times };
  }
  const stock = snapshotStock(save);
  const gather = new Map();
  const crafts = new Map();
  const missing = [];
  const tree = [];
  const seen = new Set();

  function consume(id, need, depth, prefix) {
    if (need <= 0) return;
    if (depth > 12) { missing.push({ itemId: id, qty: need, why: '递归过深' }); return; }
    const have = stock[id] || 0;
    if (have > 0) {
      const used = Math.min(have, need);
      stock[id] -= used;
      need -= used;
      if (prefix) tree.push(`${prefix}${itemName(id)} 用库存 ${used}`);
    }
    if (need <= 0) return;
    const src = ITEM_SOURCE[id];
    if (src) {
      const g = gather.get(id) || { itemId: id, work: src.work, name: src.name, level: src.level, qty: 0, have };
      g.qty += need;
      gather.set(id, g);
      if (prefix) tree.push(`${prefix}${itemName(id)} ×${need} ← 采集「${src.name}」(${src.work})`);
      return;
    }
    const craft = ITEM_CRAFT[id];
    if (craft && craft.id !== workId && !seen.has(craft.id)) {
      const outQty = craft.outputs[id] || 1;
      const times2 = Math.ceil(need / outQty);
      const c = crafts.get(craft.id) || { work: craft.id, name: craft.name, times: 0, forItem: id, depth, perOut: outQty };
      c.times += times2;
      crafts.set(craft.id, c);
      if (prefix) tree.push(`${prefix}${itemName(id)} ×${need} ← 制作「${craft.name}」(${craft.id}) ×${times2}`);
      seen.add(craft.id);
      for (const [inId, inQty] of Object.entries(craft.inputs)) consume(inId, inQty * times2, depth + 1, prefix + '  ');
      seen.delete(craft.id);
      return;
    }
    missing.push({ itemId: id, qty: need, why: '无采集/制作来源' });
    if (prefix) tree.push(`${prefix}⚠ ${itemName(id)} ×${need} 无法自动获取`);
  }

  tree.push(`目标：制作「${w.name}」×${times}`);
  const inputs = Object.entries(w.inputs);
  if (!inputs.length) {
    // 目标本身是采集工作：直接采它的主产物
    const mainItem = Object.keys(w.outputs)[0];
    const per = w.outputs[mainItem] || 1;
    consume(mainItem, per * times, 0, '');
  } else {
    for (const [k, v] of inputs) consume(k, v * times, 0, '');
  }

  // quality=true：按图鉴普通出现概率把"要 N 个普通料"换成"采 N/0.9736 次"，
  // 避免把"个数"当"采集次数"下发导致断料。仅普通品质的物品多采约2.7%无妨。
  const qMul = (opts.quality ? QUALITY_BUFFER : 1) * buffer;
  const gatherArr = [...gather.values()].map(g => ({ ...g, rawQty: g.qty, qty: Math.ceil(g.qty * qMul) }))
    .sort((a, b) => a.level - b.level);
  const craftsArr = [...crafts.values()].sort((a, b) => b.depth - a.depth);

  const plan = [`目标「${w.name}」还需 ${times} 次`];
  if (inputs.length) plan.push('每次原料: ' + inputs.map(([k, v]) => `${itemName(k)}×${v}`).join(' + '));
  for (const g of gatherArr) {
    const note = opts.quality
      ? ` 需${g.rawQty}个普通料 ÷${(COMMON_RATE * 100).toFixed(3)}% → ${g.qty}次`
      : (buffer !== 1 ? ` 含×${buffer}缓冲` : '');
    plan.push(`采集 ${g.name}(${g.work}) ${g.qty} 次 → ${g.itemId}${note}`);
  }
  for (const c of craftsArr) plan.push(`中间产物 ${c.name}(${c.work}) ${c.times} 次 → ${itemName(c.forItem)}`);
  for (const m of missing) plan.push(`⚠ 无法自动获取: ${itemName(m.itemId)} ×${m.qty} (${m.why})`);
  if (!gatherArr.length && !craftsArr.length) plan.push('库存已足够，无需采集');

  return { gather: gatherArr, crafts: craftsArr, craft: craftsArr, missing, plan, tree, workId, times };
}

/**
 * 执行计划：采集基础材料 → 回仓 → 按拓扑顺序制作中间产物 → 回仓。
 * 目标工作由调用方在最后下发（周常用 quest_start，普通制作/采集用 start）。
 * @param {GameClient} cli
 * @param {object} plan  planItem / planWork 的返回
 * @param {object} opts  { log, waitFn, dry }
 */
async function executePlan(cli, plan, opts = {}) {
  const log = opts.log || (() => {});
  const waitFn = opts.waitFn || (ms => cli.waitWorkDone(ms));
  const dry = opts.dry === undefined ? (process.argv.includes('--dry')) : opts.dry;
  let ok = true;

  const runWork = async (workId, qty, label) => {
    await cli.ensureFreeSlot();
    log(`    ↳ ${label} ${workId} ×${qty}`);
    if (dry) { log(`      [dry] task {c:start, workId:${workId}, quantity:${qty}}`); return true; }
    const r = await cli.task({ c: 'start', workId, quantity: qty });
    if (!r.ok) { log(`      [fail] ${workId}: ${r.message}`); return false; }
    await waitFn(Math.min(qty * 8000 + 30000, 3600000));
    return true;
  };
  const deposit = async () => {
    if (dry) { log('      [dry] 回仓 deposit'); return; }
    await cli.gotoWarehouse();
    await cli.task({ c: 'deposit' });
    await cli.resync();
  };

  // 1. 采集基础材料（产出落 carried）
  for (const g of plan.gather) {
    if (g.qty <= 0) continue;
    if (!await runWork(g.work, g.qty, `采集 ${itemName(g.itemId)}`)) { ok = false; break; }
  }
  if (!ok) return false;
  // 采集完回仓（制作服务端从仓库领料）
  if (plan.gather.length) await deposit();

  // 2. 制作中间产物（靠基础材料的先做，产出落 carried → 每个都回仓）
  for (const c of (plan.crafts || [])) {
    if (c.times <= 0) continue;
    if (!await runWork(c.work, c.times, `制作 ${itemName(c.forItem)}`)) { ok = false; break; }
    await deposit();
  }
  return ok;
}

// ---- CLI ----
// node material_engine.js <物品中文名或id> <数量>       查合成树（用 _logs/save_probe.json 作库存）
// node material_engine.js --work <workId> <次数>        查工作目标反推
if (require.main === module) {
  const args = process.argv.slice(2);
  let r;
  if (args[0] === '--work') {
    r = planWork(args[1], Number(args[2] || 1), JSON.parse(fs.readFileSync(path.join(__dirname, '_logs', 'save_probe.json'), 'utf8')));
  } else {
    const id = resolveItem(args[0] || 'qi_pill');
    r = planItem(id, Number(args[1] || 1), JSON.parse(fs.readFileSync(path.join(__dirname, '_logs', 'save_probe.json'), 'utf8')));
  }
  console.log(r.tree.join('\n'));
  console.log('\n--- 执行清单 ---');
  console.log(r.plan.join('\n'));
}

module.exports = {
  WORKS, ITEM_NAMES, ITEM_SOURCE, ITEM_CRAFT, ITEM_CRAFTS, BUFFER,
  itemName, resolveItem, workProduces, worksBySkill, snapshotStock,
  planItem, planWork, executePlan,
};
