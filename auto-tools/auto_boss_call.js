// 开启「首领现身时自动前往讨伐」：做什么都去（打完回来接着做原来的事）
// 协议：{c:'boss_call',call:'off'|'hunt'|'any'}，服务端持久保存，发一次即可。
// 冷门细节：只去当天还有奖励次数的「同阶」首领；凝气四层够炼气首领门槛。
const { GameClient } = require('./game_client');
const MODE = (process.argv.find(a => a.startsWith('--mode=')) || '').split('=')[1] || 'any';
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  console.log('当前 bossRewards =', JSON.stringify(cli.save.bossRewards));
  console.log('下发 boss_call =', MODE, '（any=做什么都去 / hunt=仅狩猎时去 / off=关闭）');
  const r = await cli.task({ c: 'boss_call', call: MODE });
  console.log('设置结果:', JSON.stringify(r));
  await cli.resync();
  console.log('设置后 bossRewards =', JSON.stringify(cli.save.bossRewards));
  cli.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
