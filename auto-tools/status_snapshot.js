// 拉一次全量状态，写 _logs/overview.json 供控制台网页「一目了然」展示
// 单独进程跑完即退出（game_client.close 内含 exit），不占长连接
const fs = require('fs');
const path = require('path');
const { GameClient } = require('./game_client');

const DAY_MS = 864e5, EE = 108e5;
const REALM_CN = { ningqi:'凝气', zhuji:'筑基', jindan:'金丹', yuanying:'元婴', huashen:'化神', lianxu:'炼虚', heti:'合体', dacheng:'大成', dujie:'渡劫' };
const CN = ['一','二','三','四','五','六','七','八','九','十'];
const gameDay = t => Math.floor((t + EE) / DAY_MS);

// 百艺技能 key → 中文名（只列真正参与练级的百艺，五行属性不算）
const SKILL_CN = {
  herbalism:'采药', woodcutting:'伐木', mining:'采矿', fishing:'钓鱼',
  alchemy:'炼丹', cooking:'烹饪', smithing:'锻造', crafting:'制作',
  enhancing:'强化', talismans:'制符', farming:'种田', husbandry:'畜牧',
};
// 经验换算等级：升2级需100，99级前每级需求×1.12，99级后×1.145（codex:1046-1050）
function expToLevel(exp) {
  if (!exp || exp < 100) return { lv:1, cur:0, need:100 };
  let lv = 1, need = 100, cum = 0;
  while (lv < 99 && exp >= cum + need) { cum += need; lv++; need = Math.ceil(need * 1.12); }
  if (lv >= 99) {
    let post = Math.max(1, Math.round(cum * 0.1));
    while (exp >= cum + post) { cum += post; lv++; post = Math.ceil(post * 1.145); }
    need = Math.max(1, Math.round(cum * 0.1));
  }
  return { lv, cur: Math.floor(exp - cum), need };
}

// 工作 ID → 中文名：从 island-chores 包里正则抽 {id:`xxx`,name:`中文`}，再补五行战斗兽名（RT.map 动态生成，抽不到）
// fight_fire_3 这类高阶变体走 JT=['铁背兽','藤角兽','寒鳞兽','炽尾兽','厚甲兽']（顺序=五行 metal/wood/water/fire/earth）
const FIGHT_CN   = { metal:'金甲兽', wood:'棘背兽', water:'水鳞兽', fire:'赤焰兽', earth:'泥甲幼兽' };
const FIGHT3_CN  = { metal:'铁背兽', wood:'藤角兽', water:'寒鳞兽', fire:'炽尾兽', earth:'厚甲兽' };
let WORK_CN = null;
function workNames() {
  if (WORK_CN) return WORK_CN;
  WORK_CN = {};
  try {
    const src = fs.readFileSync(path.join(__dirname, '..', 'island-chores-D7IPcKmW.js'), 'utf8');
    const re = /\{id:`([a-z][a-z0-9_]{1,40})`,name:`([^`]{1,24})`/g;
    let m;
    while ((m = re.exec(src))) if (/[\u4e00-\u9fa5]/.test(m[2]) && !WORK_CN[m[1]]) WORK_CN[m[1]] = m[2];
  } catch (e) {}
  return WORK_CN;
}
function workName(id) {
  if (!id) return '';
  // 高阶变体 fight_<element>_3：JT 表里的名字
  const m3 = /^fight_(metal|wood|water|fire|earth)_3$/.exec(id);
  if (m3) return FIGHT3_CN[m3[1]] || id;
  if (id.startsWith('fight_') && FIGHT_CN[id.slice(6)]) return FIGHT_CN[id.slice(6)];
  return workNames()[id] || id;
}

(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave(30000);
  const s = cli.save;
  const now = cli.serverTime || Date.now();

  // 额度按服务端时间补算（每日 +100 半份 = 50 份，最多补 3 天，封顶 300 半份）
  let half = s.pillAllowance?.halfUnits ?? 0;
  const storedDay = s.pillAllowance?.day ?? 0;
  const diff = Math.max(0, gameDay(now) - storedDay);
  if (diff > 0) half = Math.max(half, Math.min(300, half + Math.min(3, diff) * 100));

  const D = Object.keys(s.daily?.days || {}).sort().pop();
  const realm = s.realm || {};

  // 吐纳是独立于 task 的持续状态（服务端无限跑，发一次 meditate 后断连也在涨修为）。
  // 只显示 task 会把吐纳误报成「空闲」——这里补上：无工作时若 meditation 在跑就显示吐纳中。
  const PLACE_CN = { songfeng:'松风台', qingmu:'青木林', jinshi:'金石', yuequan:'月泉',
    chipo:'赤坡', houtu:'厚土', taoyuan:'桃源', town:'望仙镇', wilds:'野外' };
  const med = s.meditation || {};
  const meditating = !s.task && med.since > 0 && !!med.placeId;
  const taskText = s.task
    ? `${s.task.workId} ${s.task.completed ?? s.task.cycles ?? 0}/${s.task.quantity == null ? '∞' : s.task.quantity}`
    : (meditating ? `🧘 吐纳中 @${PLACE_CN[med.placeId] || med.placeId} ${med.rate ?? 0}/h` : '空闲');
  const entries = arr => (arr || []).map(e => ({
    name: workName(e.workId || e.id || ''), p: e.progress ?? 0, t: e.target ?? 0, done: !!e.rewarded
  }));
  // 今日猎令完成状态（三张全满→前端隐藏「执行」按钮）
  // 关键：必须比对 day —— 跨天后存档里可能还是昨天的 60/60，直接看 progress 会误报「已完成」
  const todayDay = gameDay(now);
  const bEntries = s.bounties?.entries || [];
  const bountyDay = s.bounties?.day ?? 0;
  const bountyIsToday = bountyDay === todayDay;
  const bountyDone = bountyIsToday && bEntries.length > 0 && bEntries.every(e => (e.progress ?? 0) >= (e.target ?? 1e9));
  const bountyName = e => e.kind === 'element' ? `${EL_CN[e.element] || e.element}系猎令`
    : e.kind === 'territory' ? `领地·${(e.territory || '').replace('t_', '')}` : '精英猎令';
  const EL_CN = { metal:'金', wood:'木', water:'水', fire:'火', earth:'土' };
  // 战斗周常（五行击杀类 kind='combat'）是否全部完成——完成后前端禁用「自动狩猎」卡。
  // 至少要有 1 条 combat 周常才算；全 done（已领奖或进度满）才算完成。
  // 跨周后服务端会重置 entries 的 progress，combatDone 自然变回 false，按钮自动恢复。
  const rawWeekly = s.quests?.weekly?.entries || [];
  const combatEntries = rawWeekly.filter(e => e.kind === 'combat');
  const combatDone = combatEntries.length > 0 &&
    combatEntries.every(e => !!e.rewarded || (e.progress ?? 0) >= (e.target ?? 1e9));
  // 战斗周常实时进度明细（供前端卡片显示真实数字，替代写死的「30/30 上周残留」文案）
  const combatDetail = combatEntries.map(e => ({
    workId: e.workId || '',
    name: workName(e.workId || ''),
    p: e.progress ?? 0,
    t: e.target ?? 0,
    done: !!e.rewarded || (e.progress ?? 0) >= (e.target ?? 1e9),
  }));
  const weeklyKey = s.quests?.weekly?.key ?? null;
  // 望仙镇委托：orders.day 是今天才算今天的进度
  const orderDay = s.quests?.orders?.day ?? 0;
  const ordersToday = orderDay === todayDay ? (s.quests?.orders?.ids || []).length : 0;
  // 今日委托是否交满 3 单（orders.day 必须是今天；ids 是已交订单 id 列表）
  const ordersDone = orderDay === todayDay && ordersToday >= 3;

  // 百艺等级 + 下级经验进度
  const skills = s.skills || {};
  const baiyiLevels = Object.keys(SKILL_CN).map(k => {
    const st = expToLevel(skills[k] || 0);
    return { key:k, name:SKILL_CN[k], lv:st.lv, cur:st.cur, need:st.need };
  });
  // 当前工作详情：s.task 里只有 entry=下一项（服务端队列不暴露完整清单，故只能显示当前+下一项）
  // 注意：completed/quantity 是「本批队列」计数（服务端每次下发会叠加一个批次量，数量不固定），
  // 和周常进度是两套独立体系；真正绑定周常要看 t.questId 去 week.entries 里查 progress/target。
  const t = s.task;
  const boundQuest = t?.questId ? (rawWeekly.find(e => e.id === t.questId) || null) : null;
  const taskDetail = t ? {
    workId: t.workId, workName: workName(t.workId),
    completed: t.completed ?? t.cycles ?? 0,
    quantity: t.quantity == null ? null : t.quantity,
    nextWorkId: t.entry?.workId || '',
    nextWorkName: workName(t.entry?.workId || ''),
    // 当前工作绑定的周常条目（可能为空：非周常工作或跨周后 questId 失效）
    boundQuest: boundQuest ? {
      p: boundQuest.progress ?? 0,
      t: boundQuest.target ?? 0,
      done: !!boundQuest.rewarded || (boundQuest.progress ?? 0) >= (boundQuest.target ?? 1e9),
      rewarded: !!boundQuest.rewarded,
    } : null,
  } : null;

  const data = {
    updated: new Date().toLocaleString('zh-CN'),
    realm: (REALM_CN[realm.id] || realm.id || '?') + ' ' + (CN[(realm.stage || 1) - 1] || realm.stage) + '层',
    cultivation: realm.cultivation ?? 0,
    task: taskText,
    stones: s.currency?.spiritStones ?? 0,
    pos: `${s.motion?.x ?? ''},${s.motion?.y ?? ''}`,
    quotaLeft: Math.floor(half / 2),
    technique: s.techniques?.active || '',
    meditateRate: s.meditation?.rate ?? 0,
    medPlace: s.meditation?.placeId || '',
    restAtHome: s.restAtHome === true,
    // 首领召唤状态：移植客户端 NS(e,t)——autoBoss=false→off；bossAnywhere=true→any；autoBoss=true→hunt
    bossCall: s.autoBoss === false ? 'off' : (s.bossAnywhere === true ? 'any' : (s.autoBoss === true ? 'hunt' : 'off')),
    bossOn: s.autoBoss === true && s.bossAnywhere === true,
    bossLeft: s.bossRewards?.remaining ?? 0,
    // 入宗判定：以存档 s.sect 的实质数据为准（perks/mentor/duties/tally）。
    // sect_state 帧的 sect 只在主动打开宗门面板等操作后才推送，登录初始为 null，
    // 不能作为判定源——否则已入宗也会显示「未入宗门」。
    sect: (() => {
      const sd = s.sect || {};
      const inSect = !!(sd.perks || sd.mentor || sd.duties ||
        (sd.tally && Object.keys(sd.tally).length));
      return cli.sectState?.sect?.name ||
        (inSect ? (sd.mentor ? '已入宗门（有师父）' : '已入宗门') : '未入宗门');
    })(),
    dayLabel: 'D' + D,
    bountyDone,
    // 猎令三张（把是否今天、是否领奖一起带出，前端可显示进度）
    bounties: bEntries.map(e => ({ name: bountyName(e), p: e.progress ?? 0, t: e.target ?? 0, done: !!e.claimed })),
    bountyDay, bountyIsToday,
    ordersToday, ordersPerDay: 3, ordersDone,
    combatDone, combatDetail, weeklyKey,
    bossLeftToday: s.bossRewards?.day === todayDay ? (s.bossRewards?.remaining ?? 0) : 3,
    daily: entries(s.quests?.daily?.entries),
    weekly: entries(s.quests?.weekly?.entries),
    baiyiLevels, taskDetail,
  };

  const dir = path.join(__dirname, '_logs');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'overview.json'), JSON.stringify(data, null, 2));
  console.log('状态快照已更新：', data.realm, '修为', data.cultivation, '灵石', data.stones);
  cli.close(); // 内含 300ms 后 process.exit(0)
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
