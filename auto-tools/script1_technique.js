'use strict';
// 一次性脚本1：换青木诀 + 挪到青木林吐纳
// 流程：走到望仙镇藏经阁 -> technique_buy wood_breathing(2000灵石) -> technique_use wood_breathing(改修)
//       -> 走到青木林(-39,-14 相对 spawn512,512 = 473,498) -> 验证 meditation 状态
// 用法：node script1_technique.js [--dry]
const { GameClient } = require('./game_client');

const TECH_ID = 'wood_breathing';
// Tv=e=>yc, yc<=EO, EO=e=>({x:e.x+4,y:e.y-9}), e=spawn(512,512) => 藏经阁 (516,503)
const LIB_X = 512 + 4, LIB_Y = 512 - 9;
// 青木林 TO 定义 e.x-39, e.y-14 => (473,498)，五行 wood
const QINGMU_X = 512 - 39, QINGMU_Y = 512 - 14;

(async () => {
  const cli = new GameClient();
  await cli.connect();
  if (!await cli.waitSave(30000)) { console.log('存档超时'); cli.close(); return; }
  const s = cli.save;
  console.log('起始: 灵石', s.currency?.spiritStones, '功法', s.techniques?.active, '位置', JSON.stringify(s.motion), '当前吐纳', s.meditation?.placeId, s.meditation?.rate);

  if (s.techniques?.mastery?.[TECH_ID] !== undefined || s.techniques?.active === TECH_ID) {
    console.log(`已拥有/正在修炼 ${TECH_ID}，跳过购买，直接改修`);
  } else {
    // 1) 走到藏经阁
    await cli.goto(LIB_X, LIB_Y, '藏经阁');
    // 2) 购买青木诀
    const buy = await cli.task({ c:'technique_buy', techniqueId: TECH_ID });
    console.log('购买青木诀:', buy.ok ? 'ok' : `fail(${buy.message})`);
    if (!buy.ok) { cli.close(); return; }
  }

  // 3) 改修青木诀
  const use = await cli.task({ c:'technique_use', techniqueId: TECH_ID });
  console.log('改修青木诀:', use.ok ? 'ok' : `fail(${use.message})`);
  if (!use.ok) { cli.close(); return; }

  // 4) 走到青木林
  await cli.goto(QINGMU_X, QINGMU_Y, '青木林');

  // 5) meditate 一次，让服务端按新功法+新福地重算吐纳速率
  const med = await cli.task({ c:'meditate' });
  console.log('吐纳重算:', med.ok ? 'ok' : `fail(${med.message})`);

  // 6) 验证吐纳状态（rate 是否变化、placeId 是否变）
  const s2 = cli.save;
  console.log('结果: 功法', s2.techniques?.active, '灵石', s2.currency?.spiritStones);
  console.log('吐纳', JSON.stringify(s2.meditation));
  console.log('位置', JSON.stringify(s2.motion));
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
