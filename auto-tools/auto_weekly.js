'use strict';
// =============================================================================
// auto_weekly.js — 周常一键：领已完成周常奖励 + 下发待办周常
// -----------------------------------------------------------------------------
// 复用 daily_auto.js 导出的 stage1_claimRewards（领奖，含 daily/weekly/猎令）
// 和 stage4_weekly（下发待办周常，combat 类走地域狩猎 hunt_t_*）。
// 用法：
//   node auto_weekly.js          # 真跑：先领奖，再下发待办
//   node auto_weekly.js --dry    # 预演
//   node auto_weekly.js --claim-only  # 只领奖，不下发
// =============================================================================
const { GameClient } = require('./game_client');
const { stage1_claimRewards, stage4_weekly } = require('./daily_auto');

const ARGV = process.argv.slice(2);
const CLAIM_ONLY = ARGV.includes('--claim-only');
const log = (...a) => console.log(...a);

(async () => {
  log(`auto_weekly 启动${ARGV.includes('--dry') ? ' [预演]' : ' [真跑]'}${CLAIM_ONLY ? ' [仅领奖]' : ''}`);
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave()) { log('未收到存档帧，退出'); cli.close(); return; }

  const wk = cli.save.quests?.weekly || {};
  log(`本周 key=${wk.key ?? '?'}  endsAt=${wk.endsAt ? new Date(wk.endsAt).toLocaleString('zh-CN') : '?'}`);

  // 1) 领已完成周常（及 daily/猎令里已达标未领的，一起领掉，做在一起没问题）
  await stage1_claimRewards(cli);
  await cli.resync();

  // 2) 下发待办周常
  if (!CLAIM_ONLY) await stage4_weekly(cli);

  const entries = cli.save.quests?.weekly?.entries || [];
  const done = entries.filter(e => e.rewarded).length;
  log(`\n周常进度：${done}/${entries.length} 已领奖`);
  log('===== 周常一键完成 =====');
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
