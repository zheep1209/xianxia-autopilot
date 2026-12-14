'use strict';
const { GameClient } = require('./game_client');
(async()=>{
  const cli = new GameClient();
  const seen = {};
  const orig = cli._dispatch.bind(cli);
  cli._dispatch = m => { seen[m.t]=(seen[m.t]||0)+1; if(/bount|merit/i.test(m.t||'')) console.log('猎令帧',m.t,JSON.stringify(m).slice(0,1500)); orig(m); };
  await cli.connect(); await cli.waitSave(30000);
  const s=cli.save;
  console.log('帧类型:',JSON.stringify(seen));
  console.log('存档keys:',JSON.stringify(Object.keys(s)));
  for(const k of Object.keys(s)) if(/bount|hunt|merit/i.test(k)) console.log('存档字段',k,'=',JSON.stringify(s[k]).slice(0,1500));
  // 遍历所有帧里是否有 bounties 结构（通过重新发一次 resync 抓取原始帧）
  const frames=[];
  const orig2=cli._dispatch.bind(cli);
  cli._dispatch = m => { const j=JSON.stringify(m); if(j.includes('"bounties"')||j.includes('猎令')||/bount/i.test(m.t||'')) frames.push(j.slice(0,2500)); orig2(m); };
  await cli.resync();
  console.log('--- 含bounties的帧(最多3) ---');
  frames.slice(0,3).forEach((f,i)=>console.log(i,f));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
