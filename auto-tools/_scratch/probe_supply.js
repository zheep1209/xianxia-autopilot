'use strict';
const { GameClient, count, inBag, inStore } = require('./game_client');
(async()=>{
  const cli=new GameClient();
  await cli.connect(); await cli.waitSave();
  for(const id of ['health_pill','bone_crucian_broth',' qi_pill','qi_pill','mana_pill','mind_pill','calm_pill']) {
    console.log(`${id}: 背包=${inBag(cli.save,id)} 仓库=${inStore(cli.save,id)} 合计=${count(cli.save,id)}`);
  }
  console.log('huntSupply:', JSON.stringify(cli.save.huntSupply));
  console.log('当前周常:', JSON.stringify((cli.save.quests?.weekly?.entries||[]).map(e=>({w:e.workId,p:e.progress,t:e.target,r:e.rewarded}))));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
