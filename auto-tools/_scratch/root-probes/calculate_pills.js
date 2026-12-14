// 全境界修为丹 / 晋阶丹需求表（只算正常丹）
// 数据来源: island-chores-D7IPcKmW.js  变量 tf / af / 物品 pill.cultivation / mf()

const CFG = {
  ningqi:  { pill:'qi_pill',       per:10,  advItem:'qi_advancement_pill',
             need:[100,150,200,300,450,650,900,1200,1600], adv:[1,1,2,2,3,3,4,4] },
  zhuji:   { pill:'essence_pill',  per:30,  advItem:'zhuji_advancement_pill',
             need:[2450,2900,3350,2900,3430,3970,3400,4030,4670], adv:[1,1,4,1,1,5,1,1] },
  jindan:  { pill:'ningyuan_pill', per:90,  advItem:'jindan_advancement_pill',
             need:[37300,41400,45400,49500,43900,48700,53600,58400,51900,57600,63300,69000],
             adv:[1,1,1,5,1,1,1,6,1,1,1] },
  yuanying:{ pill:'yangying_pill', per:270, advItem:'yuanying_advancement_pill',
             need:[443500,480100,516700,553300,589900,522700,565800,609000,652100,695200,617800,668700,719700,770700,821600],
             adv:[1,1,1,1,6,1,1,1,1,7,1,1,1,1] },
};

// 只算正常丹的核心判定：目标数 = ceil(本境剩余容量内还差的修为 / 每颗效力)
// 封顶用 df().remaining = capacity - cultivation，避免超出本境容量白炼（服不进去）
function pillTarget(realm, stage, cultivation) {
  const c = CFG[realm];
  const capacity = c.need.slice(stage - 1).reduce((a,b)=>a+b,0); // 本境剩余各层总需求
  const remaining = Math.max(0, capacity - cultivation);         // 服丹函数 mf() 的封顶
  return Math.ceil(remaining / c.per);
}

// 检测补料循环（伪代码，对应命令白名单里的 start / withdraw / consume）
//   while true:
//     have = 储物袋 + 仓库里的 c.pill 数量        // 只认正常丹，劣丹不计
//     if have >= target: break                   // 够数就停炼
//     task({c:'start', workId:'brew_'+...})       // 不够就排一炉 brew_xxx_pill
//     等回包，重读 game 帧的 inventory/carried 再判定

for (const [realm, c] of Object.entries(CFG)) {
  const perLayer = c.need.map(n => Math.ceil(n / c.per));
  console.log(`\n===== ${realm}  丹药 ${c.pill} (+${c.per}/颗) =====`);
  console.log(`各层修为丹: ${perLayer.join(', ')}   全程合计 ${perLayer.reduce((a,b)=>a+b,0)} 颗`);
  console.log(`晋阶丹效力/层: ${c.adv.join(', ')}   全程合计 ${c.adv.reduce((a,b)=>a+b,0)} 效力(颗)`);
}

console.log('\n===== 当前账号 (ningqi 1层, 修为16.35) =====');
console.log(`目标丹药数(封顶本境容量): ${pillTarget('ningqi',1,16.35)} 颗`);
console.log(`够升第2层: ${Math.ceil((100-16.35)/10)} 颗  今日额度49份 → 最多服49颗`);
console.log(`攒满炼气全境(5550修为)可连升 8 层，需晋阶丹累计效力 20`);
