// 驿台全点亮：A=时间最优(含瞬传) B=零灵石(纯步行最优) 离线只读，不发协议包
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
const N=WS.length, T=0;
const D=(a,b)=>Math.hypot(WS[b].x-WS[a].x, WS[b].y-WS[a].y);
const fee=(a,b)=>{ if(a===b)return 0;
  if(a===T)return WS[b].fee; if(b===T)return WS[a].fee;
  return Math.max(150,Math.min(1800,Math.round(D(a,b)*1.6))); };

// ---- MST（时间最优的理论下限，且可达：瞬传耗时≈0） ----
const tree=Array.from({length:N},()=>([]));
const inTree=new Set([T]); let mstLen=0;
while(inTree.size<N){
  let best=null;
  for(let w=0;w<N;w++) if(!inTree.has(w))
    for(const v of inTree){ const d=D(v,w); if(!best||d<best.d) best={p:v,c:w,d}; }
  inTree.add(best.c); mstLen+=best.d;
  tree[best.p].push({p:best.p,c:best.c,d:best.d}); tree[best.c].push({p:best.c,c:best.p,d:best.d});
}
// 生成所有合法点亮序（父先于子）做爬山，求"传送费最省"的顺序
function children(u,par){ return tree[u].filter(e=>e.c!==par).map(e=>({u:e.c,par:u,d:e.d})); }
function randOrder(){
  const order=[], q=[[T,-1]];
  while(q.length){
    const i=Math.floor(Math.random()*q.length); const [u,par]=q.splice(i,1)[0];
    for(const ch of children(u,par)){ order.push({from:u,to:ch.u,d:ch.d}); q.push([ch.u,u]); }
  }
  return order;
}
function costOf(order){ let cur=T,s=0; for(const e of order){ s+=fee(cur,e.from); cur=e.to; } return s; }
let bestOrd=null,bestCost=Infinity;
for(let it=0;it<4000;it++){
  const o=randOrder(), c=costOf(o);
  if(c<bestCost){bestCost=c;bestOrd=o;}
}
// 爬山：交换两步的位置（保持父子约束靠重生成）
let improved=true,guard=0;
while(improved&&guard++<600){
  improved=false;
  for(let i=0;i<bestOrd.length;i++) for(let j=i+1;j<bestOrd.length;j++){
    const o=bestOrd.slice(); [o[i],o[j]]=[o[j],o[i]];
    // 校验合法性：某步的 from 必须已点亮
    const lit=new Set([T]); let ok=true;
    for(const e of o){ if(!lit.has(e.from)){ok=false;break;} lit.add(e.to); }
    if(!ok) continue;
    const c=costOf(o);
    if(c<bestCost-1e-9){ bestCost=c; bestOrd=o; improved=true; }
  }
}

const spd=[["步行 4 格/秒",4],["御剑·筑基 6",6],["御剑·金丹 7.5",7.5],["御剑·元婴 9.5",9.5],["封顶 16",16]];
const fmt=s=>s<60?s.toFixed(0)+" 秒":Math.floor(s/60)+" 分 "+String(Math.round(s%60)).padStart(2,"0")+" 秒";

console.log("========== 方案 A：最短用时（瞬传不耗时间） ==========");
console.log("步行总长 = "+mstLen.toFixed(1)+" 格（= 最小生成树，理论下界且可达，已无更优解）");
console.log("传送费最省顺序 = "+bestCost+" 灵石\n");
console.log(" #  已点亮→待点亮            距离     传送费   累计距离");
let cur=T, acc=0, stones=0;
bestOrd.forEach((e,i)=>{ acc+=e.d; const f=fee(cur,e.from); stones+=f;
  console.log(String(i+1).padStart(2)+"  "+WS[e.from].n.padEnd(7)+"→ "+WS[e.to].n.padEnd(8)
   +" "+e.d.toFixed(1).padStart(6)+"格 "+String(f).padStart(5)+"石 "+acc.toFixed(0).padStart(6)+"格");
  cur=e.to; });
console.log("");
console.log("用时："+spd.map(([k,v])=>k+" "+fmt(mstLen/v)).join("  |  "));

// ---- B: 纯步行 Held-Karp ----
const K=1<<N, INF=Infinity;
const dp=new Float64Array(K*N).fill(INF), par=new Int16Array(K*N).fill(-1);
dp[(1<<T)*N+T]=0;
for(let m=0;m<K;m++) for(let last=0;last<N;last++){
  const c=dp[m*N+last]; if(c===INF||!(m&(1<<last))) continue;
  for(let nx=0;nx<N;nx++){ if(m&(1<<nx))continue;
    const nm=m|(1<<nx), nd=c+D(last,nx);
    if(nd<dp[nm*N+nx]){ dp[nm*N+nx]=nd; par[nm*N+nx]=last; } }
}
const FULL=K-1; let bB=INF,bL=-1;
for(let l=1;l<N;l++){ const v=dp[FULL*N+l]; if(v<bB){bB=v;bL=l;} }
const seq=[]; let m=FULL,l=bL;
while(l>0){ seq.push(l); const p=par[m*N+l]; m^=1<<l; l=p; }
seq.reverse();
console.log("");
console.log("========== 方案 B：零灵石纯步行（Held-Karp 精确最优） ==========");
console.log("最优总长 "+bB.toFixed(1)+" 格");
console.log("路线："+["望仙镇主阵",...seq.map(i=>WS[i].n)].join(" → "));
console.log("用时："+spd.map(([k,v])=>k+" "+fmt(bB/v)).join("  |  "));
console.log("");
console.log("========== 对比 ==========");
const row=(n,d,s)=>console.log(n.padEnd(20)+d.toFixed(0).padStart(7)+"格  "+String(s).padStart(5)+"石   "+[4,6,9.5,16].map(v=>fmt(d/v).padStart(11)).join(""));
console.log("方案                    距离    传送费   步行4        御剑6        御剑9.5      封顶16");
row("A 传送流(时间最优)",mstLen,bestCost);
row("B 纯步行(零灵石)",bB,0);
console.log("");
console.log("A 比 B 少走 "+(bB-mstLen).toFixed(0)+" 格，省 "+((1-mstLen/bB)*100).toFixed(1)+"% 时间，代价 "+bestCost+" 灵石");
console.log("身上 11345 灵石 → "+(11345>=bestCost?"够，剩 "+(11345-bestCost):"差 "+(bestCost-11345)));
