'use strict';
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const { GameClient } = require('./game_client.js');
(async () => {
  const cli = new GameClient();
  // 挂 raw 帧监听，抓 town 帧
  const orig = cli._dispatch.bind(cli);
  let townSeen = false;
  cli._dispatch = (m) => {
    if (m.t === 'town') {
      townSeen = true;
      const v = m.view || m.town || m;
      console.log('\n===== TOWN 帧 =====');
      console.log('顶层keys:', Object.keys(m));
      console.log(JSON.stringify(v, null, 1).slice(0, 12000));
    }
    return orig(m);
  };
  await cli.connect();
  await cli.waitSave(30000);
  // 再 resync 一次确保拿到 town
  await cli.resync();
  await new Promise(r => setTimeout(r, 1500));
  if (!townSeen) console.log('\n[未收到 town 帧]');
  console.log('\n存档 quests.orders:', JSON.stringify(cli.save?.quests?.orders));
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
