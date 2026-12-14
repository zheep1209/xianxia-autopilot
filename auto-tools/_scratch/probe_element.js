'use strict';
// 短探针：直接验证打 t_forest_edge 能不能推进「木系元素令」，不碰领地令逻辑。
// 服务端进度持久化，主脚本被停不影响 bounties.entries 里已攒的数。
const { GameClient, count } = require('./game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FOOD = 'bone_crucian_broth';
const EL_CN = { metal:'金', wood:'木', water:'水', fire:'火', earth:'土' };
const WID = 'hunt_t_forest_deep'; // band2 且含 forest_monkey:wood，满足 band>=2 + wood 双重条件
const entries = s => (s.bounties?.entries || []);
const elemEntry = s => entries(s).find(e => e.kind === 'element');

(async () => {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  console.log('今日令:', JSON.stringify(entries(cli.save).map(x => ({
    kind:x.kind, element:x.element, territory:x.territory, target:x.target, progress:x.progress
  }))));
  const e = elemEntry(cli.save);
  if (!e) { console.log('今日没有元素令，退出'); process.exit(0); }
  const before = e.progress || 0;
  console.log(`元素令: ${EL_CN[e.element]||e.element}系 ${before}/${e.target}，目标映射 ${WID}`);

  await cli.ensureFreeSlot();
  const have = count(cli.save, FOOD);
  if (have > 0) {
    await cli.gotoWarehouse();
    await cli.task({ c:'withdraw', itemId:FOOD, quantity:Math.min(have,20) });
  }
  const care = cli.save.huntCare ?? { pill:.2, manaPill:0, calmPill:0, calmManaPill:0, rest:.5, restTo:.7, retreat:.2 };
  const st = await cli.task({ c:'start', workId:WID, quantity:15, care });
  console.log(`start ${WID} ×15: ${st.ok ? '成功' : `失败(${st.message||'无回执'})`}`);
  if (!st.ok) process.exit(1);

  const deadline = Date.now() + 4*60*1000;
  let last = before;
  while (Date.now() < deadline) {
    await sleep(15000);
    await cli.resync();
    const cur = elemEntry(cli.save) || {};
    const p = cur.progress || 0;
    const t = cli.save.task;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12:false });
    const w = t ? `[${t.workId} ${t.completed||0}/${t.quantity??'∞'}]` : '[空闲/恢复中]';
    console.log(`[${ts}] 元素令 ${p}/${cur.target} 药膳=${count(cli.save,FOOD)} ${w}`);
    last = p;
    if (p > before) {
      console.log(`\n验证成功：打 ${WID} 使 ${EL_CN[e.element]||e.element}系元素令 ${before}→${p}，映射正确`);
      process.exit(0);
    }
  }
  console.log(`\n4 分钟内未见增长 (${before}→${last})，映射可能不对或恢复过慢，需再查`);
  process.exit(0);
})().catch(err => { console.error('[异常]', err); process.exit(1); });
