'use strict';
// =============================================================================
// _extract_recipes.js — 从客户端 bundle 提取全部工作定义（配方 + 采集 + 高级锻造）
// -----------------------------------------------------------------------------
// 输出 recipe_data.json：{ workId: {id,name,kind,skill,level,inputs,outputs} }
// 供 material_engine.js / recipe_table.js 运行时反推材料使用。
//
// 为什么用 split 分段而不是单个大正则：
//   旧正则要求 inputs:{...} 紧跟 outputs:{...}，但法剑/护符这类配方中间夹了
//   ordinaryInputs:[...]，导致 46 个高级配方漏提。split 按 {id:`x`,name:`y`
//   切段后，inputs 和 outputs 各用自己的正则在段内找，不受中间字段影响。
//   parsePairs 同时支持 key:N 和 [`key`]:N 两种写法，并跳过含 ${ 的动态 key。
// =============================================================================
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'island-chores-D7IPcKmW.js');
const s = fs.readFileSync(file, 'utf8');

function parsePairs(str) {
  const out = {};
  // 支持 inputs:{ key:N } 与 outputs:{ [`key`]:N } 两种；忽略含 ${ 的动态 key（如 boss_pass_${e}）
  const re = /(?:\[`([^`]+)`\]|([a-z0-9_]+))\s*:\s*([\d.eE+]+)/g;
  let m;
  while ((m = re.exec(str))) {
    const k = m[1] || m[2];
    if (!k || m[3].includes('${')) continue;
    out[k] = Number(m[3]);
  }
  return out;
}

// 按 work 对象起点切段；parts[i]=id, parts[i+1]=name, parts[i+2]=段体（截止下一个 work）
const parts = s.split(/\{id:`([a-z0-9_]+)`,name:`([^`]+)`/);
const works = {};
for (let i = 1; i < parts.length; i += 3) {
  const id = parts[i], name = parts[i + 1], body = parts[i + 2] || '';
  const im = body.match(/inputs:\{([^}]*)\}/);
  const om = body.match(/outputs:\{([^}]*)\}/);
  if (!im || !om) continue;
  const inputs = parsePairs(im[1]);
  const outputs = parsePairs(om[1]);
  if (!Object.keys(outputs).length) continue;
  const km = body.match(/kind:`([^`]+)`/);
  const sm = body.match(/skill:`([^`]+)`/);
  const lm = body.match(/level:([\d.eE+]+)/);
  works[id] = {
    id, name,
    kind: km ? km[1] : '',
    skill: sm ? sm[1] : '',
    level: lm ? Number(lm[1]) : 1,
    inputs,
    outputs,
  };
}

fs.writeFileSync(path.join(__dirname, 'recipe_data.json'), JSON.stringify(works, null, 2));

// 物品中文名：`,itemId:{name:`中文`,...}`；多余的映射（非配方物品）无害，反正按 id 查。
const itemNames = {};
const nameRe = /[,{]([a-z][a-z0-9_]*):\{name:`([^`]+)`/g;
let nm;
while ((nm = nameRe.exec(s))) {
  if (!itemNames[nm[1]]) itemNames[nm[1]] = nm[2];
}
fs.writeFileSync(path.join(__dirname, 'item_names.json'), JSON.stringify(itemNames, null, 2));

const vals = Object.values(works);
console.log('提取工作总数:', vals.length);
console.log('制作类(有inputs):', vals.filter(w => Object.keys(w.inputs).length).length);
console.log('采集类(无inputs有outputs):', vals.filter(w => !Object.keys(w.inputs).length && Object.keys(w.outputs).length).length);
['cut_pine','make_talisman_paper','forge_bronze_spell_sword','brew_qi_pill','smelt_iron','gather_spirit_grass','brew_jindan_advancement_pill'].forEach(id => {
  console.log(id, '=>', JSON.stringify(works[id]));
});
