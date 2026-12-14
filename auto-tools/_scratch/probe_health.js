'use strict';
const { GameClient, count, inBag, inStore } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const save = cli.save;
  console.log('stones:', save.stones, 'jade:', save.jade);
  console.log('task:', JSON.stringify(save.task && {workId:save.task.workId,completed:save.task.completed,quantity:save.task.quantity,stopped:save.task.stopped}));

  // 尝试常见坊市购买命令 (task 通道)
  const tries = [
    { c:'buy', itemId:'health_pill', quantity:10 },
    { c:'shop_buy', itemId:'health_pill', quantity:10 },
    { c:'merit_buy', itemId:'health_pill', quantity:10 },
    { c:'store', itemId:'health_pill', quantity:10, op:'buy' },
  ];
  for (const cmd of tries) {
    const r = await cli.task(cmd);
    console.log(JSON.stringify(cmd) + ' -> ok=' + r.ok + ' msg=' + (r.message||''));
  }
  await cli.resync();
  console.log('after: health_pill bag=' + inBag(cli.save,'health_pill') + ' store=' + inStore(cli.save,'health_pill'));
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
