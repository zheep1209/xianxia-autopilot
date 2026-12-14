'use strict';
// 只读：把一个领地定义块原文打印出来，看领地本身带不带 element/skill 字段
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
const ids = process.argv.slice(2).length ? process.argv.slice(2)
  : ['t_forest_edge','t_lake_south','t_ember_slope','t_stone_edge','t_mud_valley'];
for (const id of ids) {
  const idx = ch.indexOf('id:`'+id+'`');
  console.log('\n===== '+id+' @'+idx+' =====');
  if (idx < 0) { console.log('未找到'); continue; }
  console.log(ch.slice(idx, idx+700));
}
