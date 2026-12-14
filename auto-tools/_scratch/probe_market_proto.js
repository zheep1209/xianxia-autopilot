// 探查坊市相关的协议命令与数据字段
const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');

// 1. 所有 c:'' 形式的命令名里带 market / stall / trade / auction 的
const cmds = new Set();
for (const m of s.matchAll(/c:\s*['"`]([a-z_0-9]+)['"`]/g)) cmds.add(m[1]);
const hit = [...cmds].filter(x => /market|stall|trade|auction|shop|list|order/.test(x));
console.log('== cmd with market-like ==');
console.log(hit.join('\n'));

// 2. 关键词上下文
function ctx(k, n = 6, len = 300) {
  console.log(`\n== ${k} ==`);
  let i = -1, c = 0;
  while ((i = s.indexOf(k, i + 1)) >= 0 && c < n) {
    console.log(`#${c} @${i}: ${s.slice(Math.max(0, i - len), i + len).replace(/\s+/g, ' ')}`);
    c++;
  }
}
ctx('marketFrame', 2);
ctx('market_', 8, 200);
ctx('\"market\"', 4, 300);
ctx('t:`market`', 3, 400);
ctx('market:', 5, 300);
