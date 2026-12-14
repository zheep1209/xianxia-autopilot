'use strict';
// [一次性探针] 只读+单次 move：看 move(travel) 到底怎么作用于 motion
// 不发 teleport、不花灵石；只发一次 move，观察 motion 变化后退出。
const { GameClient } = require('../game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ARGV = process.argv.slice(2);

(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  console.log('spawn =', JSON.stringify(cli.spawn));
  console.log('motion 前 =', JSON.stringify(cli.save.motion));
  console.log('task =', JSON.stringify(cli.save.task));
  console.log('unlockedWaystations =', JSON.stringify(cli.save.unlockedWaystations));

  if (!ARGV.includes('--move')) { cli.close(); return; }

  // 只走一小段：往西 10 格，测试普通 move 是否被拒
  const m0 = cli.save.motion;
  const tx = m0.x - 10, ty = m0.y;
  console.log(`\n>>> 普通 move 到 (${tx},${ty})`);
  cli.send({ t: 'move', x: tx, y: ty });
  for (let i = 0; i < 8; i++) { await sleep(1000); await cli.resync(); console.log('  motion =', JSON.stringify(cli.save.motion)); }

  console.log(`\n>>> travel move 到 (${tx - 40},${ty})`);
  cli.send({ t: 'move', x: tx - 40, y: ty, travel: true });
  for (let i = 0; i < 10; i++) { await sleep(1000); await cli.resync(); console.log('  motion =', JSON.stringify(cli.save.motion)); }

  cli.close();
})().catch(e => { console.error('fatal', e.message); process.exit(1); });

