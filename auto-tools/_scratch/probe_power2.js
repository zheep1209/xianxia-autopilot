'use strict';
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000) || !cli.save) { console.log('未拿到存档'); cli.close(); return; }
  const s = cli.save;
  console.log('=== 长期成长字段 ===');
  for (const k of ['daotu','roots','rootsAligned','rootsSettled','rootsGrant','rootsFreeUntil','meditation','skillTree','techniques','tactics','merit','pillAllowance','practiceCarry','huntLuck','huntBand']) {
    const v = s[k];
    console.log(k + ':', JSON.stringify(v)?.slice(0, 600));
  }
  console.log('\n=== 装备详情 ===');
  console.log('equipment:', JSON.stringify(s.equipment)?.slice(0, 800));
  console.log('gearWear:', JSON.stringify(s.gearWear)?.slice(0, 800));
  console.log('loadouts:', JSON.stringify(s.loadouts)?.slice(0, 800));

  console.log('\n=== 收藏计数(点数来源) ===');
  console.log('collection:', JSON.stringify(s.collection)?.slice(0, 1200));
  console.log('bestiary 击杀总数:', Object.values(s.bestiary ?? {}).reduce((a,b)=>a+(b?.kills??0),0));

  console.log('\n=== 境界门槛 ===');
  console.log('realm:', JSON.stringify(s.realm));
  console.log('realmScheme:', JSON.stringify(s.realmScheme)?.slice(0,400));
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
