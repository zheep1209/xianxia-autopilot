'use strict';
// 持久连接监控（不调用 close()，避免内部 process.exit 中途退出）
const { GameClient } = require('./game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const deadline = Date.now() + 12 * 60 * 1000;
  while (Date.now() < deadline) {
    const kills = cli.save.bestiary?.fight_earth?.kills ?? 0;
    const w = (cli.save.quests?.weekly?.entries || []).find(x => x.id === 'w:2971:1');
    const t = cli.save.task;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    console.log(`[${ts}] 击杀=${kills} 周常=${w?.progress}/${w?.target} 工作=${t?.workId ?? '空闲'}(${t?.completed ?? 0}/${t?.quantity ?? '∞'}) reward=${w?.rewarded}`);
    if ((w?.progress ?? 0) >= (w?.target ?? 1e9)) { console.log('达标'); break; }
    await sleep(15000);
    await cli.resync();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
