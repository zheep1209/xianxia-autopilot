'use strict';
// =============================================================================
// auto_waystation.js — 零灵石纯步行点亮全部驿台
//
// 为什么这么做：
//   点亮规则 = 走到驿台所属格切比雪夫 reach(3) 格内，服务端自动写
//   save.unlockedWaystations。不需要按按钮，也不消耗任何灵石。
//   烧灵石的只有 waystation_teleport（传送阵直达）和 rec_talisman，本脚本一概不发。
//
// 路线来源：15 座驿台坐标固定（island-chores 的 fN 表），
//   不允许互传时"点亮全部"就是 TSP；Held-Karp 精确解总长 2580.9 格，
//   该顺序见 ROUTE。坐标是相对望仙镇主阵的偏移，绝对坐标 = spawn + 偏移
//   （spawn 由 welcome 帧给出，缺省 512,512 —— 与 game_client 的仓库坐标推算一致）。
//
// 用法：
//   node auto_waystation.js --dry     只打印计划，不连服务器、不发包
//   node auto_waystation.js --list    只读：查当前点亮状态 + 坐标表，走完就退
//   node auto_waystation.js           真跑（会发 move，移动角色）
// =============================================================================
const { GameClient } = require('./game_client');

const ARGV = process.argv.slice(2);
const DRY = ARGV.includes('--dry');
const LIST_ONLY = ARGV.includes('--list');

// 坐标 = 相对望仙镇主阵的偏移（单位：格）。wards 后 5 座是元婴外环。
// reach = 3（切比雪夫）：走到目标格周围 3 格内即自动点亮。
const WS = {
  ws_town:           { name: '望仙镇主阵', x:   -6, y:    0 },
  ws_west_forest:    { name: '若木驿台',   x: -146, y:  -16 },
  ws_sw_stele:       { name: '断碑驿台',   x: -128, y:  160 },
  ws_south_crater:   { name: '炎谷驿台',   x:   32, y:  186 },
  ws_east_ferry:     { name: '云渡驿台',   x:  164, y:  -26 },
  ws_north_plateau:  { name: '云台驿台',   x:   14, y: -220 },
  ws_east_isle:      { name: '云岛驿台',   x:  282, y:  -58 },
  ws_se_shoal:       { name: '沉舟驿台',   x:  230, y:  198 },
  ws_south_volcano:  { name: '南荒驿台',   x:   52, y:  260 },
  ws_sw_float:       { name: '浮石驿台',   x: -236, y:  232 },
  ws_yy_north:       { name: '北冥驿台',   x:    0, y: -390 },
  ws_yy_east:        { name: '仙屿驿台',   x:  388, y:   32 },
  ws_yy_south:       { name: '南离驿台',   x:   46, y:  404 },
  ws_yy_sw:          { name: '坤岳古驿 ',  x: -326, y:  330 },
  ws_yy_west:        { name: '建木古驿',   x: -386, y:  -36 },
};

// Held-Karp 精确最优顺序（起点望仙镇，总长 2580.9 格，零灵石）
const ROUTE = [
  'ws_west_forest', 'ws_yy_west', 'ws_yy_sw', 'ws_sw_float', 'ws_sw_stele',
  'ws_south_crater', 'ws_south_volcano', 'ws_yy_south', 'ws_se_shoal',
  'ws_yy_east', 'ws_east_isle', 'ws_east_ferry', 'ws_north_plateau', 'ws_yy_north',
];

const REACH = 3;      // t_.reach，切比雪夫
const SAFE  = 2;      // 实际停在 2 格内，留一格容差
const WALK_SPEED = 4; // 步行基准 4 格/秒（筑基后御剑 6，脚本按实际 speed 自适应）

const sleep = ms => new Promise(r => setTimeout(r, ms));
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// 浏览器端和脚本不能同时在线，谁后连谁顶谁。
// 被顶（code=replaced）后不要整趟报废，等几秒重连、接着跑。
async function connectWithRetry(tries = 8) {
  for (let i = 0; i < tries; i++) {
    const c = new GameClient();
    try {
      await c.connect();
      await c.waitSave();
      if (!c._replaced && c.save) return c;
      console.log(`  第 ${i + 1} 次连上但被顶号，${4}s 后重连`);
    } catch (e) {
      console.log(`  第 ${i + 1} 次连接失败(${e && e.message})，${4}s 后重连`);
    }
    try { c.close(); } catch {}
    await sleep(4000);
  }
  return null;
}

// 按 motion 的 waypoints 插值当前位置。
// 关键：服务端把 waypoints 编码成【扁平数字数组】[x1,y1,x2,y2,...]，
// 客户端按 e+=2 读（index 里 nve() 就是这么写的）。当成 {x,y} 对象解析会得到 NaN。
function motionPos(m, now) {
  if (!m) return null;
  const wps = Array.isArray(m.waypoints) ? m.waypoints : [];
  if (wps.length < 2 || !(m.speed > 0)) return { x: m.x, y: m.y };
  let t = (now - m.startAt) / 1000;
  if (t <= 0) return { x: m.x, y: m.y };
  let cx = m.x, cy = m.y;
  for (let i = 0; i + 1 < wps.length; i += 2) {
    const wx = wps[i], wy = wps[i + 1];
    const d = Math.hypot(wx - cx, wy - cy);
    const dt = d / m.speed;
    if (t < dt) {
      const r = d === 0 ? 0 : t / dt;
      return { x: cx + (wx - cx) * r, y: cy + (wy - cy) * r };
    }
    t -= dt; cx = wx; cy = wy;
  }
  return { x: cx, y: cy };
}
const pos = (m, now) => motionPos(m, now);
function isMoving(m) {
  return !!(m && Array.isArray(m.waypoints) && m.waypoints.length >= 2 && m.speed > 0);
}

function unlocked(save) {
  const arr = save?.unlockedWaystations;
  return new Set(Array.isArray(arr) ? arr : []);
}
function isUnlocked(save, id) {
  if (id === 'ws_town') return true;
  return unlocked(save).has(id);
}

async function main() {
  let anchor = { x: 512, y: 512 }; // 真跑时用 welcome 帧的 spawn 覆盖

  if (DRY) {
    console.log('========== 驿台点亮计划（--dry，未连服务器） ==========');
    console.log(`基准点（望仙镇主阵）：(${anchor.x}, ${anchor.y})  ← 真跑时用 welcome 帧的 spawn\n`);
    let cur = { x: anchor.x + WS.ws_town.x, y: anchor.y + WS.ws_town.y };
    let total = 0;
    console.log(' #  目标驿台     绝对坐标        距上一点   累计');
    ROUTE.forEach((id, i) => {
      const w = WS[id];
      const tx = anchor.x + w.x, ty = anchor.y + w.y;
      const d = Math.hypot(tx - cur.x, ty - cur.y);
      total += d; cur = { x: tx, y: ty };
      console.log(` ${String(i + 1).padStart(2)}  ${w.name.padEnd(9)} (${String(tx).padStart(4)}, ${String(ty).padStart(4)})   ${d.toFixed(1).padStart(7)}格 ${total.toFixed(0).padStart(6)}格`);
    });
    console.log(`\n总步行 ${total.toFixed(1)} 格 · 步行4格/秒 ≈ ${fmt(total / WALK_SPEED)} · 灵石消耗 0`);
    console.log('（起点按主阵算；真跑时第一段从角色当前所在格起算，会略有偏差）');
    return;
  }

  let cli = await connectWithRetry();
  if (!cli) { console.log('连不上服务器（多次重连均失败），退出'); return; }

  anchor = cli.spawn && typeof cli.spawn.x === 'number' ? cli.spawn : { x: 512, y: 512 };
  if (!cli.save) { console.log('没拿到存档帧，退出'); cli.close(); return; }

  const abs = id => ({ id, ...WS[id], ax: anchor.x + WS[id].x, ay: anchor.y + WS[id].y });

  // --list：只读
  if (LIST_ONLY) {
    console.log('========== 驿台状态（只读） ==========');
    console.log(`基准点 ${anchor.x},${anchor.y}`);
    const done = unlocked(cli.save);
    for (const id of Object.keys(WS)) {
      const w = abs(id);
      console.log(` ${isUnlocked(cli.save, id) ? '✓已亮' : '·未亮'}  ${w.name.padEnd(9)} ${id.padEnd(18)} 绝对(${w.ax},${w.ay})`);
    }
    console.log(`\n已点亮 ${[...done].length} / ${Object.keys(WS).length - 1}（不含望仙镇主阵）`);
    cli.close();
    return;
  }

  // 真跑：先腾出工位，否则 move 会被当前工作占位挡掉
  if (cli.save.task) {
    console.log(`工位被 ${cli.save.task.workId ?? '工作'} 占用，先 stop`);
    await cli.task({ c: 'stop' });
    await sleep(800);
    await cli.resync();
  }

  console.log('========== 开始点亮驿台（纯步行，零灵石） ==========');
  const todo = ROUTE.filter(id => !isUnlocked(cli.save, id));
  if (todo.length === 0) { console.log('全部驿台已点亮，无需行动'); cli.close(); return; }
  console.log(`待点亮 ${todo.length} / ${ROUTE.length} 座\n`);

  let moved = 0;
  const t0 = Date.now();
  let aborted = false;

  for (let i = 0; i < todo.length; i++) {
    if (aborted) break;
    const w = abs(todo[i]);
    let p = pos(cli.save.motion, Date.now()) || { x: anchor.x, y: anchor.y };
    const dist = Math.hypot(w.ax - p.x, w.ay - p.y);
    const etaSec = Math.max(3, dist / (cli.save.motion?.speed > 0 ? cli.save.motion.speed : WALK_SPEED));
    console.log(`[${i + 1}/${todo.length}] → ${w.name} 绝对(${w.ax},${w.ay}) 距 ${dist.toFixed(0)} 格 ≈ ${fmt(etaSec)}`);

    // 已经点亮的跳过
    if (isUnlocked(cli.save, todo[i])) { console.log('  已点亮，跳过'); continue; }

    // 发车：必须带 travel:true —— 服务端对普通 move 有距离上限，
    // 超出直接回 move_refused「那里太远，请从舆图选择地点前往」。
    cli.send({ t: 'move', x: w.ax, y: w.ay, travel: true });

    const deadline = Date.now() + etaSec * 1000 * 2 + 90000;
    let ok = false, lastResend = Date.now(), lastPrint = 0;

    while (Date.now() < deadline) {
      await sleep(500);
      if (cli._replaced) {
        console.log('  ! 被顶号，重连中…');
        try { cli.close(); } catch {}
        const nc = await connectWithRetry(4);
        if (!nc) { console.log('  ✗ 重连失败，停止'); aborted = true; break; }
        cli = nc;
        // 重连后角色可能已被挪回原地，补发一次目的地
        const q2 = pos(cli.save.motion, Date.now());
        if (!q2 || cheb(q2, { x: w.ax, y: w.ay }) > SAFE)
          cli.send({ t: 'move', x: w.ax, y: w.ay, travel: true });
        lastResend = Date.now();
        continue;
      }
      await cli.resync();
      if (!cli.save) continue;
      if (isUnlocked(cli.save, todo[i])) { ok = true; break; }

      const q = pos(cli.save.motion, Date.now());
      const atSpot = q && cheb(q, { x: w.ax, y: w.ay }) <= SAFE;

      // 到跟前后不要反复发 move —— 频繁重发会让角色一直处于"移动中"，
      // 服务端判定点亮需要角色稳定停在 reach 内。这里只静等 + resync。
      if (!atSpot && !isMoving(cli.save.motion) && Date.now() - lastResend > 15000) {
        cli.send({ t: 'move', x: w.ax, y: w.ay, travel: true });
        lastResend = Date.now();
      }
      if (Date.now() - lastPrint > 15000) {
        lastPrint = Date.now();
        const n = pos(cli.save.motion, Date.now());
        const left = n ? Math.hypot(w.ax - n.x, w.ay - n.y) : -1;
        if (left > 2) console.log(`     行进中 剩 ${left.toFixed(0)} 格`);
        else console.log(`     已到附近，等点亮回写…`);
      }
    }

    if (ok) { moved++; console.log(`  ✓ ${w.name} 已点亮（累计 ${moved} 座）`); }
    else {
      // 超时不等于失败：服务端写入 unlockedWaystations 后，本地 save 回写有延迟，
      // 上一轮 8 座全报"超时"，但结束时一查是 14/14。这里补一次宽限复查。
      let late = false;
      for (let g = 0; g < 6; g++) {
        await sleep(4000);
        try { await cli.resync(); } catch {}
        if (cli.save && isUnlocked(cli.save, todo[i])) { late = true; break; }
      }
      if (late) { moved++; console.log(`  ✓ ${w.name} 已点亮（延迟回写，累计 ${moved} 座）`); }
      else console.log(`  ✗ ${w.name} 复查仍未点亮，继续下一座`);
    }
  }

  // 收尾：回望仙镇
  try {
    const back = abs('ws_town');
    const p = pos(cli.save.motion, Date.now());
    if (p && cheb(p, { x: back.ax, y: back.ay }) > 8) {
      console.log('\n走回望仙镇…');
      cli.send({ t: 'move', x: back.ax, y: back.ay, travel: true });
      const dl = Date.now() + 120000;
      while (Date.now() < dl) {
        await sleep(600); await cli.resync();
        const q = pos(cli.save.motion, Date.now());
        if (q && cheb(q, { x: back.ax, y: back.ay }) <= 4 && !isMoving(cli.save.motion)) break;
      }
    }
  } catch {}

  console.log(`\n========== 完成 ==========`);
  console.log(`点亮 ${moved} 座 · 用时 ${fmt((Date.now() - t0) / 1000)} · 灵石消耗 0`);
  const done = unlocked(cli.save);
  console.log(`当前已点亮 ${done.size} / ${ROUTE.length}`);
  cli.close();
}

function fmt(s) {
  s = Math.round(s);
  if (s < 60) return `${s} 秒`;
  return `${Math.floor(s / 60)} 分 ${String(s % 60).padStart(2, '0')} 秒`;
}

main().catch(e => { console.error('[fatal]', e && e.message); process.exit(1); });


