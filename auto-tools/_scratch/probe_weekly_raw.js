'use strict';
// 一次性探测：周常原始字段 + 当前工位 + 关键库存，确认 progress 单位与反推材料所需数据
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave(30000);
  const s = cli.save;
  console.log('===== quests.weekly 完整原始结构 =====');
  console.log(JSON.stringify(s.quests?.weekly, null, 2));
  console.log('===== quests.daily 完整原始结构（对比单位） =====');
  console.log(JSON.stringify(s.quests?.daily, null, 2));
  console.log('===== 当前 task =====');
  console.log(JSON.stringify(s.task, null, 2));
  console.log('===== 关键库存 storage / carried / inventory =====');
  for (const k of ['pine_log','talisman_paper','birch_log','spirit_grass','cloud_flower']) {
    console.log(`  ${k}: storage=${s.storage?.[k]||0} carried=${s.carried?.[k]||0} inv=${s.inventory?.[k]||0}`);
  }
  console.log('===== skills.talismans / skills.crafting =====');
  console.log('  talismans exp=', s.skills?.talismans, ' crafting exp=', s.skills?.crafting);
  cli.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
