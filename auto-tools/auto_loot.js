'use strict';
// =============================================================================
// auto_loot.js — 自动拾取落败遗落物
// 原理：服务端落败后推 lost 帧（piles=[{id,x,y}]，10 分钟窗口），
//       增量推 loot / loot_leave。走到坐标 ±1 格内，发 fight 通道
//       {c:'pickup',loot:id} 即可拾取。走 fight 通道（非 task）是网页客户端的做法。
// 用法：
//   node auto_loot.js --dry    只演示流程，不连服务器（不会踢掉正在玩的账号）
//   node auto_loot.js          连服务器，捡完当前遗落物就退出（默认，捡完可继续跑别的任务）
//   node auto_loot.js --watch  常驻守护，每 3 秒检查新遗落物（Ctrl+C 停）
// 注意：账号在别处登录（replaced）时脚本会自动停止，别和你手动玩同时开。
// =============================================================================
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { GameClient, DRY_RUN } = require('./game_client');

async function moveNear(cli, x, y, label='遗落地点', timeoutMs=15000) {
  const near = (m) => m && Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1;
  if (near(cli.save && cli.save.motion)) return true;
  console.log(`  走向${label} (${x},${y})`);
  cli.send({ t:'move', x, y, travel:true });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 500));
    await cli.resync();
    if (near(cli.save && cli.save.motion)) { console.log(`  已到${label}`); return true; }
    if (Date.now() > deadline - 6000) cli.send({ t:'move', x, y, travel:true });
  }
  console.log('  [warn] 走位超时，仍尝试拾取');
  return false;
}

async function pickAll(cli) {
  const piles = [...cli.lootPiles.values()];
  if (!piles.length) return 0;
  console.log(`发现 ${piles.length} 处遗落物`);
  let picked = 0;
  for (const p of piles) {
    if (!p || p.id === undefined) continue;
    console.log(`  遗落物 ${p.id} @(${p.x},${p.y})`);
    if (!DRY_RUN) await moveNear(cli, p.x, p.y);
    const r = await cli.fight({ c:'pickup', loot:String(p.id) });
    if (r.ok) { console.log(`  ✅ 拾取成功 ${p.id}`); picked++; }
    else console.log(`  ⚠ 拾取失败 ${p.id}: ${r.message || '?'}`);
    cli.lootPiles.delete(p.id);
  }
  return picked;
}

async function run() {
  const WATCH = process.argv.includes('--watch'); // 只有显式 --watch 才常驻；默认捡完即退

  if (DRY_RUN) {
    console.log('=== 自动拾取遗落物 [DRY 预演，不连服务器] ===');
    console.log('流程：收到 lost/loot 帧 → 记录遗落物坐标 → 走到 ±1 格内 → fight 通道发 pickup');
    console.log('  [dry] move {t:"move",x:<遗落x>,y:<遗落y>,travel:true}');
    console.log('  [dry] fight {t:"fight",req:N,cmd:{c:"pickup",loot:"<遗落id>"}}');
    console.log('  [dry] 回执 fight_result {ok:true} → resync 确认到手');
    console.log('DRY 完成。真跑用 node auto_loot.js（捡完即退）或 --watch 常驻守护。');
    return;
  }

  const cli = new GameClient();
  // replaced（别处登录）自动停止
  const origDispatch = cli._dispatch.bind(cli);
  cli._dispatch = (m) => {
    if (m.t === 'error' && /replaced|别处登录/i.test(String(m.message||m.reason||''))) {
      console.log('[停止] 账号在别处登录，脚本退出（避免互踢）');
      cli._replaced = true;
    }
    origDispatch(m);
  };

  await cli.connect();
  await cli.waitSave();
  console.log(`=== 自动拾取遗落物 === 自己 ID ${cli.selfId} 当前遗落物 ${cli.lootPiles.size} 处`);

  let picked = await pickAll(cli);
  if (!WATCH) { console.log(`本轮拾取 ${picked} 处，退出（想常驻守护用 --watch）。`); cli.close(); return; }

  console.log('常驻守护中：每 3 秒检查一次（Ctrl+C 停）…');
  let ticks = 0;
  while (!cli._replaced) {
    await new Promise(r => setTimeout(r, 3000));
    if (cli._replaced) break;
    await cli.resync();
    ticks++;
    if (cli.lootPiles.size) picked += await pickAll(cli);
    if (ticks % 20 === 0) console.log(`  [心跳] ${new Date().toLocaleTimeString('zh-CN')} 累计拾取 ${picked} 处`);
  }
  cli.close();
}

run().catch(e => { console.error('致命错误:', e); process.exit(1); });
