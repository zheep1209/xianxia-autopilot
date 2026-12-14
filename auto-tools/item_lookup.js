'use strict';
// =============================================================================
// item_lookup.js — 物品合成树查询（命令行 + 控制台 API 共用）
// -----------------------------------------------------------------------------
// 用法：
//   node item_lookup.js <物品中文名或id> [数量]   查合成树
//   node item_lookup.js --list [关键字]          列出所有可查物品（含中文名）
//   node item_lookup.js --works [关键字]         列出所有工作/配方（按 skill 分组）
// 控制台 /api/item-lookup?q=xxx&n=3 直接 require 本模块。
// =============================================================================
const fs = require('fs');
const path = require('path');
const M = require('./material_engine');

function loadSave() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, '_logs', 'save_probe.json'), 'utf8')); }
  catch (e) { return {}; }
}

function lookup(q, n) {
  n = Math.max(1, Number(n || 1));
  const id = M.resolveItem(q);
  if (!id) {
    return { ok: false, error: `没找到物品「${q}」。可先用 --list 查所有物品名。` };
  }
  const r = M.planItem(id, n, loadSave());
  return { ok: true, id, name: M.itemName(id), qty: n, ...r };
}

function listItems(kw) {
  const out = [];
  const ids = new Set([...Object.keys(M.ITEM_SOURCE), ...Object.keys(M.ITEM_CRAFTS)]);
  for (const id of ids) {
    const name = M.itemName(id);
    if (kw && !name.includes(kw) && !id.includes(kw)) continue;
    const src = M.ITEM_SOURCE[id] ? '采集' : '制作';
    out.push({ id, name, kind: src });
  }
  out.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  return out;
}

function listWorks(kw) {
  const groups = {};
  for (const w of Object.values(M.WORKS)) {
    if (kw && !w.name.includes(kw) && !w.id.includes(kw)) continue;
    const skill = w.skill || 'other';
    (groups[skill] || (groups[skill] = [])).push({
      id: w.id, name: w.name, level: w.level,
      kind: Object.keys(w.inputs).length ? '制作' : '采集',
      inputs: Object.entries(w.inputs).map(([k, v]) => `${M.itemName(k)}×${v}`).join('+'),
      outputs: Object.entries(w.outputs).map(([k, v]) => `${M.itemName(k)}×${v}`).join('+'),
    });
  }
  for (const k of Object.keys(groups)) groups[k].sort((a, b) => a.level - b.level);
  return groups;
}

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--list') {
    const rows = listItems(a[1]);
    console.log(`共 ${rows.length} 种物品：\n` + rows.map(r => `  ${r.name} (${r.id}) [${r.kind}]`).join('\n'));
  } else if (a[0] === '--works') {
    const g = listWorks(a[1]);
    for (const [skill, ws] of Object.entries(g)) {
      console.log(`\n== ${skill} (${ws.length}) ==`);
      console.log(ws.map(w => `  Lv${w.level} ${w.name}(${w.id}) [${w.kind}] ${w.inputs||'—'} → ${w.outputs}`).join('\n'));
    }
  } else if (!a[0]) {
    console.log('用法: node item_lookup.js <物品名或id> [数量] | --list [关键字] | --works [关键字]');
  } else {
    const r = lookup(a[0], a[1]);
    if (!r.ok) console.log(r.error);
    else {
      console.log(r.tree.join('\n'));
      console.log('\n--- 执行清单 ---');
      console.log(r.plan.join('\n'));
    }
  }
}

module.exports = { lookup, listItems, listWorks };
