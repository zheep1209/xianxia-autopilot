'use strict';
const { GameClient, count } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();

  // 先找到 health_pill 在物品表里的名字, 以及坊市交易结构
  const fs = require('fs');
  const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
  // 坊市购买 UI: seed_buy / market 命令周围
  for (const kw of ['c:`buy`', 'seed_buy', 'market_share']) {
    let i = s.indexOf(kw);
    if (i >= 0) console.log('\n=== ' + kw + ' @' + i + ' ===\n' + s.slice(Math.max(0,i-400), i+500).replace(/\n/g,' '));
  }

  // 探测 market 浏览相关: 常见的 t:'market' 命令
  const cmds = [
    { t:'market', c:'list' },
    { t:'market', c:'browse' },
    { t:'shop', c:'list' },
  ];
  for (const cmd of cmds) {
    try {
      const r = await cli.raw(cmd);
      console.log('\n' + JSON.stringify(cmd) + ' -> ' + JSON.stringify(r).slice(0,400));
    } catch (e) { console.log('\n' + JSON.stringify(cmd) + ' err ' + e.message); }
  }
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
