'use strict';
// =============================================================================
// daily_auto.js — 每日一键挂机总控
// -----------------------------------------------------------------------------
// 把"每日丹药晋级循环之外的所有日常"打包成一个脚本：
//   1) 领取已完成任务的奖励（quest_claim / bounty_claim / mail_claim）
//   2) 收藏精通一键加点（mastery_apply）
//   3) 宗门差事交付（sect_deliver）+ 周常乘数
//   4) 周常任务下发（quest_start / quest_queue）
//   5) 吐纳攒修为（meditate）
//   6) 兜底挂机：采当前境界炼丹材料 / 练短板技能
//
// 协议全部来自客户端打包 JS 逆向（index-BLs62wmU.js），非猜测。
// 用法：
//   node daily_auto.js            # 真跑（全部阶段）
//   node daily_auto.js --dry      # 预演，只打印不发写命令
//   node daily_auto.js --only=1,2 # 只跑指定阶段（逗号分隔）
//   阶段编号：0=首领召唤确认 1=领奖 2=精通 3=宗门 4=周常 5=吐纳 6=挂机采集
// 注：「一键清日常」链只调用 0,1,3 —— 精通加点由用户自己手动点，吐纳/挂机也不代劳，
//    日常链最后接的是 auto_baiyi.js（百艺挂机）。本脚本的完整阶段能力保留，随时可单独用。
// =============================================================================
const { GameClient, DRY_RUN, inBag, inStore, count, withdrawNeed } = require('./game_client');
// 新引擎：完整递归反推（采集基础材料 → 制作中间产物 → 回仓 → 下发）
const { planWork, executePlan } = require('./material_engine');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ARGV = process.argv.slice(2);
const ONLY = (ARGV.find(a => a.startsWith('--only=')) || '').split('=')[1] || null;
const STAGES = ONLY ? new Set(ONLY.split(',').map(s => +s.trim())) : null;
const want = n => !STAGES || STAGES.has(n);

const log = (...a) => console.log(...a);
const J = v => { try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch { return String(v); } };

// 境界炼丹配方（与 auto_pill.js CFG 对齐，用于兜底挂机选料）
const GATHER_BY_REALM = {
  ningqi:   ['gather_spirit_grass', 'cut_pine'],
  zhuji:    ['gather_cloud_flower', 'cut_birch'],
  jindan:   ['gather_nineleaf_ginseng', 'cut_ancient_sandalwood'],
  yuanying: ['gather_snow_lotus', 'cut_thunderstruck_wood'],
};

// -----------------------------------------------------------------------------
// 收藏精通点数公式（逆向自 island-chores-D7IPcKmW.js 的 jo/Ao/Mo/Fn/Po）
//   Mo(总点) = Σ_counts jo(count, 品质) + Fn(妖兽志)
//   jo = [1×(≥1)+1×(≥10)+2×(≥100)+3×(≥1e3)+5×(≥1e4)+8×(≥1e5)+12×(≥1e6)+18×(≥1e7)] × 品质倍率
//   Fn = Σ_妖兽 (1 + Σ_{kills达标档} 增量)，增量 points[i+1] = [1,2,3,5,8]
//   第 L 级(从0计)花费 Po(L) = ceil(40 × 1.25^L)
// -----------------------------------------------------------------------------
const MASTERY_KEYS = ['xp','gathering','crafting','movement','sustain','fortune','cuisine','cultivation'];
// cultivation 需道途+炼气8层才开放，凝气期恒为0，排除在升级顺序外（但提交时rank仍填0）
const MASTERY_UPGRADE_ORDER = ['xp','gathering','crafting','movement','sustain','fortune','cuisine'];
const QUALITY_MULT = { ordinary:1, uncommon:2, rare:3, epic:4, legendary:5 };
const COUNT_TIERS  = [1,10,100,1e3,1e4,1e5,1e6,1e7];
const COUNT_POINTS = [1,1,2,3,5,8,12,18];
const BEAST_KILLS  = [5,20,50,100,300];
const BEAST_POINTS = [1,2,3,5,8]; // 达标第i档时的增量 = points[i+1]

function qualityMult(key){
  for (const q of Object.keys(QUALITY_MULT)) if (key.endsWith('_q_'+q)) return QUALITY_MULT[q];
  return 1; // 无 _q_品质 后缀按 ordinary
}
function itemPoints(count, quality){
  let s = 0;
  for (let i=0;i<COUNT_TIERS.length;i++) if (count >= COUNT_TIERS[i]) s += COUNT_POINTS[i];
  return s * quality;
}
function beastPoints(bestiary){
  let s = 0;
  for (const e of Object.values(bestiary||{})) {
    if (!e) continue;
    let v = 1; // 见过一次 = points[0] = 1
    const kills = e.kills || 0;
    for (let i=0;i<BEAST_KILLS.length;i++) if (kills >= BEAST_KILLS[i]) v += BEAST_POINTS[i];
    s += v;
  }
  return s;
}
function totalMasteryPoints(c, bestiary){
  let items = 0;
  for (const [k,n] of Object.entries(c?.counts||{})) items += itemPoints(n, qualityMult(k));
  const beast = beastPoints(bestiary);
  return { items, beast, total: items + beast };
}
function rankCostAt(level){ return Math.ceil(40 * Math.pow(1.25, level)); }
// 轮转分配：各项轮流升1级，覆盖尽可能多的低成本高级区间（边际收益最高）
function planMastery(totalAvail, current, maxRank=10){
  const ranks = {};
  for (const k of MASTERY_KEYS) ranks[k] = current?.[k] || 0; // 八项齐全，缺项补0
  // spent 从"当前加点已花费"起算，确保Fo(新ranks)=spent ≤ totalAvail(=总点数)
  let spent = 0;
  for (const k of MASTERY_KEYS) for (let L=0; L<ranks[k]; L++) spent += rankCostAt(L);
  let guard = 0;
  while (guard++ < 200) {
    let progressed = false;
    for (const k of MASTERY_UPGRADE_ORDER) {
      if (ranks[k] >= maxRank) continue;
      const c = rankCostAt(ranks[k]);
      if (spent + c > totalAvail) continue;
      spent += c; ranks[k]++; progressed = true;
    }
    if (!progressed) break;
  }
  return { ranks, spent };
}

async function main() {
  log(`daily_auto 启动${DRY_RUN ? ' [预演 --dry]' : ' [真跑]'}`);
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave()) { log('未收到 game 存档帧，退出'); cli.close(); return; }
  const v = cli.save;
  log(`境界=${J(v.realm)}  灵石=${v.currency?.spiritStones}`);

  // ---------- 阶段 0：确认首领自动讨伐已开启 ----------
  if (want(0)) await stage0_bossCall(cli);

  // ---------- 阶段 1：领取已完成奖励 ----------
  if (want(1)) await stage1_claimRewards(cli);

  // ---------- 阶段 2：收藏精通加点 ----------
  if (want(2)) await stage2_mastery(cli);

  // ---------- 阶段 3：宗门差事交付 ----------
  if (want(3)) await stage3_sect(cli);

  // ---------- 阶段 4：周常任务下发 ----------
  if (want(4)) await stage4_weekly(cli);

  // ---------- 阶段 5：吐纳攒修为 ----------
  if (want(5)) await stage5_meditate(cli);

  // ---------- 阶段 6：兜底挂机 ----------
  if (want(6)) await stage6_idle(cli);

  log('\n===== 完成 =====');
  log('最终境界:', J(cli.save?.realm));
  log('收藏精通:', J(cli.save?.collection?.ranks));
  log('宗门交付:', J(cli.save?.sect?.deliveries));
  cli.close();
}

// -----------------------------------------------------------------------------
// 阶段 1：领取已完成奖励
// 协议：
//   {c:'quest_claim', questId} —— 领取单个历练任务
//   {c:'bounty_claim', id}      —— 领取单个猎令（id 格式 /^\d{1,6}:\d$/）
//   {c:'mail_claim', ids}       —— 领取邮件（ids 数组）
// 判定：quests.daily/weekly 里 progress>=target && !rewarded；bounties 里同理
// -----------------------------------------------------------------------------
// 阶段 0：确认「首领现身时做什么都去」已开启（持久开关，已是 any 就跳过）
// 判定移植客户端 NS(e)：autoBoss=false→off；bossAnywhere=true→any；autoBoss=true→hunt
async function stage0_bossCall(cli) {
  log('\n===== 阶段0：首领自动讨伐确认 =====');
  const s = cli.save;
  const mode = s.autoBoss === false ? 'off' : (s.bossAnywhere === true ? 'any' : (s.autoBoss === true ? 'hunt' : 'off'));
  const left = s.bossRewards?.remaining ?? 0;
  log(`当前首领召唤=${mode}  今日剩余奖励次数=${left}`);
  if (mode === 'any') { log('已是「做什么都去」，跳过'); return; }
  const r = await cli.task({ c: 'boss_call', call: 'any' });
  log(`下发 boss_call=any：${J(r)}`);
  if (r && r.ok) log('✅ 首领自动讨伐已开启，首领现身会自动放下手头事去打');
}

async function stage1_claimRewards(cli) {
  log('\n===== 阶段1：领取已完成奖励 =====');
  const q = cli.save.quests || {};
  const claimable = [];
  for (const group of ['daily','weekly']) {
    for (const e of (q[group]?.entries || [])) {
      if (!e.rewarded && e.progress >= e.target) claimable.push({ ...e, group });
    }
  }
  log(`可领取历练: ${claimable.length} 项`);
  for (const e of claimable) {
    const r = await cli.task({ c:'quest_claim', questId:e.id });
    log(`  quest_claim ${e.id}(${e.workId} ${e.progress}/${e.target}): ${r.ok?'ok':`fail(${r.message})`}`);
  }
  // 猎令
  const bounties = (cli.save.bounties?.entries || []).filter(b => b.progress >= b.target);
  log(`可领取猎令: ${bounties.length} 项`);
  for (const b of bounties) {
    const r = await cli.task({ c:'bounty_claim', id:b.id });
    log(`  bounty_claim ${b.id}: ${r.ok?'ok':`fail(${r.message})`}`);
  }
}

// -----------------------------------------------------------------------------
// 阶段 2：收藏精通加点（实现见后续补丁，先留桩）
// -----------------------------------------------------------------------------
async function stage2_mastery(cli) {
  log('\n===== 阶段2：收藏精通加点 =====');
  const c = cli.save.collection;
  if (!c) { log('  无 collection 字段，跳过'); return; }
  const tp = totalMasteryPoints(c, cli.save.bestiary);
  const avail = tp.total - (c.spent || 0);
  log(`  点数: 物品${tp.items} + 妖兽志${tp.beast} = ${tp.total}，已花${c.spent||0}，可用点=${avail}`);
  log(`  当前 ranks: ${J(c.ranks)}  revision=${c.revision}`);

  // 已有加点且无新增点数时，直接跳过（避免重复提交）
  let curCost = 0;
  for (const k of MASTERY_KEYS) for (let L=0; L<(c.ranks?.[k]||0); L++) curCost += rankCostAt(L);
  if (curCost > tp.total) { log(`  [警告] 当前加点花费${curCost} > 总点数${tp.total}，数据异常，跳过`); return; }

  const plan = planMastery(tp.total, c.ranks, 10); // 用总点数做上限，内部已扣 spent（ranks 反映历史花费）
  const deltaKeys = MASTERY_KEYS.filter(k => (plan.ranks[k]||0) !== (c.ranks?.[k]||0));
  if (!deltaKeys.length) { log('  当前已是点数内的最优分配，无需变更'); return; }
  log(`  新方案: ${J(plan.ranks)}  累计花费=${plan.spent}/${tp.total}`);
  log(`  变动项: ${deltaKeys.map(k=>`${k} ${c.ranks?.[k]||0}→${plan.ranks[k]}`).join(', ')}`);

  if (DRY_RUN) { log('  [dry] 跳过 mastery_apply'); return; }
  const revision = c.revision ?? 0; // UI 原文用 _.revision（当前原值），不做 +1
  const r = await cli.task({ c:'mastery_apply', ranks:plan.ranks, revision });
  log(`  mastery_apply: ${r.ok?'ok':`fail(${r.message||J(r)})`}`);
  if (!r.ok) return;
  await cli.resync();
  log(`  应用后 ranks: ${J(cli.save?.collection?.ranks)}`);
}

// -----------------------------------------------------------------------------
// 阶段 3：宗门差事交付（实现见后续补丁，先留桩）
// -----------------------------------------------------------------------------
async function stage3_sect(cli) {
  log('\n===== 阶段3：宗门差事交付 =====');
  // 差事订单在存档 s.sect.duties.day.list（入宗门后才有）。
  // 入宗判定以存档 s.sect 的实质数据为准（perks/mentor/duties/tally）：
  // sect_state 帧的 sect 只在主动打开宗门面板后才推送，登录初始为 null，
  // 不能作为判定源——否则已入宗也会误判成未入宗而跳过差事交付。
  const sd = cli.save.sect || {};
  const inSect = !!(cli.sectState?.sect || sd.perks || sd.mentor || sd.duties ||
    (sd.tally && Object.keys(sd.tally).length));
  if (!inSect) {
    const apply = cli.sectState?.application?.name;
    log(`  当前未加入宗门${apply?`（已有「${apply}」申请记录）`:''}，跳过差事交付`);
    log('  说明：入宗门后本阶段自动从 sect.duties.day.list 逐单交付');
    return;
  }
  // 真实结构：sect.duties = {day:20801, list:[{kind,target}...], done:[]}。
  // 差事是"进度累计"类：服务端按今日 tally（sect.tally[day]）自动累计击杀/钓鱼/炼丹等，
  // 无需也不能手动 sect_deliver —— 后者是另一套"宗门料场上缴材料换贡献"系统。
  // 进度明细不在存档里（登录时 sect_state 帧不推送），只能读到目标与完成标记。
  const duties = sd.duties || {};
  const list = Array.isArray(duties.list) ? duties.list : [];
  if (!list.length) { log('  当前无宗门差事，跳过'); return; }
  const done = new Set(Array.isArray(duties.done) ? duties.done : []);
  const KIND_CN = { kills:'击杀', fishing:'钓鱼', alchemy:'炼丹', herbalism:'采药',
    woodcutting:'伐木', mining:'采矿', smithing:'锻造', crafting:'制作',
    talismans:'制符', cooking:'烹饪', meditation:'吐纳', hunt:'狩猎' };
  let pending = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (done.has(i) || done.has(e.kind)) continue;
    const kind = e.kind || '?';
    log(`  [${KIND_CN[kind] || kind}] 目标 ${e.target} · 进度由服务端按今日贡献自动累计（无需交付）`);
    pending++;
  }
  log(`  待累计差事 ${pending}/${list.length} 项（已完成 ${list.length - pending}）`);
}

// -----------------------------------------------------------------------------
// 阶段 4：周常任务下发
// 协议：
//   {c:'quest_start', questId} —— 开始任务（占当前工位）
//   {c:'quest_queue', questId} —— 排进日程队列
// 判定：quests.weekly 里 !rewarded && progress<target 的任务，quest_start/queue
// 注意：combat 类任务必须走地域狩猎工作(hunt_t_*)，独立 fight_* 会被服务端拒(尚未开放)
// -----------------------------------------------------------------------------
// 周常下发补料：服务端在 quest_start 时 upfront 校验仓库是否备齐整批原料，
// 缺料会报「材料不足：X缺 N；请先采集并存仓」。这里解析缺口 → 采集 → 回仓 → 重试。
// -----------------------------------------------------------------------------
// 材料中文名 → 采集工作（灵松木=普通 pine_log，高品质 *_q_* 服务端不认）
const MATERIAL_SOURCE = {
  '灵松木': { item:'pine_log',     work:'cut_pine' },
  '灵桦木': { item:'birch_log',    work:'cut_birch' },
  '建木神檀':{ item:'sandalwood',   work:'cut_ancient_sandalwood' },
  '古檀':   { item:'ancient_sandalwood', work:'cut_ancient_sandalwood' },
  '灵草':   { item:'spirit_grass', work:'gather_spirit_grass' },
  '云花':   { item:'cloud_flower', work:'gather_cloud_flower' },
  '九叶参': { item:'nineleaf_ginseng', work:'gather_nineleaf_ginseng' },
  '雪莲':   { item:'snow_lotus', work:'gather_snow_lotus' },
  '赤铜矿': { item:'copper_ore',   work:'mine_copper' },
  '白锡矿': { item:'tin_ore',      work:'mine_tin' },
  '铁矿砂': { item:'iron_ore',     work:'mine_iron' },
  '灵鲫':   { item:'crucian',      work:'fish_moon_lake' },
  '灵鲤':   { item:'spirit_carp',  work:'fish_ancient_pool' },
};

// 解析「材料不足：灵松木缺 2；灵草缺 3」→ [{name, short}]
function parseShortages(msg) {
  if (!msg || !/材料不足|不足|缺/.test(msg)) return [];
  const out = [];
  const re = /([^：:；;，,缺不足]+?)(?:不足|缺)\s*(\d+)/g;
  let m;
  while ((m = re.exec(msg))) {
    const name = m[1].trim();
    if (!name) continue;
    out.push({ name, short: parseInt(m[2], 10) });
  }
  return out;
}

async function waitWorkDone(cli, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!cli.save || !cli.save.task) return true;
    await sleep(1000);
    await cli.resync();
  }
  return false;
}

async function waitStock(cli, itemId, need, tries = 12) {
  for (let i = 0; i < tries; i++) {
    await cli.resync();
    if (count(cli.save, itemId) >= need) return true;
    await sleep(600);
  }
  return false;
}

// 采集产出落 carried，须回仓进 storage 才被制作/周常下发识别
async function depositCarried(cli) {
  const bag = Object.entries(cli.save?.carried || {}).filter(([, v]) => v > 0);
  if (!bag.length) return;
  await cli.gotoWarehouse();
  const r = await cli.task({ c:'deposit' });
  log(`  回仓: ${r.ok ? bag.map(([k,v]) => `${k}×${v}`).join(' ') : `fail(${r.message})`}`);
}

// 按服务端报错的缺口自动补料（采集 +2 缓冲，防止品质波动/取整误差）
async function supplyMaterials(cli, msg) {
  const shortages = parseShortages(msg);
  if (!shortages.length) return false;
  let any = false;
  for (const { name, short } of shortages) {
    let src = MATERIAL_SOURCE[name];
    if (!src) src = Object.entries(MATERIAL_SOURCE).find(([k]) => name.includes(k) || k.includes(name))?.[1];
    if (!src) { log(`    [warn] 无采集映射: ${name}缺${short}`); continue; }
    const have = count(cli.save, src.item);
    // 注意：short 是服务端权威给出的「还要再补的数量」，不能用本地库存去否定它
    // （本地 count 与服务端口径可能不一致：到账延迟 / 品质 / 预留）。始终按缺口采集。
    // 采集按品质产出，普通品质占比低（实测采 4 份只出 1 份普通），故放大采集量。
    const need = Math.max(4, short * 4 + 2);
    log(`    补料 ${name} 现有${have} 服务端判缺${short} → 采集 ${src.work} ×${need}`);
    await cli.ensureFreeSlot();
    const r = await cli.task({ c:'start', workId:src.work, quantity:need });
    if (!r.ok) { log(`    [fail] start ${src.work}: ${r.message}`); continue; }
    await waitWorkDone(cli, need * 8000 + 30000);
    await depositCarried(cli);
    const after = count(cli.save, src.item);
    const ok = await waitStock(cli, src.item, short);
    log(`    补料结果 ${src.item}: ${after}/${short} ${ok?'ok':'未足，留待下一轮'}`);
    // 有增长就返回 true，让外层重试下发（服务端可能只差零星几个）
    any = any || after > have;
  }
  return any;
}

// 守候周常进度：达标即领奖；中途断料（工位空闲未达标）则精确反推剩余、放大补料并重排。
// 关键：服务端 quest_start 按「制作次数」计进度，每次产出物必然溢出（符纸每次产4张），
// 所以真正的浪费不是产出溢出，而是备料不足导致做到一半断料停住没人管。
async function watchWeekly(cli, e, opts = {}) {
  const eid = e.id, target = e.target || 1e9;
  const deadline = Date.now() + (opts.maxWait || 12 * 60 * 1000);
  let rounds = 0;
  while (Date.now() < deadline && !cli._replaced) {
    await sleep(8000);
    await cli.resync();
    const cur = (cli.save.quests?.weekly?.entries || []).find(x => x.id === eid) || e;
    const p = cur.progress ?? 0;
    log(`    [守候] ${e.workId} ${p}/${target} · 工位=${cli.save?.task?.workId ?? '空闲'}`);
    if (cur.rewarded) { log('    已领奖，完成'); return true; }
    if (p >= target) {
      const r = await cli.task({ c:'quest_claim', questId:eid });
      log(`    ✅ 达标领奖 quest_claim ${eid}: ${r.ok ? 'ok' : `fail(${r.message})`}`);
      return true;
    }
    // 工位空闲但未达标 = 断料/工作被打断，补料重排一次
    if (!cli.save?.task) {
      rounds++;
      if (rounds > 20) { log('    多次重排仍未达标，放弃该项'); return false; }
      const needTimes = Math.max(1, target - p);
      // 按实时库存精确反推缺口 + 图鉴普通品质概率换算采集次数（要 N 个普通料采 N/0.9736 次）；
      // 断料就用最新库存再精算，循环补到达标。
      const plan = planWork(e.workId, needTimes, cli.save, { quality: true });
      log(`    ↳ 断料补做：还需 ${needTimes} 次`);
      for (const line of plan.plan) log(`      · ${line}`);
      if (plan.gather.length || plan.crafts.length) {
        await executePlan(cli, plan, {
          log: (...a) => log('      ', ...a),
          waitFn: ms => waitWorkDone(cli, ms),
          dry: DRY_RUN,
        });
        await cli.resync();
      }
      let r = await cli.task({ c: cli.save.task ? 'quest_queue' : 'quest_start', questId:eid });
      log(`    重排下发: ${r.ok ? 'ok' : `fail(${r.message})`}`);
      let t = 0;
      while (!r.ok && /材料不足|不足|缺/.test(r.message || '') && t < 2) {
        t++;
        if (!await supplyMaterials(cli, r.message)) break;
        await cli.resync();
        r = await cli.task({ c: cli.save.task ? 'quest_queue' : 'quest_start', questId:eid });
        log(`    补料后重试: ${r.ok ? 'ok' : `fail(${r.message})`}`);
      }
      if (!r.ok && !/材料/.test(r.message || '')) { log('    重排失败，放弃该项'); return false; }
    }
  }
  log('    [守候] 超时，转下一项');
  return false;
}

async function stage4_weekly(cli) {
  log('\n===== 阶段4：周常任务下发 =====');
  const weekly = cli.save.quests?.weekly?.entries || [];
  const pending = weekly.filter(e => !e.rewarded && e.progress < e.target);
  log(`待办周常: ${pending.length} 项`);
  // 先处理 combat 类：必须走地域狩猎工作(hunt_t_*)，独立战斗工作 fight_* 会被服务端拒(尚未开放)。
  // 地域怪的 kind=fight_earth 等，击杀自动推进同名战斗周常。工位空闲用 start，占用则 queue_add 不打断。
  const COMBAT_REGION = {
    fight_earth: 'hunt_t_mud_valley',   // 南郊泥谷  earth×6
    fight_wood:  'hunt_t_forest_edge',  // 西林边缘  wood×5
    fight_fire:  'hunt_t_ember_slope',  // 南郊赤坡  fire×6
    fight_metal: 'hunt_t_stone_edge',   // 西南石原  metal×6
    fight_water: 'hunt_t_lake_south',   // 月泉湖南岸 water×3
  };
  const combat = pending.filter(e => e.kind === 'combat');
  for (const e of combat) {
    const workId = COMBAT_REGION[e.workId] || 'hunt_t_mud_valley';
    const need = Math.max(1, e.target - e.progress);
    log(`  [combat] ${e.workId} 还需 ${need} → 地域狩猎 ${workId}`);
    const care = cli.save.huntCare;
    const cmd = cli.save.task
      ? { c:'queue_add', workId, quantity:need, auto:true }
      : { c:'start', workId, quantity:need, ...care?{care}:{} };
    const r = await cli.task(cmd);
    log(`    ${cmd.c} ${workId} ×${need}: ${r.ok?'ok':`fail(${r.message})`}`);
  }
  for (const e of pending.filter(x => x.kind !== 'combat')) {
    // ===== 完整递归反推（新引擎）：采集基础材料 → 制作中间产物 → 回仓 → 下发 =====
    // 服务端 quest_start 会 upfront 校验整批原料。按「目标总次数 - 已完成」反推整棵合成树，
    // 扣掉库存只补真正缺的：先采基础材料回仓，再按依赖顺序做中间产物回仓，最后下发。
    const needTimes = Math.max(1, e.target - e.progress);
    // 精确反推缺口 + 按图鉴普通品质概率把"要 N 个普通料"换成"采 N/0.9736 次"，
    // 一次备足、少挤牙膏；断料时 watchWeekly 会按最新库存再精算补料兜底。
    const plan = planWork(e.workId, needTimes, cli.save, { quality: true });
    log(`  [备料] ${e.workId} 还需${needTimes}次`);
    for (const line of plan.plan) log(`    · ${line}`);
    if (plan.gather.length || plan.crafts.length) {
      const ok = await executePlan(cli, plan, {
        log: (...a) => log('   ', ...a),
        waitFn: ms => waitWorkDone(cli, ms),
        dry: DRY_RUN,
      });
      await cli.resync();
      log(`    ↳ 备料${ok?'完成':'（部分失败，仍尝试下发）'}`);
    } else {
      log(`    ↳ 库存已足够，无需采集/制作`);
    }
    if (plan.missing.length) {
      log(`    ⚠ 有 ${plan.missing.length} 项无法自动获取，下发可能失败`);
    }

    // 当前工位空闲用 quest_start，占用则 quest_queue
    const cmdType = cli.save.task ? 'quest_queue' : 'quest_start';
    let r = await cli.task({ c:cmdType, questId:e.id });
    log(`    ${cmdType}: ${r.ok?'ok':`fail(${r.message})`}`);
    // 兜底：若服务端仍报缺料（品质波动/口径差异），沿用旧的报错解析补料最多 2 轮
    let tries = 0;
    while (!r.ok && /材料不足|不足|缺/.test(r.message || '') && tries < 2) {
      tries++;
      log(`    ↳ 服务端仍报缺料，第 ${tries}/2 轮按报错补料`);
      if (!await supplyMaterials(cli, r.message)) break;
      await cli.resync();
      r = await cli.task({ c:cli.save.task ? 'quest_queue' : 'quest_start', questId:e.id });
      log(`    重试下发: ${r.ok?'ok':`fail(${r.message})`}`);
    }
    // 下发成功后守候进度：断料自动补、达标即领奖（不交回 ward/tool 由外部链决定）
    if (r.ok) await watchWeekly(cli, e);
  }
}

// -----------------------------------------------------------------------------
// 阶段 5：吐纳攒修为（协议 {c:'meditate'}，无参数）
// -----------------------------------------------------------------------------
async function stage5_meditate(cli) {
  log('\n===== 阶段5：吐纳 =====');
  // meditate 是即时吐纳一次。为避免刷屏，这里跑固定次数。
  const N = 3;
  for (let i = 0; i < N; i++) {
    const r = await cli.task({ c:'meditate' });
    log(`  吐纳 ${i+1}/${N}: ${r.ok?'ok':`fail(${r.message})`}`);
    if (!r.ok) break;
  }
}

// -----------------------------------------------------------------------------
// 阶段 6：兜底挂机
// 采当前境界炼丹材料（无限模式 quantity:null），保证明日丹药循环有料。
// 工作产出自动回仓，挂满后停。
// -----------------------------------------------------------------------------
async function stage6_idle(cli) {
  log('\n===== 阶段6：兜底挂机 =====');
  const id = cli.save.realm?.id || 'ningqi';
  const works = GATHER_BY_REALM[id] || GATHER_BY_REALM.ningqi;
  // 已有无限任务在跑就不打断
  if (cli.save.task) { log(`  当前已有任务 ${cli.save.task.workId} 在跑，跳过挂机`); return; }
  for (const w of works) {
    log(`  下发无限采集 ${w}`);
    const r = await cli.task({ c:'start', workId:w, quantity:null });
    log(`    start ${w}: ${r.ok?'ok':`fail(${r.message})`}`);
    if (r.ok) break; // 一次只挂一种，挂满仓库会停
  }
}

if (require.main === module) main().catch(e => { console.error('[fatal]', e); process.exit(1); });
// 供 auto_weekly.js 复用「领奖 + 周常下发」两个纯函数
module.exports = { stage1_claimRewards, stage2_mastery, stage4_weekly };
