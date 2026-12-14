'use strict';
// 只读：dump 战斗历练卡进度问题的真实存档字段（重点：为何工作停、法术、战败、补给）
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { GameClient } = require('./game_client.js');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(20000)) { console.log('未收到存档'); cli.close(); return; }
  const s = cli.save;
  console.log('=== 当前工作 task ===');
  console.log(JSON.stringify(s.task, null, 1));
  console.log('=== lastStop ===');
  console.log(JSON.stringify(s.lastStop, null, 1));
  console.log('=== vitals ===');
  console.log(JSON.stringify(s.vitals, null, 1));
  console.log('=== huntReport ===');
  console.log(JSON.stringify(s.huntReport, null, 1));
  console.log('=== 每日历练 entries ===');
  const entries = s.quests?.daily?.entries || [];
  for (const e of entries) console.log(JSON.stringify(e));
  console.log('=== quests 概览 ===');
  console.log(JSON.stringify({key:s.quests?.daily?.key, startsAt:s.quests?.startsAt, pending:s.quests?.pending}, null, 1));
  console.log('=== 计数 ===');
  console.log('territory=', JSON.stringify(s.territory), 'broken=', JSON.stringify(s.broken), 'element=', JSON.stringify(s.element));
  console.log('=== 装备/法术 ===');
  console.log('roots=', JSON.stringify(s.roots));
  console.log('battleEquipment=', JSON.stringify(s.battleEquipment));
  console.log('spell库存=', JSON.stringify(s.spells ?? s.consum ?? s.pills));
  console.log('=== 背包药膳/补给 ===');
  console.log(JSON.stringify({healthPill:s.healthPill, manaPill:s.manaPill, yaoShan:s.yaoShan, bag:s.bag}, null, 1));
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
