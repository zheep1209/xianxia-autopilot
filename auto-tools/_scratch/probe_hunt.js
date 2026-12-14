'use strict';
// 只读探针：查狩猎/战斗机制相关字段
const { GameClient } = require('./game_client');
const J = v => { try { const s=JSON.stringify(v,null,2); return s===undefined?String(v):s; } catch { return String(v); } };
(async()=>{
  const cli=new GameClient();
  await cli.connect();
  await cli.waitSave();
  const v=cli.save;
  for(const k of ['huntTerritory','huntReport','huntCare','huntSupply','huntLuck','huntBand','bestiary']){
    console.log(`===== ${k} =====`);
    console.log(J(v[k]).slice(0,2000));
  }
  console.log('===== activityHistory 里战斗类(最近40条) =====');
  const fights=(v.activityHistory||[]).filter(e=>/fight|hunt/i.test(e.workId||'')).slice(-40);
  fights.forEach(e=>console.log(`  ${e.workId} ${e.workedMs}ms at ${e.at||'-'}`));
  console.log('===== 当前 task =====');
  console.log(J(v.task));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
