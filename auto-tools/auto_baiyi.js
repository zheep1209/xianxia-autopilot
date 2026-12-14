'use strict';
// =============================================================================
// auto_baiyi.js — 自动百艺 v2（全面发展 + 采集自动最高档 + 防离线兜底）
// -----------------------------------------------------------------------------
// 需求（用户 m00611 / m00613）：
//   1) 每门百艺都蹭到（全面发展）：有日程工作的技能各排一段工作练级；
//      没有日程工作的技能（强化/制作/种田/畜牧）如实提示，不瞎排。
//   2) 采集类（割草/采药/伐木/采矿/钓鱼）自动检测当前技能等级允许的【最高档】
//      资源点，quantity:null 无限刷经验 —— 既刷得最多，又让队列常驻不被判离线。
//   3) 防离线：队列末尾永远留一个「当前最高采集技能」的无限工作兜底，
//      配合 game_client 的 5s ping 保活，服务端不会判定挂机离线。
//
// 岗位只有 1 个（queueSlots=1）：首位用 start，其余 queue_add 由服务端依次做。
// 若当前工位正被一个无限工作占着（quantity:null），先 stop 腾位再重建队列，
// 否则新队列会被它永远挡在后面。
//
// 岛图档位（lv45+ 的采药/伐木/采矿高级点）默认不启用，因为存档无明确解锁字段、
// 角色当前技能等级也够不到；需要时加 --island 才会把岛图档纳入选档。
//
// 职责边界：任务进度靠 quest_start（daily 一键链首步负责），本脚本普通队列
//   不推进任务；检测到待做任务会提示先跑「一键清日常」。
//
// 用法： node auto_baiyi.js [--dry] [--island]
// =============================================================================
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { GameClient, DRY_RUN, count } = require('./game_client.js');

const ALLOW_ISLAND = process.argv.includes('--island');
// --gather=<herbalism|woodcutting|mining|fishing>：只做单门采集，quantity:null 无限执行（不消耗材料）
const GATHER_ONLY = (process.argv.find(a => a.startsWith('--gather=')) || '').slice('--gather='.length) || null;
const GATHER_BATCH = 30; // 每门采集（非兜底门）有限刷量，纯蹭经验，不贪多

const log = (...a) => console.log(...a);

const SKILL_CN = {
  herbalism:'采药', woodcutting:'伐木', mining:'采矿', fishing:'钓鱼',
  alchemy:'炼丹', cooking:'烹饪', smithing:'锻造', crafting:'制作',
  enhancing:'强化', talismans:'制符', farming:'种田', husbandry:'畜牧',
};

// ---- 经验 → 等级（升2级需100，99级前每级约+12%，99级后+14.5%）----
function expToLevel(exp) {
  if (!exp || exp < 100) return 1;
  let lv = 1, need = 100, cum = 0;
  while (lv < 99 && exp >= cum + need) { cum += need; lv++; need = Math.ceil(need * 1.12); }
  if (lv >= 99) {
    let post = Math.max(1, Math.round(cum * 0.1));
    while (exp >= cum + post) { cum += post; lv++; post = Math.ceil(post * 1.145); }
  }
  return lv;
}

// ---- 采集档位表（来自 island-chores；island:true 表示需到对应岛图）----
const GATHER_TIERS = {
  herbalism: [
    { id:'gather_spirit_grass', lv:1 }, { id:'gather_cloud_flower', lv:15 },
    { id:'gather_red_reishi', lv:30 },
    { id:'gather_nineleaf_ginseng', lv:45, island:true },
    { id:'gather_snow_lotus', lv:60, island:true },
    { id:'gather_taixu_lingzhi', lv:70, island:true },
  ],
  woodcutting: [
    { id:'cut_pine', lv:1 }, { id:'cut_birch', lv:15 }, { id:'cut_bamboo', lv:30 },
    { id:'cut_ancient_sandalwood', lv:45, island:true },
    { id:'cut_thunderstruck_wood', lv:60, island:true },
    { id:'cut_jianmu_wood', lv:70, island:true },
  ],
  mining: [
    { id:'mine_copper', lv:1 }, { id:'mine_tin', lv:1 },
    { id:'mine_iron', lv:15 }, { id:'mine_darkiron', lv:30 },
    { id:'mine_purple_gold', lv:45, island:true },
    { id:'mine_geng_gold', lv:60, island:true },
    { id:'mine_xuanming', lv:70, island:true },
  ],
  fishing: [
    { id:'fish_moon_lake', lv:1 }, { id:'fish_creek_shoal', lv:15 },
    { id:'fish_marsh_reeds', lv:30 }, { id:'fish_ancient_pool', lv:45 },
    { id:'fish_snow_brook', lv:45 }, { id:'fish_cloud_pool', lv:60 },
    { id:'fish_beiming_abyss', lv:70 },
  ],
};
const GATHER_ORDER = ['herbalism', 'woodcutting', 'mining', 'fishing'];

// 技能等级允许的最高可达档（岛图按开关决定）
function pickTier(skillLv, tiers) {
  let best = null;
  for (const t of tiers) {
    if (t.lv > skillLv) continue;
    if (t.island && !ALLOW_ISLAND) continue;
    if (!best || t.lv >= best.lv) best = t; // 同级取后者
  }
  return best;
}

// ---- 构建队列 ----
function buildQueue(cli) {
  const s = cli.save;
  const lv = k => expToLevel((s.skills || {})[k] || 0);
  const q = []; // {workId, qty, label, tier}
  const notes = [];

  // 单门无限采集（--gather=xxx）：不消耗材料，直接排一个 quantity:null 的采集工作，不做别的。
  if (GATHER_ONLY) {
    if (!GATHER_TIERS[GATHER_ONLY]) {
      return { q, notes: [`未知采集门类 ${GATHER_ONLY}（可选：${GATHER_ORDER.join(' / ')}）`], topSkill: null, topLv: -1 };
    }
    const t = pickTier(lv(GATHER_ONLY), GATHER_TIERS[GATHER_ONLY]);
    if (!t) {
      return { q, notes: [`${SKILL_CN[GATHER_ONLY]} Lv${lv(GATHER_ONLY)} 暂无可达档位`], topSkill: GATHER_ONLY, topLv: lv(GATHER_ONLY) };
    }
    q.push({ workId:t.id, qty:null,
      label:`${SKILL_CN[GATHER_ONLY]} ${t.id}·Lv${t.lv}档【无限采集】(技能Lv${lv(GATHER_ONLY)})`, tier:0 });
    return { q, notes, topSkill: GATHER_ONLY, topLv: lv(GATHER_ONLY) };
  }

  // 任务提示：任务进度靠 quest_start，本队列不推进；有待做任务先跑一键清日常
  let pendingQuests = 0;
  for (const g of ['daily', 'weekly']) {
    for (const e of ((s.quests?.[g]?.entries) || [])) {
      if (e.rewarded) continue;
      if ((e.progress ?? 0) < (e.target ?? 0)) pendingQuests++;
    }
  }
  if (pendingQuests > 0)
    notes.push(`检测到 ${pendingQuests} 项待做历练/周常——进度靠 quest_start 推进，建议先点「一键清日常」；练级队列不会推进任务进度。`);

  // 1) 采集四门：每门按等级自动选最高可达档，各刷 GATHER_BATCH 蹭经验。
  //    技能等级最高的那门留作「无限兜底」，最后入队（见第 4 步）。
  let topSkill = null, topLv = -1;
  for (const k of GATHER_ORDER) {
    const l = lv(k);
    if (l > topLv) { topLv = l; topSkill = k; }
  }
  for (const k of GATHER_ORDER) {
    if (k === topSkill) continue;
    const t = pickTier(lv(k), GATHER_TIERS[k]);
    if (!t) { notes.push(`${SKILL_CN[k]} Lv${lv(k)} 暂无可达档位（岛图档需 --island）`); continue; }
    q.push({ workId:t.id, qty:GATHER_BATCH,
      label:`${SKILL_CN[k]} ${t.id}·Lv${t.lv}档 ×${GATHER_BATCH}(技能Lv${lv(k)})`, tier:1 });
  }

  // 2) 二产炼丹（修为命脉）——按灵草/灵松木库存 + 剩余丹药额度定量
  const grass = count(s, 'spirit_grass'), pine = count(s, 'pine_log');
  let half = s.pillAllowance?.halfUnits ?? 0;
  const DAY = 864e5, EE = 108e5, today = Math.floor(((cli.serverTime || Date.now()) + EE) / DAY);
  const diff = Math.max(0, today - (s.pillAllowance?.day ?? 0));
  if (diff > 0) half = Math.max(half, Math.min(300, half + Math.min(3, diff) * 100));
  const quota = Math.floor(half / 2);
  const brewBatches = Math.min(quota, Math.floor(grass / 2), Math.floor(pine / 3), 30);
  if (brewBatches > 0) q.push({ workId:'brew_qi_pill', qty:brewBatches,
    label:`炼丹×${brewBatches}(额度${quota})`, tier:2 });
  else notes.push(`炼丹材料不足/无额度（灵草${grass} 灵松木${pine} 额度${quota}），跳过`);

  // 3) 三产铸锭——锻造<30 且矿石有盈余才排；丝线/符纸/装备锻造纯亏，永不入队
  const smithLv = lv('smithing');
  const ore = count(s, 'copper_ore') + count(s, 'tin_ore');
  if (smithLv < 30 && ore > 20) {
    const batches = Math.min(20, count(s, 'copper_ore'), count(s, 'tin_ore'));
    if (batches > 0) q.push({ workId:'smelt_bronze', qty:batches,
      label:`铸锭×${batches}(锻造Lv${smithLv})`, tier:3 });
  }

  // 4) 无限兜底（防离线）：当前技能最高的采集门 → 最高可达档，quantity:null 常驻。
  //    必须放最后，后面的有限工作才不会被无限档挡住。
  if (topSkill) {
    const t = pickTier(lv(topSkill), GATHER_TIERS[topSkill]);
    if (t) q.push({ workId:t.id, qty:null,
      label:`${SKILL_CN[topSkill]} ${t.id}·Lv${t.lv}档【无限兜底·防离线】(技能Lv${lv(topSkill)})`, tier:0 });
  }

  // 无日程工作的技能提示（强/制/农/牧，以及材料不足时的烹饪/制符）
  const noWork = ['crafting', 'enhancing', 'farming', 'husbandry'];
  for (const k of noWork) notes.push(`${SKILL_CN[k]} 无对应日程工作（需强化装备/种植/饲养等其他途径），本脚本不排`);

  return { q, notes, topSkill, topLv };
}

(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000)) { log('未收到存档，退出'); cli.close(); return; }

  const { q, notes, topSkill, topLv } = buildQueue(cli);
  const tierName = {0:'兜底', 1:'一产', 2:'二产', 3:'三产'};

  log(`\n=== 自动百艺 v2${ALLOW_ISLAND ? '（含岛图档）' : ''}${GATHER_ONLY ? `（单门无限采集：${SKILL_CN[GATHER_ONLY] || GATHER_ONLY}）` : ''} ===`);
  for (const n of notes) log(`  ℹ ${n}`);
  log(`\n练级队列（共 ${q.length} 项，首位 start 其余 queue_add）：`);
  q.forEach((w, i) => log(`  ${i + 1}. [${tierName[w.tier] || w.tier}] ${w.workId} ×${w.qty ?? '∞'}  ${w.label}`));
  if (GATHER_ONLY) log(`\n单门无限采集：${SKILL_CN[topSkill] || '?'} Lv${topLv} → 只排这一个工作，quantity:null 一直采，不消耗材料。`);
  else log(`\n采集最高档策略：技能最高的「${SKILL_CN[topSkill] || '?'} Lv${topLv}」→ 无限刷最高可达档，队列常驻防离线。`);

  if (DRY_RUN) { log('\n[dry] 预演结束，未下发任何写命令'); cli.close(); return; }
  if (!q.length) { log('队列为空，退出'); cli.close(); return; }

  // 无论当前是有限工作还是无限工作，一律先 stop 腾位，从头重建完整队列：
  //  - 无限工作会永远挡住后面入队项；
  //  - 有限工作若不 stop，会与队列首项重复且顺序不可控。
  let occupied = !!(cli.save && cli.save.task);
  if (occupied) {
    const cur = cli.save.task;
    log(`\n当前工位有工作（${cur.workId} ${cur.completed ?? 0}/${cur.quantity ?? '∞'}），先 stop 腾位以重建完整队列`);
    const r = await cli.task({ c:'stop' });
    log(`  stop: ${r.ok ? 'ok' : r.message}`);
    occupied = false;
  }

  log('\n下发队列：');
  for (let i = 0; i < q.length; i++) {
    const w = q[i];
    // 注意：服务端协议校验规定 queue_add 只有战斗/狩猎类工作（Ja(workId)!=null）
    // 才接受 auto:true；采集/生产类带 auto:true 会被判 bad_message。故此处不带 auto。
    const cmd = (!occupied && i === 0)
      ? { c:'start', workId:w.workId, quantity:w.qty }
      : { c:'queue_add', workId:w.workId, quantity:w.qty };
    const r = await cli.task(cmd);
    log(`  ${cmd.c} ${w.workId} ×${w.qty ?? '∞'}：${r.ok ? 'ok' : `fail(${r.message})`}`);
    if (!r.ok) break;
  }
  log('\n已把百艺队列交给服务端；走位/回仓/离线衔接由服务端负责，队列末尾无限档 + 5s ping 保活防离线。');
  const t = cli.save?.task;
  log('当前工作：', t ? `${t.workId} ${t.completed ?? 0}/${t.quantity ?? '∞'}` : '（排队中）');
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
