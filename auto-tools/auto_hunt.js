'use strict';
// 自动狩猎：通过地域狩猎工作(hunt_t_*)打妖兽，推进战斗类周常(bestiary 击杀数即进度)。
// 关键1：独立战斗工作 fight_* 会被服务端拒(尚未开放)，地域狩猎工作 hunt_t_* 才能正常打。
// 关键2：轮询必须在同一条连接上做——game_client.close() 内含 process.exit，中途 close 会杀进程。
//         工作本身在服务端跑，断连也继续，所以 --probe 模式只下发即退也是合法的。
const { GameClient } = require('./game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DRY = process.argv.includes('--dry');
const PROBE = process.argv.includes('--probe');

// 战斗周常 workId -> 地域狩猎工作。
// 地域怪分布来自 island-chores-D7IPcKmW.js 实测（tmp_check_regions 已核）：
//   earth: t_mud_valley(earth×6)/t_meadow_west(earth×2)
//   wood:  t_forest_edge(wood×5)/t_forest_deep(fight_wood_3)
//   water: t_lake_south(water×3)/t_marsh_edge(fight_water_3)
//   metal: t_stone_edge(metal×6)/t_stone_plain(fight_metal_3)
//   fire:  t_ember_slope(fire×6)/t_red_hills(fight_fire_3)
const COMBAT_REGION = {
  fight_earth: { work: 'hunt_t_mud_valley',  territory: 't_mud_valley' },
  fight_wood:  { work: 'hunt_t_forest_edge', territory: 't_forest_edge' },
  fight_fire:  { work: 'hunt_t_ember_slope', territory: 't_ember_slope' },
  fight_metal: { work: 'hunt_t_stone_edge',  territory: 't_stone_edge' },
  fight_water: { work: 'hunt_t_lake_south',  territory: 't_lake_south' },
};

async function main() {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();

  // 1) 找战斗类周常目标
  const weekly = cli.save.quests?.weekly?.entries || [];
  const cb = weekly.find(e => e.kind === 'combat' && !e.rewarded && e.progress < e.target);
  if (!cb) { console.log('没有未完成的战斗周常，退出'); cli.close(); return; }
  const track = cb.workId;                       // fight_earth
  const region = COMBAT_REGION[track] || COMBAT_REGION.fight_earth;
  const target = cb.target;
  let kills = cli.save.bestiary?.[track]?.kills ?? 0;
  const need = Math.max(1, target - kills);
  console.log(`周常 ${track}: 进度 ${cb.progress}/${target}, 图鉴击杀 ${kills}, 还需 ${need}`);
  console.log(`地域工作 ${region.work} (领地 ${region.territory})`);

  const care = cli.save.huntCare ?? { pill:.2, manaPill:0, calmPill:0, calmManaPill:0, rest:.5, restTo:.7, retreat:.2 };
  const task = cli.save.task;
  console.log(`当前工位: ${task ? task.workId + ' ×' + (task.quantity ?? '∞') : '空闲'}`);

  if (DRY) {
    console.log(`[dry] ${task ? 'queue_add' : 'start'} ${region.work} ×${need}${task ? ' auto:true' : ' care:' + JSON.stringify(care)}`);
    cli.close(); return;
  }

  let r;
  if (task) {
    // 工位被占(如烹饪周常) -> 排进队列，不打断
    r = await cli.task({ c:'queue_add', workId:region.work, quantity:need, auto:true });
    console.log(`queue_add ${region.work} ×${need}: ${r.ok ? 'ok' : 'fail(' + r.message + ')'}`);
  } else {
    // 工位空闲 -> 直接 start，带服丹调息配置
    r = await cli.task({ c:'start', workId:region.work, quantity:need, care });
    console.log(`start ${region.work} ×${need}: ${r.ok ? 'ok' : 'fail(' + r.message + ')'}`);
  }
  // --probe 只下发不监控（服务端会继续跑），下发完即退
  if (!r.ok || PROBE) { cli.close(); return; }

  // 2) 持久单连接轮询监控（不 new 新连接、不中途 close，避免 process.exit 杀进程）
  console.log('进入监控（每 8s 读一次存档，达标或被踢自动退出）…');
  const deadline = Date.now() + 15 * 60 * 1000;
  let last = kills;
  while (Date.now() < deadline) {
    await sleep(8000);
    if (cli._replaced) { console.log('账号在别处登录，停止监控'); break; }
    await cli.resync();
    const cur = cli.save?.bestiary?.[track]?.kills ?? 0;
    const t2 = cli.save?.task?.workId;
    const prog = (cli.save?.quests?.weekly?.entries || []).find(x => x.id === cb.id)?.progress;
    if (cur !== last || !t2) console.log(`击杀 ${last}→${cur}, 周常 ${prog}/${target}, 当前工作 ${t2 ?? '空闲'}`);
    last = cur;
    if (cur >= target || prog >= target) { console.log(`达标: 击杀 ${cur}, 周常 ${prog}/${target}`); break; }
    if (!t2) { console.log('工作已停止（可能补给耗尽），结束监控'); break; }
  }
  cli.close();
}
main().catch(e => { console.error('[fatal]', e); process.exit(1); });
