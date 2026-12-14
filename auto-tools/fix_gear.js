// 修复：按真实实例 key 取回法剑并佩戴；取淬火砂强化挖矿工具
// 用法: node fix_gear.js [--dry]
const {GameClient,DRY_RUN,withdrawNeed}=require('./game_client');
const cli=new GameClient();

function findItem(save,prefix){
  for(const z of ['carried','inventory','storage']){
    const obj=save[z]||{};
    for(const k of Object.keys(obj)) if(k===prefix||k.startsWith(prefix+'~')) return {key:k,zone:z,qty:obj[k]};
  }
  return null;
}
function show(label){
  const s=cli.save;
  console.log(`[${label}] equipment=${JSON.stringify(s.equipment)} gearWear=${JSON.stringify(s.gearWear)}`);
  console.log(`  剑: ${JSON.stringify(findItem(s,'bronze_spell_sword'))}  砂: ${JSON.stringify(findItem(s,'quench_sand'))}`);
}

(async()=>{
  await cli.connect();await cli.waitSave(30000);
  show('初始');

  // === 阶段A: 取回法剑并佩戴 ===
  let sword=findItem(cli.save,'bronze_spell_sword');
  if(!sword){
    console.log('没有青铜法剑，先锻造:');
    if(!DRY_RUN){
      await cli.ensureFreeSlot();
      let r=await cli.task({c:'start',workId:'forge_bronze_spell_sword',quantity:1});
      console.log('  forge:',JSON.stringify(r&&r.ok));
      await cli.waitWorkDone(60000);
      sword=findItem(cli.save,'bronze_spell_sword');
    }
  }
  if(sword){
    if(DRY_RUN){console.log(`  [dry] withdraw ${sword.key} (from ${sword.zone}) + equip ${sword.key}`);}
    else{
      if(sword.zone==='storage'){
        await cli.gotoWarehouse();
        const w=await withdrawNeed(cli,sword.key,1);
        console.log('  取回法剑:',JSON.stringify(w&&w.ok));
      }
      const real=findItem(cli.save,'bronze_spell_sword');
      const key=real&&real.key||sword.key;
      const e=await cli.task({c:'equip',itemId:key});
      console.log(`  equip ${key}:`,JSON.stringify(e));
    }
  }

  // === 阶段B: 取砂强化挖矿工具 ===
  let sand=findItem(cli.save,'quench_sand');
  if(!sand){
    console.log('没有淬火砂，先熔炼（需铜5+锡5）:');
    if(!DRY_RUN){
      await cli.ensureFreeSlot();
      const r=await cli.task({c:'start',workId:'smelt_quench_sand',quantity:1});
      console.log('  smelt:',JSON.stringify(r));
      await cli.waitWorkDone(60000);
      sand=findItem(cli.save,'quench_sand');
    }
  }
  if(sand){
    if(DRY_RUN){console.log(`  [dry] withdraw ${sand.key} + enhance bronze_pickaxe where=mining target=1 once`);}
    else{
      if(sand.zone==='storage'){
        await cli.gotoWarehouse();
        const w=await withdrawNeed(cli,sand.key,1);
        console.log('  取回砂:',JSON.stringify(w&&w.ok));
      }
      const e=await cli.task({c:'enhance',itemId:'bronze_pickaxe',where:'mining',target:1,once:true});
      console.log('  enhance bronze_pickaxe +1:',JSON.stringify(e));
    }
  }

  show('完成');
  cli.close();
})().catch(e=>{console.error('ERR',e);cli.close();});
