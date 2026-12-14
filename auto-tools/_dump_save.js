'use strict';
// 抓取当前存档快照到 _logs/save_probe.json，供 recipe_table.js CLI 自测。
const fs = require('fs');
const path = require('path');
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave(30000);
  const p = path.join(__dirname, '_logs', 'save_probe.json');
  fs.writeFileSync(p, JSON.stringify(cli.save, null, 2));
  console.log('已保存存档快照:', p);
  console.log('周常条目:', JSON.stringify(cli.save.quests?.weekly?.entries, null, 2));
  cli.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
