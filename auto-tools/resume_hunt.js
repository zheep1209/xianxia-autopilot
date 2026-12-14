'use strict';
// 补给药膳并续跑狩猎，直到战斗周常达标；单连接守候，不并发。
const { GameClient, count } = require('./game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FOOD = 'bone_crucian_broth';
const WID = 'hunt_t_mud_valley';

async function main() {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const cb = () => (cli.save.quests?.weekly?.entries || []).find(x => x.id === 'w:2971:1');
  console.log(`起始: 周常 ${cb()?.progress}/${cb()?.target}, 药膳库存 ${count(cli.save, FOOD)}`);

  const deadline = Date.now() + 25 * 60 * 1000;
  let round = 0;
  while (Date.now() < deadline) {
    round++;
    const w = cb();
    if (!w || (w.progress ?? 0) >= (w.target ?? 1e9) || w.rewarded) {
      console.log(`周常达标 ${w?.progress}/${w?.target}, 完成`); break;
    }
    if (!cli.save.task) {
      // 补给药膳：先取仓库，再配 hunt_supply
      const have = count(cli.save, FOOD);
      if (have > 0) {
        await cli.gotoWarehouse();
        const take = Math.min(have, 20);
        const dr = await cli.task({ c:'withdraw', itemId:FOOD, quantity:take });
        console.log(`[轮${round}] 取药膳 ${FOOD}×${take}: ${dr.ok?'ok':dr.message}`);
      }
      // 注意: bone_crucian_broth 是灵膳(food)不是恢复丹药, 不能放 hunt_supply 的 health 槽。
      // 战斗恢复走 care 策略(pill/rest/retreat), 背包药膳由战斗自身按 plan 消耗, 只需 withdraw 补足即可。
      const need = Math.max(1, w.target - w.progress);
      const st = await cli.task({ c:'start', workId:WID, quantity:need, care:cli.save.huntCare });
      console.log(`[轮${round}] start ${WID}×${need}: ${st.ok?'ok':st.message}`);
    }
    await sleep(15000);
    await cli.resync();
    const t = cli.save.task;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    console.log(`[${ts}] 周常=${cb()?.progress}/${cb()?.target} 工作=${t?`${t.workId}(${t.completed}/${t.quantity})`:'空闲'} 药膳=${count(cli.save,FOOD)}`);
  }
  process.exit(0);
}
main().catch(e => { console.error('[fatal]', e); process.exit(1); });
