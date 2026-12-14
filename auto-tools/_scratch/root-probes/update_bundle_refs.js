'use strict';
// 批量把脚本里写死的旧 bundle 文件名换成新版（游戏升级 2026-12-14）
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const MAP = {
  'index-BLs62wmU.js': 'index-BLs62wmU.js',
  'island-chores-D7IPcKmW.js': 'island-chores-D7IPcKmW.js',
};
// 旧 bundle 文件本身不改（保留作历史），其余 .js 全部替换引用
const SKIP = new Set(Object.keys(MAP).concat(Object.values(MAP)));

const dirs = [ROOT, path.join(ROOT, 'auto-tools')];
let changedFiles = 0, changedRefs = 0;

for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js')) continue;
    const full = path.join(dir, name);
    if (SKIP.has(name)) continue;
    const before = fs.readFileSync(full, 'utf8');
    let after = before, n = 0;
    for (const [oldName, newName] of Object.entries(MAP)) {
      const parts = after.split(oldName);
      n += parts.length - 1;
      after = parts.join(newName);
    }
    if (n > 0) {
      fs.writeFileSync(full, after);
      changedFiles++;
      changedRefs += n;
      console.log(`  ${path.relative(ROOT, full)}: ${n} 处`);
    }
  }
}
console.log(`\n完成：${changedFiles} 个文件，共 ${changedRefs} 处引用已更新`);
