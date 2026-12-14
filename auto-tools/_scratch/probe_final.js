'use strict';
const fs = require('fs');
const { GameClient, count } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  const ok = await cli.waitSave(30000);
  if (!ok || !cli.save) {
    console.log('未拿到存档, 退出。connect=' + cli.handshakeDone);
    console.log('close 帧已收到, 说明服务端把旧连接踢了 — 稍后重连即可');
    cli.close(); return;
  }
  const s = cli.save;
  console.log('=== 当前周常 ===');
  for (const e of (s.quests?.weekly?.entries || [])) {
    console.log(`  ${e.id} ${e.workId}: ${e.progress}/${e.target} claimed=${e.claimed ?? e.rewarded ?? '-'}`);
  }
  console.log('当前工作:', JSON.stringify(s.task && {workId:s.task.workId,completed:s.task.completed,quantity:s.task.quantity,stopped:s.task.stopped}));
  console.log('药膳:', count(s,'bone_crucian_broth'), '灵石:', s.currency?.spiritStones ?? s.spiritStones);

  // quest_claim 协议格式
  const idx = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
  for (const kw of ['c:`quest_claim`', 'case`quest_claim`']) {
    const p = idx.indexOf(kw);
    if (p >= 0) console.log('\n=== ' + kw + ' @' + p + ' ===\n' + idx.slice(Math.max(0,p-200), p+700).replace(/\n/g,' '));
  }
  cli.close();
})().catch(e => { console.error(e); process.exit(1); });
