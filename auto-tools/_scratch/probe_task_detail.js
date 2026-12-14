'use strict';
const { GameClient } = require('./game_client');
const J = v => { const s=JSON.stringify(v,null,2); return s===undefined?String(v):s; };
(async()=>{
  const cli=new GameClient();
  await cli.connect(); await cli.waitSave();
  console.log('===== task 完整 ====='); console.log(J(cli.save.task));
  console.log('===== vitals ====='); console.log(J(cli.save.vitals));
  console.log('===== huntReport ====='); console.log(J(cli.save.huntReport));
  console.log('===== carried 丹药 ====='); console.log(J({health_pill:cli.save.carried?.health_pill,qi_pill:cli.save.carried?.qi_pill}));
  console.log('===== 最近3条活动 ====='); console.log(J((cli.save.activityHistory||[]).slice(-3)));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
