'use strict';
// 抓当前线上首页解析出的所有 assets/*.js 到本地（用线上真实文件名）
const fs = require('fs');
const path = require('path');
const headers = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'origin': 'https://xxidle.com', 'referer': 'https://xxidle.com/'
};
(async () => {
  const html = fs.readFileSync(__dirname + '/../../../index_latest.html', 'utf8');
  const names = [...new Set(html.match(/assets\/[A-Za-z0-9_.-]+\.js/g) || [])]
    .map(s => s.replace(/^assets\//, ''));
  // 补上主入口 mapDeps 里动态 import 但首页未直接列出的 chunk
  const mainName = names.find(n => /^index-.*\.js$/.test(n));
  let extra = [];
  if (mainName) {
    const main = await (await fetch('https://xxidle.com/assets/' + mainName, { headers })).text();
    extra = [...new Set(main.match(/assets\/[A-Za-z0-9_.-]+\.js/g) || [])]
      .map(s => s.replace(/^assets\//, ''))
      .filter(n => !names.includes(n));
    // 也认 ./xxx.js 相对引用
    const rel = [...new Set(main.match(/\.\/[A-Za-z0-9_.-]+\.js/g) || [])]
      .map(s => s.replace(/^\.\//, ''))
      .filter(n => !names.includes(n) && !extra.includes(n));
    extra = extra.concat(rel);
  }
  const all = [...new Set(names.concat(extra))];
  console.log('将下载:', all.join(', '));
  for (const name of all) {
    const r = await fetch('https://xxidle.com/assets/' + name, { headers });
    if (!r.ok) { console.log('  [FAIL]', name, r.status); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    // 同时写到根目录和 auto-tools（脚本两个目录都会读）
    fs.writeFileSync(__dirname + '/../../../' + name, buf);
    fs.writeFileSync(path.join(__dirname, '..', '..', name), buf);
    console.log('  [ok]', name, (buf.length / 1024).toFixed(0) + 'KB');
  }
  console.log('\n完成');
})().catch(e => { console.error('ERR', e); process.exit(1); });
