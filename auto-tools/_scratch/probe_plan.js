'use strict';
// 只读一次性探测：为 auto_baiyi / status_snapshot 落地确认真实字段结构
const { GameClient } = require('./game_client');
const J = o => JSON.stringify(o, null, 1);
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave(30000);
  const s = cli.save;
  console.log('===== skills（百艺等级/经验）=====');
  console.log(J(s.skills).slice(0, 4000));
  console.log('\n===== task（当前工位）=====');
  console.log(J(s.task));
  for (const k of ['queue','workQueue','tasks','schedule','workList','planned','agenda']) {
    if (s[k] !== undefined) console.log(`\n===== s.${k} =====\n` + J(s[k]).slice(0, 2500));
  }
  console.log('\n===== daily entries =====');
  console.log(J((s.quests?.daily?.entries||[]).map(e=>({id:e.id,workId:e.workId,kind:e.kind,p:e.progress,t:e.target,rewarded:e.rewarded}))));
  console.log('\n===== weekly entries =====');
  console.log(J((s.quests?.weekly?.entries||[]).map(e=>({id:e.id,workId:e.workId,kind:e.kind,p:e.progress,t:e.target,rewarded:e.rewarded}))));
  console.log('\n===== sectState keys =====');
  console.log(J(cli.sectState ? Object.keys(cli.sectState) : null));
  console.log('\n===== top keys =====');
  console.log(Object.keys(s).join(','));
  cli.close();
})().catch(e => { console.error('[异常]', e.message); process.exit(1); });
