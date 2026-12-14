const {GameClient,DRY_RUN,count}=require('./game_client');
const cli=new GameClient();
(async()=>{
  await cli.connect();await cli.waitSave(30000);
  const s=cli.save;
  const D=Object.keys(s.daily?.days||{}).sort().pop();
  console.log('=== 猎令相关存档字段 ===');
  for(const k of Object.keys(s)){
    if(/bount|hunt|merit|order|huntorder/i.test(k)) console.log(k+':',JSON.stringify(s[k]));
  }
  console.log('--- 顶层全部 key ---');
  console.log(Object.keys(s).join(', '));
  console.log('--- bounties 详情 ---');
  console.log(JSON.stringify(s.bounties,null,2));
  console.log('--- daily.days.'+D+' ---');
  console.log(JSON.stringify(s.daily?.days?.[D],null,2));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
