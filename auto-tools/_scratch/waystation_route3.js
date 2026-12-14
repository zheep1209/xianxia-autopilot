// 驿台全点亮：两套方案（A=最短时间/用传送, B=零灵石纯步行） 离线只读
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

// ---------- A: MST（时间最优下限） ----------
const inTree=new Set([T]); const edges=[];
while(inTree.size<N){
  let best=null;
  for(let w=0;w<N;w++) if(!inTree.has(w))
    for(const v of inTree){ const d=D(v,w); if(!best||d<best.d) best={from:v,to:w,d}; }
  inTree.add(best.to); edges.push(best);
}
// 邻接表，DFS 序（同样 2218 格，但连跳更近更省灵石）
const adj=Array.from({length:N},()=>[]);
edges.forEach(e=>{adj[e.from].push(e); adj[e.to].push({from:e.to,to:e.from,d:e.d});});
const route=[]; { const seen=new Set([T]); (function dfs(u){ for(const e of adj[u]){ if(seen.has(e.to))continue; seen.add(e.to); route.push(e); dfs(e.to);} })(T); }
// 也生成 BFS(按层) 序作对比
const routeBFS=[]; { const lit=new Set([T]), q=[T];
  while(q.length){ const u=q.shift();
    for(const e of adj[u]) if(!lit.has(e.to)){ lit.add(e.to); routeBFS.push(e); q.push(e.to);} } }

function settle(ord){
  let cur=T, stones=0, dist=0; const rows=[];
  for(const e of ord){
    const hop=fee(cur,e.from); stones+=hop; dist+=e.d;
    rows.push({...e,cur,hop}); cur=e.to;
  }
  return {rows,stones,dist};
}
const A=settle(route), AB=settle(routeBFS);

const spd=[["步行 4 格/秒",4],["御剑·筑基 6",6],["御剑·金丹 7.5",7.5],["御剑·元婴 9.5",9.5],["封顶 16",16]];
const fmt=s=>s<60?s.toFixed(0)+" 秒":Math.floor(s/60)+" 分 "+Math.round(s%60).toString().padStart(2,"0")+" 秒";

function show(tag,R){
  console.log("========== "+tag+" ==========");
  console.log("总步行 "+R.dist.toFixed(1)+" 格；传送费合计 "+R.stones+" 灵石\n");
  console.log(" #  起跳台(已点亮)          →  目标驿台(待点亮)      距离    传送费  到达后累计");
  let acc=0;
  R.rows.forEach((r,i)=>{ acc+=r.d;
    console.log(String(i+1).padStart(2)+"  "+WS[r.from].n.padEnd(12)+"→ "+WS[r.to].n.padEnd(12)
      +" "+r.d.toFixed(1).padStart(6)+"格 "+String(r.hop).padStart(5)+"石 "+acc.toFixed(0).padStart(6)+"格");
  });
  console.log("");
  console.log("用时： "+spd.map(([k,v])=>k+"="+fmt(R.dist/v)).join("   "));
  console.log("");
}
show("方案 A-1：时间最优 · DFS 顺序（推荐）", A);
show("方案 A-2：时间最优 · 层次顺序", AB);

// ---------- B: 纯步行 Held-Karp 精确最优（零灵石） ----------
const K=1<<N; const INF=Infinity;
const dp=new Float64Array(K*N).fill(INF), par=new Int16Array(K*N).fill(-1);
dp[0*N+T]=0;
for(let m=0;m<K;m++) for(let last=0;last<N;last++){
  const cur=dp[m*N+last]; if(cur===INF) continue;
  if(!(m&(1<<last))) continue;
  for(let nx=0;nx<N;nx++){ if(m&(1<<nx)) continue;
    const nm=m|(1<<nx), nd=cur+D(last,nx);
    if(nd<dp[nm*N+nx]){ dp[nm*N+nx]=nd; par[nm*N+nx]=last; } }
}
const FULL=(K-1);
let bestB=INF,last=-1;
for(let l=1;l<N;l++){ const v=dp[FULL*N+l]; if(v<bestB){bestB=v;last=l;} }
const seq=[]; let m=FULL, l=last;
while(l>0){ seq.push(l); const p=par[m*N+l]; m^=1<<l; l=p; }
seq.reverse();
console.log("========== 方案 B：零灵石 · 纯步行（Held-Karp 精确最优） ==========");
console.log("最优总长 "+bestB.toFixed(1)+" 格\n");
console.log("路线："+["望仙镇主阵",...seq.map(i=>WS[i].n)].join(" → ")+"\n");
console.log("用时： "+spd.map(([k,v])=>k+"="+fmt(bestB/v)).join("   "));
console.log("");
console.log("========== 对比 ==========");
console.log("方案                    步行距离    步行4      御剑6      御剑9.5    封顶16");
const row=(n,d)=>console.log(n.padEnd(22)+d.toFixed(0).padStart(7)+"格"+[4,6,9.5,16].map(v=>fmt(d/v).padStart(11)).join(""));
row("A-1 传送流(DFS)",A.dist); row("A-2 传送流(层次)",AB.dist); row("B 纯步行(最优)",bestB);
console.log("");
console.log("A-1 比 B 少走 "+(bestB-A.dist).toFixed(0)+" 格 = "+((1-A.dist/bestB)*100).toFixed(1)+"%，代价 "+A.stones+" 灵石");
console.log("身上 11345 灵石："+(11345>=A.stones?"够用，剩 "+(11345-A.stones):"差 "+(A.stones-11345)));

