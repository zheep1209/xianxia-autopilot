'use strict';
// 只读探针：确认当前实际攻击技能的元素（破甲判定按 dealt 表的技能元素记账）
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const s = cli.save;
  const out = {
    techniques: { active: s.techniques?.active },
    roots: s.roots,
    skillTree: s.skillTree,
    loadouts: s.loadouts,
    weapon: s.gearWear || s.equipment,
  };
  console.log(JSON.stringify(out, null, 2));
  if (cli._replaced) console.log('\n[!] 账号在别处登录（replaced），以上存档可能是旧缓存');
  cli.close();
})().catch(e => { console.error('[异常]', e); process.exit(1); });
