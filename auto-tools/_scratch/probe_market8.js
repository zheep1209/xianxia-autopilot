// 从 island-chores bundle 里扒物品表的 salePrice（商人回收价）做对比
const fs = require('fs');
const s = fs.readFileSync('auto-tools/island-chores-D7IPcKmW.js', 'utf8');

const want = ['spirit_grass', 'pine_log', 'crucian', 'qi_pill', 'essence_pill', 'bronze_ingot',
  'iron_ingot', 'purple_gold_ingot', 'geng_gold_ingot', 'geng_gold_sickle', 'geng_gold_ore',
  'purple_gold_ore', 'thunderstruck_wood', 'snow_lotus', 'cloud_flower', 'spirit_carp',
  'health_pill', 'mana_pill'];

for (const id of want) {
  // 形如 {id:`xxx`,name:`...`,...,salePrice:NNN,...}
  const re = new RegExp('id:`' + id + '`[\\s\\S]{0,600}?salePrice:(\\d+)');
  const m = s.match(re);
  const nm = s.match(new RegExp('id:`' + id + '`[\\s\\S]{0,80}?name:`([^`]+)`'));
  console.log(`${id.padEnd(22)} ${(nm ? nm[1] : '?').padEnd(10)} salePrice=${m ? m[1] : 'N/A'}`);
}
