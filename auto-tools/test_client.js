'use strict';
// 验证 game_client.js 复用模块能否正常连接并读到存档
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  const ok = await cli.waitSave();
  console.log('读到存档:', ok);
  if (ok) {
    console.log('realm    :', JSON.stringify(cli.save.realm));
    console.log('spawn    :', JSON.stringify(cli.spawn));
    console.log('saveNumber:', cli.saveNumber);
    console.log('collection.ranks:', JSON.stringify(cli.save.collection?.ranks));
    console.log('collection.counts 种类:', Object.keys(cli.save.collection?.counts || {}).length);
    console.log('sect.deliveries:', JSON.stringify(cli.save.sect?.deliveries));
    console.log('quests.orders:', JSON.stringify(cli.save.quests?.orders));
    console.log('quests.weekly:', JSON.stringify(cli.save.quests?.weekly?.entries));
  }
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
