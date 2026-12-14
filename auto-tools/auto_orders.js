'use strict';
// =============================================================================
// auto_orders.js — 望仙镇委托全自动：抓 town 帧订单 → 递归备料 → 上交 3 单/天
// 协议全部对齐客户端真实构造：
//   town 帧 view.orders[] = {id,day,patron,level,itemId,quantity,stones}
//   交付 {c:'town_deliver',orderId,day}（校验 @main:42340）
//   采集/制作 start {c:'start',workId,quantity}，产出服务端自动回仓(storage)
//   采集产出落 carried → 需 deposit 回仓才能给制作当原料
// 用法： node auto_orders.js [--dry]
// =============================================================================
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { GameClient, DRY_RUN, count, inBag, inStore } = require('./game_client.js');
const DAY_MS = 864e5, EE = 108e5;
const gameDay = t => Math.floor((t + EE) / DAY_MS);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 成品 → 制作配方（workId / 每批原料 / 每批产出）
const RECIPES = {
  qi_pill:        { workId:'brew_qi_pill',        inputs:{ spirit_grass:2, pine_log:3 }, out:1 }, // 2原料+1燃料
  bronze_ingot:   { workId:'smelt_bronze',        inputs:{ copper_ore:1, tin_ore:1 },    out:1 },
  grilled_crucian:{ workId:'cook_grilled_crucian', inputs:{ crucian:1 },                  out:1 },
  // 备高阶单用（万一低级缺料）
  essence_pill:   { workId:'brew_essence_pill',   inputs:{ cloud_flower:2, birch_log:4 },out:1 },
  iron_ingot:     { workId:'smelt_iron',          inputs:{ iron_ore:2 },                 out:1 },
  spirit_carp_soup:{workId:'cook_spirit_carp_soup',inputs:{ spirit_carp:1, cloud_flower:1 },out:1},
};
// 原料 → 采集工作
const SOURCES = {
  spirit_grass:'gather_spirit_grass', pine_log:'cut_pine',
  copper_ore:'mine_copper', tin_ore:'mine_tin', iron_ore:'mine_iron',
  crucian:'fish_moon_lake', cloud_flower:'gather_cloud_flower',
  birch_log:'cut_birch', spirit_carp:'fish_ancient_pool',
};

let cli, townView = null;

async function waitWork(timeout) {
  const deadline = Date.now() + timeout;
  const started = Date.now();
  let ticks = 0;
  while (Date.now() < deadline) {
    if (!cli.save || !cli.save.task) {
      if (Date.now() - started > 1500) console.log(`  ✓ 工作完成（${Math.round((Date.now()-started)/1000)}s）`);
      return true;
    }
    await sleep(1000);
    await cli.resync();
    if (++ticks % 12 === 0) {
      const t = cli.save?.task || {};
      console.log(`  ⏳ ${t.workId ?? '工作'} ${t.completed ?? 0}/${t.quantity ?? '∞'}`);
    }
  }
  console.log('  [warn] 工作等待超时');
  return false;
}

async function depositCarried() {
  const bagItems = Object.entries(cli.save?.carried || {}).filter(([,v]) => v > 0);
  if (!bagItems.length) return;
  await cli.gotoWarehouse();
  const r = await cli.task({ c:'deposit' });
  if (r.ok) console.log(`  回仓: ${bagItems.map(([k,v])=>`${k}×${v}`).join(' ')}`);
}

// 等工作产出结算到账：任务从 task 变 null 那一帧产出可能还没进 carried/storage，
// 直接 count 判断会误判不齐。多 resync 几帧再判。
async function waitStock(itemId, need, tries = 10) {
  for (let i = 0; i < tries; i++) {
    await cli.resync();
    if (count(cli.save, itemId) >= need) return true;
    await sleep(600);
  }
  console.log(`    [warn] ${itemId} 产出未到账: ${count(cli.save, itemId)}/${need}`);
  return false;
}

// 递归备料：先看总量(储物袋+仓库)，缺则先备上游原料，再 start 采集/制作
async function produce(itemId, need, depth = 0) {
  const pad = '  '.repeat(depth + 1);
  const have = count(cli.save, itemId);
  if (have >= need) return true;
  const short = need - have;
  const r = RECIPES[itemId];
  if (r) {
    const batches = Math.ceil(short / r.out);
    for (const [ing, q] of Object.entries(r.inputs)) {
      if (!(await produce(ing, q * batches, depth + 1))) return false;
    }
    console.log(`${pad}制作 ${itemId} ×${batches} (${r.workId})`);
    await cli.ensureFreeSlot();
    const res = await cli.task({ c:'start', workId:r.workId, quantity:batches });
    if (!res.ok) { console.log(`${pad}  [fail] ${res.message}`); return false; }
    await waitWork(batches * 12000 + 30000);
    return await waitStock(itemId, need);
  }
  const src = SOURCES[itemId];
  if (src) {
    console.log(`${pad}采集 ${itemId} ×${short} (${src})`);
    await cli.ensureFreeSlot();
    const res = await cli.task({ c:'start', workId:src, quantity:short });
    if (!res.ok) { console.log(`${pad}  [fail] ${res.message}`); return false; }
    await waitWork(short * 6000 + 30000);
    await depositCarried();
    return await waitStock(itemId, need);
  }
  console.log(`${pad}[warn] 无生产链: ${itemId}`);
  return false;
}

(async () => {
  cli = new GameClient();
  const orig = cli._dispatch.bind(cli);
  cli._dispatch = (m) => { if (m.t === 'town') townView = m.view; return orig(m); };

  if (DRY_RUN) {
    console.log('[dry] 计划：抓今日 town 订单 → 递归备料 → 走到仓库上交 3 单');
    console.log('[dry] 备料链：聚气丹(灵草×2+灵松木×4→brew_qi_pill) / 青铜锭(铜矿+锡矿→smelt_bronze) / 烤灵鲫(灵鲫→cook_grilled_crucian)');
    console.log('[dry] 交付命令：{c:"town_deliver", orderId, day}');
    return;
  }

  await cli.connect();
  await cli.waitSave(30000);
  await cli.resync();
  await sleep(800);
  const now = cli.serverTime || Date.now();
  const today = gameDay(now);
  console.log(`今日游戏日 ${today}；存档委托日 ${cli.save?.quests?.orders?.day}`);

  if (!townView || !Array.isArray(townView.orders)) {
    console.log('[warn] 未拿到 town 订单帧，退出'); cli.close(); return;
  }
  const todayOrders = townView.orders.filter(o => o.day === today);
  // 只挑有生产链的单，按等级从低到高（材料最省）
  const doable = todayOrders.filter(o => RECIPES[o.itemId] || SOURCES[o.itemId])
                            .sort((a,b) => a.level - b.level || a.stones - b.stones);
  console.log(`今日订单 ${todayOrders.length} 单，可做 ${doable.length} 单：`);
  doable.forEach(o => console.log(`  ${o.id} ${o.patron} ${o.itemId}×${o.quantity} → ${o.stones}灵石`));

  let delivered = 0;
  for (const o of doable.slice(0, 3)) {
    if (cli._replaced) { console.log('账号被顶下线，停止'); break; }
    console.log(`\n=== 交付 ${o.id}: ${o.itemId}×${o.quantity} ===`);
    const ok = await produce(o.itemId, o.quantity);
    if (!ok) { console.log(`  [skip] ${o.itemId} 备料不齐，跳过`); continue; }
    await cli.gotoWarehouse();
    const res = await cli.task({ c:'town_deliver', orderId:o.id, day:o.day });
    if (res.ok) { delivered++; console.log(`  ✅ 交付成功：${res.message || 'ok'}`); }
    else console.log(`  [fail] 交付失败: ${res.message}`);
  }
  console.log(`\n本轮共交付 ${delivered} 单。今日委托 ${cli.save?.quests?.orders?.ids?.length ?? 0}/3。`);
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
