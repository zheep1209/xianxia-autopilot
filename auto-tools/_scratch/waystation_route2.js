// 驿台全点亮：最短时间（含瞬传）与最省灵石两套方案
const WS=[
 {id:"ws_town",n:"望仙镇主阵",x:-6,y:0,fee:0},
 {id:"ws_west_forest",n:"若木驿台",x:-146,y:-16,fee:200},
 {id:"ws_sw_stele",n:"断碑驿台",x:-128,y:160,fee:220},
 {id:"ws_south_crater",n:"炎谷驿台",x:32,y:186,fee:200},
 {id:"ws_east_ferry",n:"云渡驿台",x:164,y:-26,fee:200},
 {id:"ws_north_plateau",n:"云台驿台",x:14,y:-220,fee:480},
 {id:"ws_east_isle",n:"云岛驿台",x:282,y:-58,fee:500},
 {id:"ws_se_shoal",n:"沉舟驿台",x:230,y:198,fee:540},
 {id:"ws_south_volcano",n:"南荒驿台",x:52,y:260,fee:520},
 {id:"ws_sw_float",n:"浮石驿台",x:-236,y:232,fee:560},
 {id:"ws_yy_north",n:"北冥驿台",x:0,y:-390,fee:1100},
 {id:"ws_yy_east",n:"仙屿驿台",x:388,y:32,fee:1100},
 {id:"ws_yy_south",n:"南离驿台",x:46,y:404,fee:1100},
 {id:"ws_yy_sw",n:"坤岳古驿",x:-326,y:330,fee:1100},
 {id:"ws_yy_west",n:"建木古驿",x:-386,y:-36,fee:1100},
];
const N=WS.length, IDX=Object.fromEntries(WS.map((w,i)=>[w.id,i]));
const D=(a,b)=>Math.hypot(WS[b].x-WS[a].x, WS[b].y-WS[a].y);
const crossFee=(a,b)=>{ if(a===b)return 0;
  if(WS[a].id==="ws_town")return WS[b].fee;
  if(WS[b].id==="ws_town")return WS[a].fee;
  return Math.max(150,Math.min(1800,Math.round(D(a,b)*1.6))); };

// —— 方案 A：时间最优。瞬传不耗时，故最优 = MST（Prim） ——
function prim(){
  const inT=[false].fill?0:null;
  const lit=new Set([IDX["ws_town"]]), ord=[]; let tot=0;
  while(lit.size<N){
    let best=null;
    for(let w=0;w<N;w++) if(!lit.has(w))
      for(const v of lit){ const d=D(v,w); if(!best||d<best.d) best={from:v,to:w,d}; }
    lit.add(best.to); ord.push(best); tot+=best.d;
  }
  return {ord,tot};
}
const A=prim();
// 石头账：每次传送到"离目标最近的已点亮台"，从当前位置出发
function stoneCostA(ord,useReturnTalisman){
  let cur=IDX["ws_town"], stones=0; const rows=[];
  for(const s of ord){
    const hop=crossFee(cur,s.from);
    stones+=hop;
    rows.push({...s,fromCur:cur,hop});
    cur=s.to;
    if(useReturnTalisman && cur!==IDX["ws_town"]){ /* 回城符免费瞬回镇 */ cur=IDX["ws_town"]; rows.at(-1).freeReturn=true; }
  }
  return {rows,stones};
}
const Ab=stoneCostA(A.ord,false);
const Ac=stoneCostA(A.ord,true);

// —— 方案 B：纯走（不传），Held-Karp 求最短汉密尔顿路径（起点=镇） ——
const K=1<<(N-1), INF=1e18;
const dp=new Float64Array(K*N).fill(INF);
const par=new Int16Array(K*N).fill(-1);
const bit=(m,i)=>(m>>i)&1;
dp[(1<<0)*N+0]=0; // 用 0..N-1，起点固定 0
function kIdx(m,last){return m*N+last;}
// 重新定义 mask 含全部 N 位（0 为起点）
const FULL=(1<<N)-1;
dp[0]=0;
for(let m=0;m<(1<<N);m++){
  for(let last=0;last<N;last++){
    const cur=dp[m*N+last]; if(cur>=INF)continue;
    for(let nx=0;nx<N;nx++){
      if(bit(m,nx))continue;
      const nm=m|(1<<nx), nd=cur+D(last,nx);
      if(nd<dp[nm*N+nx]){ dp[nm*N+nx]=nd; par[nm*N+nx]=last; }
    }
  }
}
let bestB=INF,bLast=-1;
for(let l=1;l<N;l++){ const v=dp[FULL*N+l]; if(v<bestB){bestB=v;bLast=l;} }
const pathB=[]; let m=FULL,l=bLast;
while(l!==-1&&l!==0){ pathB.push(l); const p=par[m*N+l]; m^=(1<<l); l=p; }
pathB.reverse();

const spd={"步行 4":4,"御剑·筑基 6":6,"御剑·金丹 7.5":7.5,"御剑·元婴 9.5":9.5,"封顶 16":16};
const fmt=t=>{const s=t; return s<60?t.toFixed(0)+"s":Math.floor(t/60)+"m"+String(Math.round(t%60)).padStart(2,"0")+"s";};

console.log("========== 方案 A：最短时间（用传送，代价=灵石，耗时≈0） ==========");
console.log("理论下限 = 最小生成树 = "+A.tot.toFixed(1)+" 格（严格最优：每次从最近已点亮台出发，瞬传过去只需一瞬间）\n");
console.log("步骤  从[当前所在] 传送到 → [出发台]  →  步行点亮 [目标台]      距离     传送费");
let acc=0;
Ab.rows.forEach((r,i)=>{
  acc+=r.d;
  console.log(String(i+1).padStart(2)+"    "+WS[r.fromCur].n.padEnd(10)+"→ "+WS[r.from].n.padEnd(10)+"→ "+WS[r.to].n.padEnd(10)
   +" "+r.d.toFixed(1).padStart(6)+"格 累计"+acc.toFixed(0).padStart(5)+"  "+String(r.hop).padStart(4)+"石");
});
console.log("\n小计：步行 "+A.tot.toFixed(1)+" 格，传送费合计 "+Ab.stones+" 灵石（不够就把 回城符 用上）");
console.log("若每步结束都捏回城符（制符20级可自画，2张/份）：传送费降至 "+Ac.stones+" 灵石");

console.log("\n用时（按速度换算）：");
for(const [k,v] of Object.entries(spd)) console.log("  "+k.padEnd(14)+fmt(A.tot/v).padStart(8)+"   ("+(A.tot/v).toFixed(0)+" 秒)");

console.log("\n========== 方案 B：一分灵石不花（纯步行，Held-Karp 精确最优） ==========");
console.log("最优路径总长 = "+bestB.toFixed(1)+" 格");
let s2="望仙镇主阵"; pathB.forEach(i=>s2+=" → "+WS[i].n);
console.log(s2);
console.log("用时：");
for(const [k,v] of Object.entries(spd)) console.log("  "+k.padEnd(14)+fmt(bestB/v).padStart(8)+"   ("+(bestB/v).toFixed(0)+" 秒)");

console.log("\n========== 对比 ==========");
console.log("            步行总长      步行4     御剑6     御剑9.5   封顶16");
const row=(name,d)=>console.log(name.padEnd(12)+d.toFixed(0).padStart(8)+"格"+[4,6,9.5,16].map(v=>fmt(d/v).padStart(9)).join(""));
row("A 传送流",A.tot); row("B 纯步行",bestB);
console.log("\nA 比 B 少走 "+(bestB-A.tot).toFixed(0)+" 格（"+((1-A.tot/bestB)*100).toFixed(1)+"%），代价 "+Ab.stones+" 灵石");
console.log("当前身上灵石 11345，够不够："+(11345>=Ab.stones?"够，还剩 "+(11345-Ab.stones):"差 "+(Ab.stones-11345)));
