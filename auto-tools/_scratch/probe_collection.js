'use strict';
// 只读：读收藏积分/精通/道途/百艺等级，判断该不该专门刷百艺
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const s = cli.save;
  const pick = {};
  for (const k of ['collection','mastery','daotu','skills','bestiary','merit']) {
    pick[k] = s[k] ?? null;
  }
  // 技能等级压缩显示
  const skills = s.skills || {};
  console.log('=== skills（各百艺等级/经验）===');
  console.log(JSON.stringify(skills, null, 1).slice(0, 2500));
  console.log('\n=== collection ===');
  console.log(JSON.stringify(s.collection, null, 1).slice(0, 1500));
  console.log('\n=== daotu ===');
  console.log(JSON.stringify(s.daotu, null, 1).slice(0, 1500));
  console.log('\n=== mastery ===');
  console.log(JSON.stringify(s.mastery, null, 1).slice(0, 1500));
  console.log('\n=== keys ===', Object.keys(s).join(','));
  if (cli._replaced) console.log('\n[!] replaced');
  cli.close();
})().catch(e => { console.error('[异常]', e); process.exit(1); });
