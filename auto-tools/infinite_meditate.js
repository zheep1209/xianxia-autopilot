// 一键无限吐纳挂机：走到效率最高的青木林，发 meditate，服务端会一直吐纳到本境修为满/满仓
// 关键系数（island-chores 包）：elemental福地1.8 × 木灵根primary1.25 = 凝气期理论最优
const { GameClient } = require('./game_client');

const QINGMU = { x: 473, y: 498 }; // spawn(512,512) + 青木林偏移(-39,-14)

(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();

  const tech = cli.save.techniques?.active;
  console.log('当前功法:', tech);
  if (tech !== 'wood_breathing') {
    console.log('⚠️ 不是木系功法，吐纳速度会打折，建议先点「换功法·青木林」');
  }

  if (cli.save.task) {
    console.log(`当前有工作 ${cli.save.task.workId} — 先收工再吐纳`);
  }
  await cli.goto(QINGMU.x, QINGMU.y, '青木林');
  await cli.resync();

  const r = await cli.task({ c: 'meditate' });
  console.log('开始吐纳:', r.ok ? 'ok' : r.message);

  await cli.resync();
  const m = cli.save.meditation || {};
  console.log('吐纳状态:', JSON.stringify({
    placeId: m.placeId, rate: m.rate, density: m.density, techniqueId: m.techniqueId
  }));
  console.log('提示：吐纳在服务端无限持续，修为满本境或满仓才停；关掉控制台不影响。');
  cli.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
