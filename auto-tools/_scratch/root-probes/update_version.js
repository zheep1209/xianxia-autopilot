'use strict';
// 服务器协议 v66 -> v67（游戏升级 2026-12-14）
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, 'auto-tools');
const files = ['probe_withdraw.js','probe_state.js','probe_pills.js','probe_overview.js'];
let total = 0;
for (const f of files) {
  const full = path.join(dir, f);
  const before = fs.readFileSync(full, 'utf8');
  const parts = before.split('v:66');
  const n = parts.length - 1;
  if (n > 0) {
    fs.writeFileSync(full, parts.join('v:67'));
    console.log(`${f}: ${n} 处`);
    total += n;
  }
}
console.log(`共 ${total} 处已更新`);
