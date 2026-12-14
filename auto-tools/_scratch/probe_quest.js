'use strict';
// 只读探查：quest_view 返回的任务列表结构（确认周常如何下发）
const { GameClient } = require('./game_client');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  const r = await cli.task({ c:'quest_view' });
  console.log('quest_view ok:', r.ok, 'message:', r.message);
  if (r.raw) {
    // 打印回执里的关键字段
    const raw = r.raw;
    console.log('回执顶层字段:', Object.keys(raw));
    for (const k of Object.keys(raw)) {
      const v = raw[k];
      if (Array.isArray(v) || (v && typeof v === 'object')) {
        const s = JSON.stringify(v);
        console.log(k + ':', s.length > 2500 ? s.slice(0,2500)+'…' : s);
      }
    }
  }
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
