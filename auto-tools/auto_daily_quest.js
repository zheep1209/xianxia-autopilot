'use strict';
// =============================================================================
// auto_daily_quest.js — 一键完成「每日历练」（游戏内置「一键排进日程」只管非狩猎，
//   狩猎类历练要手动"去做"；这里把三类历练都逐个 quest_start → 守候进度 → 自动领奖）
//
// 实测协议（quest_start 对每日历练会自动转工作）：
//   战斗历练 fight_fire_3 → 自动前往领地狩猎 hunt_t_red_hills，进度达标后回原狩猎
//   钓鱼历练 fish_moon_lake → 自动前往钓场，钓够自动停
//   制作历练 → quest_start 起工作，完成自动停
// 工位只有 1 个（queueSlots=1），所以逐个串行：做完一项、进度达标就 stop 腾位给下一项。
//
// 用法： node auto_daily_quest.js [--dry]
// =============================================================================
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { GameClient, DRY_RUN } = require('./game_client.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ENTRIES = cli => (cli.save?.quests?.daily?.entries || []);
const PENDING = cli => ENTRIES(cli).filter(e => !e.rewarded && (e.progress ?? 0) < (e.target ?? 1e9));
const FMT = e => `${e.workId} ${e.kind} ${e.progress ?? 0}/${e.target ?? 0}`;

(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000)) { console.log('未收到存档，退出'); cli.close(); return; }

  const dayNo = Math.floor(((cli.serverTime || Date.now()) + 108e5) / 864e5);
  console.log(`每日历练 D${dayNo}，待做 ${PENDING(cli).length} 项`);
  console.log('当前工作:', cli.save?.task?.workId ?? '空闲');

  if (DRY_RUN) {
    for (const e of PENDING(cli)) console.log(`  [dry] quest_start ${e.id} (${FMT(e)})`);
    for (const e of ENTRIES(cli).filter(e => !e.rewarded && (e.progress ?? 0) >= (e.target ?? 1e9)))
      console.log(`  [dry] quest_claim ${e.id} (已完成待领)`);
    cli.close(); return;
  }

  const deadline = Date.now() + 40 * 60 * 1000;
  let round = 0;
  while (Date.now() < deadline && !cli._replaced) {
    const pend = PENDING(cli);
    if (!pend.length) { console.log('全部历练进度已满'); break; }
    round++;
    const e = pend[0];
    console.log(`\n[轮${round}] ${e.id} ${FMT(e)}`);

    // 工位有别人的活就停掉（一键做历练本就要占工位）
    await cli.ensureFreeSlot();
    const r = await cli.task({ c:'quest_start', questId:e.id });
    console.log(`  quest_start: ${r.ok ? 'ok' : r.message}`);
    if (!r.ok) { await sleep(3000); continue; }

    // 守候进度达标（战斗历练会自动打到对应领地，钓鱼会自动钓够）
    const wd = Date.now() + 12 * 60 * 1000;
    let last = -1, ticks = 0;
    while (Date.now() < wd && !cli._replaced) {
      await sleep(8000);
      await cli.resync();
      const cur = ENTRIES(cli).find(x => x.id === e.id) || e;
      const p = cur.progress ?? 0;
      if (++ticks % 2 === 0 || p !== last)
        console.log(`  进度 ${p}/${e.target} · 工作=${cli.save?.task?.workId ?? '空闲'}`);
      last = p;
      if (p >= (e.target ?? 1e9)) { console.log('  ✅ 进度达标'); break; }
      // 工作停了却没达标（补给耗尽 / 材料不足等），别干等，重排一次
      if (!cli.save?.task) { console.log('  工作已停但未达标 —— 稍后重排'); break; }
    }
    // 达标后历练可能自动接着原狩猎跑，stop 腾出工位给下一项
    if (cli.save?.task) { await cli.task({ c:'stop' }); }
  }

  // 领奖（优先自动入账，这里补领"仓库满暂存"的漏网）
  console.log('\n=== 领取奖励 ===');
  for (const e of ENTRIES(cli)) {
    if (!e.rewarded && (e.progress ?? 0) >= (e.target ?? 1e9)) {
      const r = await cli.task({ c:'quest_claim', questId:e.id });
      console.log(`  quest_claim ${e.id}: ${r.ok ? 'ok' : r.message}`);
    }
  }
  console.log('\n最终:', ENTRIES(cli).map(e => `${e.workId} ${e.progress}/${e.target}${e.rewarded ? ' ✓' : ''}`).join(' | '));
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
