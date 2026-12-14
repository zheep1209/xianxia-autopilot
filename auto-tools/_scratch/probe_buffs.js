'use strict';
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000) || !cli.save) { console.log('未拿到存档'); cli.close(); return; }
  const s = cli.save;
  const keys = ['meals','foodEffect','feast','tea','fortuneIncense','celebrationBuff','meritUse','insightLevel','worldAltar','town','daily','titles','title','daotu','jade','attunement','insight'];
  for (const k of keys) {
    if (s[k] !== undefined) console.log(k + ':', JSON.stringify(s[k])?.slice(0, 1200));
  }
  console.log('\n=== 所有顶层字段 ===');
  console.log(Object.keys(s).join(', '));
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
