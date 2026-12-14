'use strict';
const { GameClient, count } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000) || !cli.save) { console.log('未拿到存档'); cli.close(); return; }
  const s = cli.save;

  console.log('=== 顶层字段 ===');
  console.log(Object.keys(s).sort().join(' '));

  console.log('\n=== 境界/修为 ===');
  console.log('realm:', JSON.stringify(s.realm));
  console.log('cultivation:', s.cultivation, 'maxCultivation:', s.maxCultivation);
  console.log('vitals:', JSON.stringify(s.vitals));
  console.log('daoji:', JSON.stringify(s.daoji ?? s.daojiPoints ?? null));

  console.log('\n=== 技能/心法 ===');
  console.log('skills:', JSON.stringify(s.skills));
  console.log('abilities:', JSON.stringify(s.abilities ?? null));
  console.log('technique:', JSON.stringify(s.technique ?? s.breath ?? null));
  console.log('mastery:', JSON.stringify(s.mastery ?? null));
  console.log('collection:', JSON.stringify({ revision: s.collection?.revision, counts: Object.keys(s.collection?.counts ?? {}).length }));

  console.log('\n=== 装备 ===');
  console.log('gear:', JSON.stringify(s.gear ?? s.equipment ?? null));

  console.log('\n=== 资源 ===');
  for (const k of ['spiritStones','jade','stones','currency']) console.log(k + ':', JSON.stringify(s[k]));
  console.log('灵石(currency.spiritStones):', s.currency?.spiritStones);
  console.log('丹药库存:', ['qi_pill','qi_pill_degraded','qi_advancement_pill_degraded','health_pill','bone_crucian_broth'].map(id=>`${id}=${count(s,id)}`).join(' '));

  console.log('\n=== 工作/日常 ===');
  console.log('task:', JSON.stringify(s.task && {workId:s.task.workId,completed:s.task.completed,quantity:s.task.quantity}));
  console.log('today:', JSON.stringify(s.today ?? null).slice(0,800));
  console.log('daily:', JSON.stringify(s.daily ?? null).slice(0,800));
  console.log('activity:', JSON.stringify(s.activity ?? s.activityHistory ?? null).slice(0,800));

  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
