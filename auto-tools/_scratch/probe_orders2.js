'use strict';
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const { GameClient } = require('./game_client.js');
(async () => {
  const cli = new GameClient();
  let townView = null;
  const orig = cli._dispatch.bind(cli);
  cli._dispatch = (m) => { if (m.t==='town') townView=m.view; return orig(m); };
  await cli.connect();
  await cli.waitSave(30000);
  await cli.resync();
  await new Promise(r=>setTimeout(r,1000));
  const s = cli.save||{};
  const bag = (id)=> (s.carried?.[id]||0)+(s.inventory?.[id]||0);
  console.log('quests.orders:', JSON.stringify(s.quests?.orders));
  console.log('\n=== 今日可交前3单（ordersPerDay=3）库存盘点 ===');
  const orders = (townView?.orders||[]).filter(o=>o.day===20800).slice(0,3);
  for (const o of orders) {
    console.log(`${o.id} ${o.patron} ${o.itemId}×${o.quantity} → ${o.stones}灵石 | 持:${bag(o.itemId)} 仓:${s.storage?.[o.itemId]||0}`);
  }
  console.log('\n=== 各等级样品（看哪些能凑齐）===');
  for (const o of (townView?.orders||[]).filter(o=>o.day===20800)) {
    const total=bag(o.itemId)+(s.storage?.[o.itemId]||0);
    if (total>0) console.log(`${o.id} L${o.level} ${o.itemId} 需${o.quantity} 持有${total}`);
  }
  cli.close();
})().catch(e=>{console.error('[fatal]',e);process.exit(1)});
