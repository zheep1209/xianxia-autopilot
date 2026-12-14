'use strict';
// 动态清今日猎令：每天从存档读 bounties.entries，逐条补差额，不写死地点/数量。
//   领地令 -> hunt_<territory>（territory 精确匹配，确定可做）
//   元素令 -> hunt_<实测属性领地>（entry.element = work 的 skill 属性，映射来自 auto_hunt.js 实测）
//   精英令 -> 战斗中「破甲」入账(broken)：克制怪物的某系伤害占比>50% 才触发。
//             所以按当前功法元素挑「被我克制」的 band2 怪领地（打得动 + 破甲达标），
//             首选不对时兜底遍历全部 band2 领地试探，靠 progress 增量自动锁定。
// 进度直接读存档 entry.progress（服务端持久化），跨天/重开自动跟上；只补差额，不从头打。
const fs = require('fs');
const path = require('path');
const { GameClient, count } = require('./game_client');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FOOD = 'bone_crucian_broth';

const EL_CN = { metal:'金', wood:'木', water:'水', fire:'火', earth:'土' };
const KIND_CN = { territory:'领地', broken:'精英', element:'元素' };
// 领地表 [id, 中文名, band, 五行属性]
// 属性来源：bundle 领地 kinds 里的 fight_<属性> 命名 + 怪 kind→element 表（dump_elements_full.js 实测）。
// 已按实测纠正 6 处旧推断错误：moss_glade→earth、iron_crags→metal、thunder_cliff→metal、
//   xuan_rock_vale→earth、frost_crag→water、wolf_heath→metal。
// 标 '?' 含义未明的领地（怪种类无 element 字段）保留原推断值，仅作后备候选。
const T = [
  ['t_lake_south','月泉湖南岸',5,'water'], ['t_marsh_edge','沼泽边缘',7,'water'],
  ['t_pirate_bay','水匪河湾',7,'water'], ['t_marsh','东南沼泽',8,'water'], ['t_dark_tide_reef','暗潮礁',7,'water'],
  ['t_forest_edge','西林边缘',6,'wood'], ['t_forest_deep','西林深处',7,'wood'], ['t_ancient_wood','西林古木',8,'wood'],
  ['t_heartwood','千年树心',10,'wood'], ['t_azure_breeze_wood','青风林',7,'wood'], ['t_xuan_vine_abyss','玄藤渊',7,'wood'],
  ['t_moss_glade','苔石林间',9,'earth'], ['t_mist_valley','雾藤谷',9,'wood'],
  ['t_ember_slope','南郊赤坡',6,'fire'], ['t_iron_crags','铁焰崖',7,'metal'], ['t_crimson_mouth','赤炎谷口',7,'fire'],
  ['t_scorch_rift','焦岩裂谷',7,'fire'], ['t_lava_terrace','熔岩台',7,'fire'], ['t_red_hills','南部赤丘',7,'fire'],
  ['t_red_sand_slope','赤砂坡',7,'fire'], ['t_thunder_cliff','雷鸣崖',6,'metal'],
  ['t_stone_edge','西南石原边',6,'metal'], ['t_stone_plain','西南石原',8,'metal'], ['t_canyon','矿谷碎石',6,'metal'],
  ['t_xuan_rock_vale','玄岩谷',7,'earth'], ['t_ancient_stone_wood','古石林',7,'metal'], ['t_frost_crag','霜岩岗',7,'water'],
  ['t_mud_valley','南郊泥谷',6,'earth'], ['t_highlands','黄土高地',7,'earth'], ['t_skybreak_cliff','断空崖',7,'earth'],
  ['t_cold_pine_gorge','寒松峡',7,'earth'], ['t_herb_slope','灵药坡',9,'wood'], ['t_meadow_east','东郊草甸',6,'wood'],
  ['t_meadow_west','西郊草甸',6,'earth'], ['t_wolf_heath','北麓狼原',7,'metal'], ['t_bear_vale','东林熊谷',8,'earth'],
  ['t_cult_lair','邪修洞府',8,'fire'], ['t_rogue_outpost','叛门据点',8,'fire'], ['t_bandit_camp','东林山贼营',7,'earth'],
  ['t_cloud_pine_slope','云松坡',6,'wood'], ['t_cloud_shrine','云台古观',6,'metal'], ['t_shrine_ruins','古祠遗址',9,'earth'],
  ['t_east_deep_vale','东林深谷',7,'wood'],
];
// 元素令入账条件（bundle 实测，probe_element_map2.js + probe_element_find.js 确认）：
//   H_ 谓词：element令要求 入账怪.element === 令.element 且 入账怪.band >= 令.band。
//   入账怪 = t.territory 里实际打的怪（不是领地标注属性），band 用怪自己的 band。
//   所以必须挑「band 达标 + 含该属性怪」的领地，band1 怪永远喂不了 band2 令。
// 确定映射：band2 起、含该属性怪的最低档领地（band2 令用 band2 怪，稳妥）。
const ELEM_WORK = {
  wood:'hunt_t_forest_deep',   // band2 forest_monkey:wood（森林边缘 band1 已实测无效）
  water:'hunt_t_marsh_edge',   // band2 marsh_frog:water（湖岸 band1 不够）
  fire:'hunt_t_red_hills',     // band2 fire_fox:fire
  metal:'hunt_t_stone_plain',  // band2 rock_eagle:metal（石原边 band1 不够）
  earth:'hunt_t_canyon',       // band2 stone_beetle:earth
};
// 后备：每个属性所有「band 达标 + 含该属性怪」的领地（probe_element_find.js 实测）。
const ELEM_CANDIDATES = {
  wood:['hunt_t_forest_deep','hunt_t_bandit_camp','hunt_t_ancient_wood','hunt_t_moss_glade','hunt_t_mist_valley'],
  water:['hunt_t_marsh_edge','hunt_t_pirate_bay','hunt_t_marsh','hunt_t_dark_tide_reef'],
  fire:['hunt_t_red_hills','hunt_t_crimson_mouth','hunt_t_scorch_rift','hunt_t_lava_terrace'],
  metal:['hunt_t_bandit_camp','hunt_t_wolf_heath','hunt_t_stone_plain','hunt_t_iron_crags'],
  earth:['hunt_t_canyon','hunt_t_highlands','hunt_t_moss_glade','hunt_t_xuan_rock_vale'],
};
// 破甲令首选：当前功法元素 → 被我克制的怪元素 → 对应 band2 领地。
// 相克链 zT：木克土、土克水、水克火、火克金、金克木（bundle zT/BT 表实测）。
const BEIKE = { wood:'earth', earth:'water', water:'fire', fire:'metal', metal:'wood' };
const COUNTER_LAND = {
  wood:  ['hunt_t_highlands','hunt_t_canyon'],       // 木克土
  earth: ['hunt_t_marsh_edge'],                      // 土克水
  water: ['hunt_t_red_hills'],                       // 水克火
  fire:  ['hunt_t_stone_plain','hunt_t_wolf_heath'], // 火克金
  metal: ['hunt_t_forest_deep'],                     // 金克木
};
// 功法 id 前缀即元素（basic_breathing 无五行 → null）。注意功法影响吐纳，
// 攻击元素以实际技能为准；所以首选之外仍遍历全部 band2 兜底，靠 progress 增量锁定真正有效的领地。
const skillElement = save => {
  const m = String(save?.techniques?.active || '').match(/^(metal|wood|water|fire|earth)_/);
  return m ? m[1] : null;
};
const terById = id => T.find(x=>x[0]===id);
const terName = id => (terById(id)||[])[1] || id;
const workCN  = id => { const t=id.startsWith('hunt_')?id.slice(5):id; const n=terName(t); return n!==t?`${n}狩猎`:id; };
const okText  = r => r && r.ok ? '成功' : `失败（${r?.message || '无回执'}）`;
const DAY_MS=864e5, EE=108e5;
const gameDay = t => Math.floor((t+EE)/DAY_MS);
const slips = save => save.bounties?.entries || [];
const curProg = (save,id) => (slips(save).find(x=>x.id===id)||{}).progress || 0;
const label = e => e.kind==='territory' ? `领地·${terName(e.territory)}`
                 : e.kind==='element' ? `${EL_CN[e.element]||e.element}属`
                 : '精英·相克';

// 返回该令的候选 workId 列表（按优先级）+ 每批试探只数。
// 领地真实 band（bundle HA 表实测，probe_element_find.js）；T[2] 那列是难度值不是 band，别混用。
const TERR_BAND = {
  t_forest_deep:2, t_bandit_camp:2, t_ancient_wood:3, t_moss_glade:4, t_mist_valley:4,
  t_heartwood:5, t_cloud_pine_slope:6, t_east_deep_vale:5, t_azure_breeze_wood:6, t_xuan_vine_abyss:6,
  t_marsh_edge:2, t_pirate_bay:3, t_marsh:3, t_dark_tide_reef:6,
  t_red_hills:2, t_crimson_mouth:4, t_scorch_rift:5, t_lava_terrace:6,
  t_stone_plain:2, t_wolf_heath:2, t_iron_crags:4,
  t_canyon:2, t_highlands:2, t_xuan_rock_vale:6, t_ancient_stone_wood:4,
};
function planFor(e, save) {
  const currentSave = save;
  const needBand = e.band || 0;
  if (e.kind === 'territory') return { ids:[`hunt_${e.territory}`], probe:9999, fixed:true };
  if (e.kind === 'element') {
    const primary = ELEM_WORK[e.element];
    // 候选按 band 从低到高：优先用刚好达标的怪，-band 高怪多但概率被同领地其它属性怪稀释
    const cand = (ELEM_CANDIDATES[e.element]||[])
      .filter(id => (TERR_BAND[id.slice(5)]||0) >= needBand)
      .sort((a,b)=>(TERR_BAND[a.slice(5)]||0)-(TERR_BAND[b.slice(5)]||0));
    const ids = [...new Set([primary, ...cand].filter(Boolean))];
    return { ids, probe:6, fixed:ids.length>0 };
  }
  // 精英令靠破甲：band 达标即可（今日令 band2，别去高 band 挨揍）。
  // 首选「被当前功法元素克制」的 band2 领地，随后用其余 band2 领地兜底试探。
  const elem = skillElement(currentSave);
  const first = elem ? (COUNTER_LAND[elem]||[]).filter(id=>(TERR_BAND[id.slice(5)]||0)>=needBand) : [];
  const others = Object.keys(TERR_BAND)
    .filter(id=>(TERR_BAND[id]||0)>=needBand && !first.includes('hunt_'+id))
    .sort((a,b)=>TERR_BAND[a]-TERR_BAND[b])
    .map(id=>'hunt_'+id);
  const ids = [...new Set([...first, ...others])];
  return { ids, probe:15, fixed:false, elem };
}

// 把某条令打到 want（进度值）。工位空了就补药膳再 start，直到达标或超时。
async function push(cli, e, wid, want, log) {
  const deadline = Date.now() + 12*60*1000;
  while (Date.now() < deadline) {
    const prog = curProg(cli.save, e.id);
    if (prog >= want) return true;
    if (!cli.save.task) {
      const have = count(cli.save, FOOD);
      if (have > 0) {
        await cli.gotoWarehouse();
        await cli.task({ c:'withdraw', itemId:FOOD, quantity:Math.min(have,20) });
      }
      const need = want - prog;
      const care = cli.save.huntCare ?? { pill:.2, manaPill:0, calmPill:0, calmManaPill:0, rest:.5, restTo:.7, retreat:.2 };
      const st = await cli.task({ c:'start', workId:wid, quantity:need, care });
      log(`    start ${workCN(wid)} 补${need}只：${okText(st)}`);
      if (!st || !st.ok) return false;
    }
    await sleep(15000);
    await cli.resync();
    const t = cli.save.task;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12:false });
    log(`    [${ts}] ${label(e)} ${curProg(cli.save,e.id)}/${e.target} ${t?`[${workCN(t.workId)} ${t.completed||0}/${t.quantity??'∞'}]`:'空闲'} 药膳=${count(cli.save,FOOD)}`);
  }
  return curProg(cli.save, e.id) >= want;
}

async function main() {
  const cli = new GameClient();
  await cli.connect(); await cli.waitSave();
  const rh = await cli.task({ c:'rest_at_home', on:true });
  console.log(`开启回城打坐：${okText(rh)}`);
  console.log('今日猎令：', slips(cli.save).map(e=>`${label(e)} ${e.progress||0}/${e.target}（档位${e.band??'-'}）`).join('；'));
  const log = s => console.log(s);
  const deadline = Date.now() + 90*60*1000;
  while (Date.now() < deadline) {
    const b = cli.save.bounties || {};
    if ((b.day ?? 0) !== gameDay(cli.serverTime) || !slips(cli.save).length) {
      await sleep(15000); await cli.resync(); continue;
    }
    const todo = slips(cli.save).filter(e => !e.claimed && (e.progress||0) < (e.target||0));
    if (!todo.length) { console.log(`三张猎令全满：${slips(cli.save).map(e=>`${label(e)} ${e.progress}/${e.target}`).join('  ')}`); break; }
    // 精英令放最后：先靠领地令/元素令的过程蹭破甲
    todo.sort((a,b)=>(a.kind==='broken')-(b.kind==='broken'));
    const e = todo[0];
    const plan = planFor(e, cli.save);
    log(`\n处理 ${label(e)} ${curProg(cli.save,e.id)}/${e.target}（${plan.fixed?'确定':'候选'} ${plan.ids.length} 个领地${plan.elem?`，功法=${EL_CN[plan.elem]}`:''}）`);
    let locked = false;
    for (const wid of plan.ids) {
      await cli.ensureFreeSlot();
      const before = curProg(cli.save, e.id);
      const probeTo = Math.min(e.target, before + plan.probe);
      const got = await push(cli, e, wid, probeTo, log);
      const after = curProg(cli.save, e.id);
      if (after > before) {
        locked = true;
        log(`  ✓ 锁定 ${workCN(wid)}（${before}→${after}），打满剩余`);
        if (after < e.target) await push(cli, e, wid, e.target, log);
        break;
      }
      if (!got) { await cli.task({ c:'stop' }); await sleep(800); await cli.resync(); }
    }
    await cli.resync();
    if (!locked) log(`  ⏳ 该令本轮未推进，下轮再试（精英令靠破甲，可能需多打）`);
  }
  console.log('结束：', slips(cli.save).map(e=>`${label(e)} ${e.progress}/${e.target}`).join('  '));
  process.exit(0);
}
main().catch(e => { console.error('[异常]', e); process.exit(1); });
