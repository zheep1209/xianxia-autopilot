'use strict';
const { GameClient, count } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const bag = cli.save.bag?.items ?? cli.save.bag ?? {};
  const store = cli.save.storage?.items ?? cli.save.storage ?? {};
  const all = new Set([...Object.keys(bag), ...Object.keys(store)]);
  console.log('=== 背包/仓库所有含pill/丹物品 ===');
  for (const id of [...all].filter(x => /pill|broth|dan|elixir/i.test(x)).sort()) {
    const b = typeof bag[id] === 'object' ? bag[id].count : bag[id];
    const st = typeof store[id] === 'object' ? store[id].count : store[id];
    if ((b || 0) > 0 || (st || 0) > 0) console.log(`${id}: 背包=${b || 0} 仓库=${st || 0}`);
  }
  console.log('\n=== 恢复类 id 定义 ===');
  const fs = require('fs');
  const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
  // id 字典: 形如 health_pill:{...}
  for (const kw of ['health_pill','mana_pill','beast_bone','crucian']) {
    const i = s.indexOf('`' + kw + '`');
    if (i >= 0) console.log(kw + ' @' + i + ': ' + s.slice(i, i + 260).replace(/\n/g,' '));
  }
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
