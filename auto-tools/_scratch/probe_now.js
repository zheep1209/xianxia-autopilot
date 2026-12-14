const {GameClient,DRY_RUN,count}=require('./game_client');
const cli=new GameClient();
function sumWork(s){const t=s.task;return t?`${t.workId} gen${t.generation??''} qty=${t.quantity??'∞'}/${t.completed??t.cycles??0}`:'空闲';}
(async()=>{
  await cli.connect();await cli.waitSave(30000);
  const s=cli.save;
  console.log('=== 当前状态 ===');
  console.log('境界:',JSON.stringify(s.realm));
  console.log('当前工作:',sumWork(s));
  console.log('灵石:',s.currency?.spiritStones,'位置:',`${s.motion?.x},${s.motion?.y}`);
  console.log('丹药额度:',JSON.stringify(s.pillAllowance));
  console.log('吐纳:',JSON.stringify({placeId:s.meditation?.placeId,rate:s.meditation?.rate,technique:s.techniques?.active,grade:s.meditation?.grade,maxLayer:s.meditation?.maxLayer}));
  const D=Object.keys(s.daily?.days||{}).sort().pop();
  console.log('今日日常(D'+D+'):',JSON.stringify(s.daily?.days?.[D]));
  console.log('周常:',JSON.stringify(s.quests?.weekly?.entries?.map(e=>({id:e.id,work:e.workId,kind:e.kind,p:e.progress+'/'+e.target,rewarded:e.rewarded}))));
  console.log('日常历练:',JSON.stringify(s.quests?.daily?.entries?.map(e=>({work:e.workId,p:e.progress+'/'+e.target,rewarded:e.rewarded}))));
  console.log('宗门:',cli.sectState?.sect?cli.sectState.sect.name:'未入宗门');
  console.log('收藏精通: spent='+s.collection?.spent+' ranks='+JSON.stringify(s.collection?.ranks));
  console.log('佩戴武器:',JSON.stringify(s.battleEquipment));
  const inv={...s.carried,...s.storage};
  console.log('药膳bone_crucian_broth:',count(s,'bone_crucian_broth'),' 灵草spirit_grass:',count(s,'spirit_grass'),' 松木pine_log:',count(s,'pine_log'));
  console.log('邮件:',s.mail?.length??'字段无',' 订单:',JSON.stringify(s.quests?.orders));
  cli.close();
})().catch(e=>{console.error(e);process.exit(1);});
