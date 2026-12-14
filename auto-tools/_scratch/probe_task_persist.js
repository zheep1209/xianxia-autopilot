'use strict';
// 只读探针：验证「打5只→切别的任务→回来」时，任务计数 completed/quantity 是否存在存档里、是否会被保留。
// 不修改任何状态，只 resync 当前存档 + 翻活动历史。
const { GameClient } = require('./game_client');
const J = v => { const s = JSON.stringify(v, null, 2); return s === undefined ? String(v) : s; };
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  const s = cli.save;

  console.log('===== 当前 task（工作计数就在这里）=====');
  console.log(J(s.task) || '（空闲，无 task）');

  console.log('\n===== task 里跟数量相关的键 =====');
  if (s.task) {
    for (const k of Object.keys(s.task)) {
      if (/count|num|done|complete|progress|quan|cycle|total|goal|killed|target/i.test(k)) {
        console.log(`  ${k} = ${J(s.task[k])}`);
      }
    }
  }

  console.log('\n===== huntReport（狩猎汇总）=====');
  console.log(J(s.huntReport));

  console.log('\n===== 最近 12 条活动（含 workId / 击杀计数）=====');
  const acts = (s.activityHistory || []).slice(-12);
  for (const e of acts) console.log(J(e).replace(/\n\s*/g, ' ').slice(0, 400));

  console.log('\n===== 活动里带 completed/count/quantity 的条目 =====');
  (s.activityHistory || []).forEach((e, i) => {
    const str = J(e);
    if (/completed|quantity|count|kills|击杀|轮/.test(str)) {
      console.log(`  #${i}: ${str.replace(/\n\s*/g, ' ').slice(0, 300)}`);
    }
  });

  cli.close();
})().catch(e => { console.error('[异常]', e); process.exit(1); });
