'use strict';
const { GameClient } = require('./game_client');
const J = v => { const s=JSON.stringify(v,null,2); return s===undefined?String(v):s; };
(async()=>{
  const cli=new GameClient();
  await cli.connect(); await cli.waitSave();
  console.log('===== quests.weekly =====');
  console.log(J(cli.save.quests?.weekly).slice(0,4000));
  console.log('===== quests.daily =====');
  console.log(J(cli.save.quests?.daily).slice(0,2000));
  console.log('===== bestiary =====');
  console.log(J(cli.save.bestiary));
  console.log('===== skills.combat =====');
  console.log(J(cli.save.skills?.combat));
  console.log('===== 当前task workId / gen =====');
  console.log(cli.save.task?.workId, cli.save.task?.generation);
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
