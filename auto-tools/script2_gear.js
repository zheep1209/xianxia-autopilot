// 第二条：锻造并佩戴青铜法剑（战力），顺手强化采集工具
// 用法: node script2_gear.js [--dry]
const {GameClient,DRY_RUN,bagQty,count}=require('./game_client');

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cli=new GameClient();

// 材料总库存（随身+背包+仓库）——工作扣料从仓库取，故用 count
function have(id){return count(cli.save,id);}

async function log(label){
  const s=cli.save;
  console.log(`[${label}] 铜${have('copper_ore')} 锡${have('tin_ore')} 锭${have('bronze_ingot')} 松木${have('pine_log')} 砂${have('quench_sand')} 法剑${have('bronze_spell_sword')} 灵石${s.currency?.spiritStones??0}`);
}

// 跑一个工作直到完成（或工位占用时先 stop）
async function runWork(workId,quantity,label){
  console.log(`\n>>> ${label||workId} ×${quantity}`);
  if(DRY_RUN){console.log(`  [dry] start ${workId} qty=${quantity}`);return true;}
  await cli.ensureFreeSlot();
  const r=await cli.task({c:'start',workId,quantity});
  console.log(`  start ${workId}: ${r&&r.ok?'ok':'fail '+(r&&r.message||JSON.stringify(r))}`);
  if(!r||!r.ok)return false;
  await cli.waitWorkDone(Math.max(60000,quantity*6000+30000));
  console.log(`  done. `+[`铜${have('copper_ore')}`,`锡${have('tin_ore')}`,`锭${have('bronze_ingot')}`,`松木${have('pine_log')}`,`剑${have('bronze_spell_sword')}`].join(' '));
  return true;
}

// 补足材料：采铜/锡/松木
async function ensureMaterial(id,workId,need){
  const cur=have(id);
  if(cur>=need){console.log(`  ${id} 现有${cur}≥${need}，跳过`);return true;}
  const qty=need-cur+2; // 留2个余量
  return runWork(workId,qty,`采集 ${id} 补${qty}`);
}

(async()=>{
  await cli.connect();await cli.waitSave(30000);
  await log('初始');
  const s=cli.save;
  console.log('当前装备 equipment:',JSON.stringify(s.equipment));
  console.log('佩戴栏 loadouts[0].gear:',JSON.stringify(s.loadouts?.[0]?.gear));
  console.log('收藏法剑相关 itemId 存在?',Object.keys({...s.carried,...s.storage,...s.inventory}).filter(k=>/sword|guard|staff|talisman/i.test(k)));

  // ===== 阶段A：锻青铜法剑并佩戴 =====
  // 3 青铜锭 + 1 松木 -> 1 青铜法剑；每锭 = 1铜 + 1锡
  const NEED_INGOT=3, NEED_COPPER=3, NEED_TIN=3, NEED_PINE=1;
  console.log('\n===== 阶段A: 青铜法剑 =====');
  await ensureMaterial('copper_ore','mine_copper',NEED_COPPER);
  await ensureMaterial('tin_ore','mine_tin',NEED_TIN);
  await ensureMaterial('pine_log','cut_pine',NEED_PINE);
  // 熔 3 锭
  if(have('bronze_ingot')<NEED_INGOT){
    await runWork('smelt_bronze',NEED_INGOT-have('bronze_ingot'),'熔炼青铜锭');
  }
  // 锻法剑
  if(have('bronze_spell_sword')<1){
    await runWork('forge_bronze_spell_sword',1,'锻造青铜法剑');
  }
  // 从仓库取法剑到随身（equip 只认随身）
  if(DRY_RUN){
    console.log('  [dry] withdraw bronze_spell_sword -> 随身');
    console.log('  [dry] equip bronze_spell_sword');
  }else{
    await cli.gotoWarehouse();
    if((cli.save.carried?.bronze_spell_sword||0)<1 && (cli.save.storage?.bronze_spell_sword||0)>0){
      const w=await cli.withdrawNeed('bronze_spell_sword',1);
      console.log('  取回法剑:',JSON.stringify(w));
    }
    const e=await cli.task({c:'equip',itemId:'bronze_spell_sword'});
    console.log('  equip:',JSON.stringify(e));
  }

  // ===== 阶段B：强化挖矿工具 +1（淬火砂 = 铜5+锡5）=====
  console.log('\n===== 阶段B: 强化挖矿工具 +1 =====');
  const SAND_COPPER=5,SAND_TIN=5;
  if(!DRY_RUN){
    await ensureMaterial('copper_ore','mine_copper',SAND_COPPER);
    await ensureMaterial('tin_ore','mine_tin',SAND_TIN);
    if(have('quench_sand')<1) await runWork('smelt_quench_sand',1,'熔炼淬火砂');
    await cli.gotoWarehouse();
    if((cli.save.carried?.quench_sand||0)<1 && (cli.save.storage?.quench_sand||0)>0){
      const w=await cli.withdrawNeed('quench_sand',1);
      console.log('  取回淬火砂:',JSON.stringify(w));
    }
    const e=await cli.task({c:'enhance',itemId:'bronze_pickaxe',where:'mining',target:1,once:true});
    console.log('  enhance bronze_pickaxe +1:',JSON.stringify(e));
  }else{
    console.log('  [dry] 采铜5锡5 -> 熔淬火砂 -> enhance bronze_pickaxe where=mining target=1');
  }

  await log('完成');
  console.log('\n最终装备:',JSON.stringify(cli.save.equipment));
  cli.close();
})().catch(e=>{console.error('ERR',e);cli.close();});
