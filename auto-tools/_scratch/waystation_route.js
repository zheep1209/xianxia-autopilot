// 驿台最短点亮路线计算器（离线，只读，不发任何协议包）
// 依据 island-chores-DTS3amrE.js 里的 fN 表与 dN 常量
const WS = [
  { id:'ws_town',           name:'望仙镇主阵', x:-6,   y:0,    fee:0,    unlocked:true },
  { id:'ws_west_forest',    name:'若木驿台',   x:-146, y:-16,  fee:200 },
  { id:'ws_sw_stele',       name:'断碑驿台',   x:-128, y:160,  fee:220 },
  { id:'ws_south_crater',   name:'炎谷驿台',   x:32,   y:186,  fee:200 },
  { id:'ws_east_ferry',     name:'云渡驿台',   x:164,  y:-26,  fee:200 },
  { id:'ws_north_plateau',  name:'云台驿台',   x:14,   y:-220, fee:480 },
  { id:'ws_east_isle',      name:'云岛驿台',   x:282,  y:-58,  fee:500 },
  { id:'ws_se_shoal',       name:'沉舟驿台',   x:230,  y:198,  fee:540 },
  { id:'ws_south_volcano',  name:'南荒驿台',   x:52,   y:260,  fee:520 },
  { id:'ws_sw_float',       name:'浮石驿台',   x:-236, y:232,  fee:560 },
  { id:'ws_yy_north',       name:'北冥驿台',   x:0,    y:-390, fee:1100 },
  { id:'ws_yy_east',        name:'仙屿驿台',   x:388,  y:32,   fee:1100 },
  { id:'ws_yy_south',       name:'南离驿台',   x:46,   y:404,  fee:1100 },
  { id:'ws_yy_sw',          name:'坤岳古驿',   x:-326, y:330,  fee:1100 },
  { id:'ws_yy_west',        name:'建木古驿',   x:-386, y:-36,  fee:1100 },
];
const R = 3, PER_TILE = 1.6, MIN_FEE = 150, MAX_FEE = 1800;
const d = (a,b)=>Math.hypot(b.x-a.x, b.y-a.y);
const crossFee = (a,b)=>Math.max(MIN_FEE, Math.min(MAX_FEE, Math.round(d(a,b)*PER_TILE)));

// Prim：从已点亮集合出发，每步走到"离已点亮集合最近"的未点亮驿台
function prim(startId){
  const visited = new Set([startId]);
  const order = [];
  let total = 0;
  while (visited.size < WS.length){
    let best = null;
    for (const w of WS) if (!visited.has(w.id))
      for (const v of WS) if (visited.has(v.id)){
        const dd = d(v,w);
        if (!best || dd < best.dd) best = { from:v, to:w, dd };
      }
    visited.add(best.to.id);
    total += best.dd;
    order.push(best);
  }
  return { order, total };
}

const res = prim('ws_town');
console.log('=== 点亮顺序（Prim 最小生成树，代价 = 步行直线距离）===');
let acc = 0;
res.order.forEach((s,i)=>{
  acc += s.dd;
  console.log(
    String(i+1).padStart(2)+'. 从 ['+s.from.name+'] → ['+s.to.name+']  '+
    s.dd.toFixed(1).padStart(6)+' 格   累计 '+acc.toFixed(1).padStart(7)+' 格'+
    '   直传费 '+crossFee(s.from,s.to)+' 灵石'
  );
});
console.log('');
console.log('总直线距离 = '+res.total.toFixed(1)+' 格');
const speeds = { '步行 4':4, '御剑·筑基 6':6, '御剑·金丹 7.5':7.5, '御剑·元婴 9.5':9.5, '封顶 16':16 };
console.log('');
console.log('=== 用时（秒 / 分）===');
for (const [k,v] of Object.entries(speeds)){
  const t = res.total / v;
  console.log(k.padEnd(16)+ t.toFixed(0).padStart(6)+' 秒  = '+ (t/60).toFixed(1)+' 分');
}

// 对照：朴素环线（最近邻，不利用传送）与全排列下界
function nnTour(startId){
  const left = new Set(WS.map(w=>w.id)); left.delete(startId);
  let cur = WS.find(w=>w.id===startId), tot = 0;
  const seq=[];
  while (left.size){
    let best=null;
    for (const w of WS) if (left.has(w.id)){ const dd=d(cur,w); if(!best||dd<best.dd) best={to:w,dd}; }
    left.delete(best.to.id); tot+=best.dd; seq.push(best); cur=best.to;
  }
  return {seq,tot};
}
const nn = nnTour('ws_town');
console.log('');
console.log('对照：不用传送的最近邻环线 = '+nn.tot.toFixed(1)+' 格');
console.log('MST 优势 = 少走 '+(nn.tot-res.total).toFixed(1)+' 格（'+((1-res.total/nn.tot)*100).toFixed(1)+'% 时间）');

// 跨站直传费用全表（按需查）
console.log('');
console.log('=== 跨站直传费用（灵石，round(距离x1.6) 夹 150..1800）===');
const head = WS.map(w=>w.name);
console.log('          '+head.map(h=>h.padStart(6)).join(''));
for (const a of WS) console.log(a.name.padEnd(10)+WS.map(b=>a.id===b.id?'     -':String(crossFee(a,b)).padStart(6)).join(''));
