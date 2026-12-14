'use strict';
const { GameClient } = require('./game_client');
const J = v => { const s=JSON.stringify(v,null,2); return s===undefined?String(v):s; };
(async()=>{
  const cli=new GameClient();
  await cli.connect(); await cli.waitSave();
  console.log('===== motion(当前位置) ====='); console.log(J(cli.save.motion));
  console.log('===== task(当前工作) ====='); console.log(J(cli.save.task).slice(0,400));
  console.log('===== hunting相关 =====');
  for(const k of ['huntTerritory','huntReport','huntCare','huntSupply']) console.log(k, J(cli.save[k]).slice(0,300));
  console.log('===== quests.weekly combat =====');
  console.log(J((cli.save.quests?.weekly?.entries||[]).filter(e=>e.kind==='combat')));
  console.log('===== bestiary ====='); console.log(J(cli.save.bestiary));
  console.log('===== activityHistory 全部战斗类(最后15条,含workId与结果) =====');
  (cli.save.activityHistory||[]).filter(e=>/hunt|fight/i.test(e.workId||'')).slice(-15).forEach(e=>console.log(J(e).slice(0,300)));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
