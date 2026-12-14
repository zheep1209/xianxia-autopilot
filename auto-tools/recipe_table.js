'use strict';
// =============================================================================
// recipe_table.js — 周常材料反推引擎
// -----------------------------------------------------------------------------
// 用途：给定「目标工作 workId + 还需次数 times」，结合当前库存，反推出
//       需要采集哪些基础材料、各采多少（一次性采够，拒绝服务端"缺1采1"的挤牙膏）。
//
// 数据来自 recipe_data.json（由 _extract_recipes.js 从客户端 bundle 提取的
// 真实 inputs/outputs，非猜测）。
//
// 核心算法：
//   expand(workId, times) → 遍历该工作的 inputs：
//     · input 有库存 → 先扣库存
//     · 缺额 item 有「采集工作」直接产出 → 记入采集表（要采的总量）
//     · 缺额 item 只有「制作工作」产出（中间产物，如铁锭/符纸）→ 递归展开
//       那个制作工作 ceil(缺额/产出数) 次，继续拆到基础材料
//     · 两者都没有 → 记为「无法自动获取」，人工处理
//   最后对采集表每项乘缓冲系数 BUFFER（品质波动：普通品质产出占比低）。
// =============================================================================
const fs = require('fs');
const path = require('path');

const WORKS = JSON.parse(fs.readFileSync(path.join(__dirname, 'recipe_data.json'), 'utf8'));

// 品质缓冲：采集产出分品质，制作/周常往往只认普通品质，实测约 4 份才出 1 份普通。
// 设为 1 表示按精确量采（配合后台补料二次兜底）；调大可一次采更多减少往返。
const BUFFER = Number(process.env.BAIYI_MATERIAL_BUFFER || 1);

// itemId → 采集工作（inputs 为空、outputs 恰为该 item 的工作）
const ITEM_SOURCE = {};
for (const w of Object.values(WORKS)) {
  if (Object.keys(w.inputs).length === 0) {
    for (const itemId of Object.keys(w.outputs)) {
      // 取等级最低的采集工作（基础资源优先）
      if (!ITEM_SOURCE[itemId] || w.level < ITEM_SOURCE[itemId].level) {
        ITEM_SOURCE[itemId] = { work: w.id, level: w.level, name: w.name };
      }
    }
  }
}

// itemId → 制作工作（能产出该 item 的工作，可能多个，取第一个）
const ITEM_CRAFT = {};
for (const w of Object.values(WORKS)) {
  if (Object.keys(w.inputs).length === 0) continue;
  for (const itemId of Object.keys(w.outputs)) {
    if (!ITEM_CRAFT[itemId]) ITEM_CRAFT[itemId] = w;
  }
}

// 库存快照：综合 storage + carried + inv
function snapshotStock(save) {
  const stock = {};
  const add = (k, v) => { if (v > 0) stock[k] = (stock[k] || 0) + v; };
  for (const [k, v] of Object.entries(save?.storage || {})) add(k, v);
  for (const [k, v] of Object.entries(save?.carried || {})) add(k, v);
  for (const [k, v] of Object.entries(save?.inventory || {})) add(k, v);
  return stock;
}

/**
 * 反推目标工作所需的基础采集材料。
 * @param {string} workId  目标工作（周常条目的 workId）
 * @param {number} times   还需次数
 * @param {object} save    存档（读库存）
 * @returns {{gather:Array<{itemId,work,qty,level,name,have,need}>, craft:Array, missing:Array, plan:string[]}}
 */
function planMaterials(workId, times, save) {
  const stock = snapshotStock(save);
  const gather = new Map();   // itemId -> {qty}
  const craftSteps = [];      // 中间产物制作步骤
  const missing = [];
  const visited = new Set();

  function consume(itemId, qty, depth) {
    if (qty <= 0) return;
    if (depth > 8) { missing.push({ itemId, qty, why: '递归过深' }); return; }
    const key = itemId + '@' + depth;
    // 先扣库存
    const have = stock[itemId] || 0;
    if (have > 0) {
      const used = Math.min(have, qty);
      stock[itemId] -= used;
      qty -= used;
    }
    if (qty <= 0) return;

    const src = ITEM_SOURCE[itemId];
    if (src) {
      // 可直接采集
      const cur = gather.get(itemId) || { qty: 0, itemId, work: src.work, level: src.level, name: src.name, have: have };
      cur.qty += qty;
      gather.set(itemId, cur);
      return;
    }

    const craft = ITEM_CRAFT[itemId];
    if (craft && craft.id !== workId) {
      // 中间产物：递归展开它的配方
      const outQty = craft.outputs[itemId] || 1;
      const times2 = Math.ceil(qty / outQty);
      craftSteps.push({ work: craft.id, name: craft.name, times: times2, forItem: itemId, qty });
      visited.add(key);
      for (const [inId, inQty] of Object.entries(craft.inputs)) {
        consume(inId, inQty * times2, depth + 1);
      }
      visited.delete(key);
      return;
    }

    missing.push({ itemId, qty, why: '无采集/制作来源' });
  }

  const target = WORKS[workId];
  if (!target) {
    return { gather: [], craft: [], missing: [{ itemId: workId, qty: times, why: '未知工作' }], plan: [`未知工作: ${workId}`] };
  }
  if (Object.keys(target.inputs).length === 0) {
    // 目标工作本身就是采集类：直接采自己
    const out = target.outputs;
    const mainItem = Object.keys(out)[0];
    if (mainItem) {
      const per = out[mainItem] || 1;
      consume(mainItem, per * times, 0);
    }
  } else {
    for (const [itemId, per] of Object.entries(target.inputs)) {
      consume(itemId, per * times, 0);
    }
  }

  // 应用缓冲系数
  const gatherArr = [...gather.values()].map(g => ({
    ...g,
    rawQty: g.qty,
    qty: Math.ceil(g.qty * BUFFER),
  })).sort((a, b) => a.level - b.level);

  const plan = [];
  plan.push(`目标「${target.name}」还需 ${times} 次`);
  if (Object.keys(target.inputs).length) {
    plan.push('每次原料: ' + Object.entries(target.inputs).map(([k, v]) => `${k}×${v}`).join(' + '));
  }
  for (const g of gatherArr) {
    plan.push(`采集 ${g.name}(${g.work}) ${g.qty} 次 → ${g.itemId}${BUFFER !== 1 ? ` (含×${BUFFER}缓冲)` : ''}`);
  }
  for (const c of craftSteps) {
    plan.push(`中间产物 ${c.name}(${c.work}) ${c.times} 次 → ${c.forItem}`);
  }
  for (const ms of missing) {
    plan.push(`⚠ 无法自动获取: ${ms.itemId} ×${ms.qty} (${ms.why})`);
  }
  if (!gatherArr.length && !craftSteps.length) plan.push('库存已足够，无需采集');

  return { gather: gatherArr, craft: craftSteps, missing, plan };
}

// ---- CLI 自测：node recipe_table.js <workId> <times> ----
if (require.main === module) {
  const [workId, timesStr] = process.argv.slice(2);
  const save = JSON.parse(fs.readFileSync(path.join(__dirname, '_logs', 'save_probe.json'), 'utf8'));
  const times = Number(timesStr || 1);
  const r = planMaterials(workId, times, save);
  console.log(r.plan.join('\n'));
}

module.exports = { WORKS, ITEM_SOURCE, ITEM_CRAFT, snapshotStock, planMaterials, BUFFER };
