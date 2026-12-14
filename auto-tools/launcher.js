// 修仙自动化控制台 —— 本地网页服务
// 双击 启动控制台.bat 即可；浏览器打开 http://127.0.0.1:9876
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { formatProgress } = require('./show_progress');
const itemLookup = require('./item_lookup');

const PORT = 9876;
const DIR = __dirname;
const NODE = process.execPath;
const LOGDIR = path.join(DIR, '_logs');
fs.mkdirSync(LOGDIR, { recursive: true });
const OVERVIEW = path.join(LOGDIR, 'overview.json');

// ============ 分组 ============
// 每组一个「一键做完」（chain = 组级一键链的 job id，点它串行跑完整组）；单卡按钮全部保留。
const GROUPS = [
  { key:'daily', name:'日常 · 周常', icon:'🔥', chain:'chain_daily', chainName:'一键清日常' },
  { key:'baiyi', name:'自动百艺',   icon:'⚒️', chain:null },
  { key:'cult',  name:'吐纳修为',   icon:'☯️', chain:'chain_cult',  chainName:'一键拉修为' },
  { key:'items', name:'合成查询',   icon:'📖', chain:null },
  { key:'sys',   name:'系统工具',   icon:'🛠️', chain:null },
];

// ============ 任务清单（想加任务就在下面加一条）============
// group: 所属分组；groupBtn:true = 只作为组级按钮、不渲染成卡片
const JOBS = [
  // ---- 🔥 日常 · 周常 ----
  { id:'chain_daily', name:'一键清日常', icon:'🚀', color:'#46b96b', group:'daily', groupBtn:true,
    desc:'每日历练→委托→周常(领奖+下发)→丹药→猎令→领奖/宗门→百艺挂机（精通/吐纳不代劳）', cmd:'node run_chain.js daily' },
  { id:'daily', name:'每日日常一键(完整)', icon:'📅', color:'#46b96b', group:'daily',
    desc:'领奖 → 精通加点 → 宗门 → 周常 → 吐纳 → 挂机采集（含全部阶段，想自己控制加点就别点这个，用组级一键）', cmd:'node daily_auto.js', dry:'node daily_auto.js --dry' },
  { id:'weekly', name:'周常一键(执行+领奖)', icon:'🗓️', color:'#6b9bd6', group:'daily',
    desc:'领已完成周常奖励 → 下发待办周常（战斗类走地域狩猎），做完可再点一次领奖', cmd:'node auto_weekly.js', dry:'node auto_weekly.js --dry' },
  { id:'daily_quest', name:'一键完成每日历练', icon:'✅', color:'#5fbf6a', group:'daily',
    desc:'逐个做掉当日 3 项历练（战斗/钓鱼/制作），进度满自动领奖', cmd:'node auto_daily_quest.js', dry:'node auto_daily_quest.js --dry' },
  { id:'daily_claim', name:'每日历练领奖', icon:'🎁', color:'#67b86b', group:'daily',
    desc:'只领每日/每周历练 + 猎令里已达标未领的奖励（不做别的）', cmd:'node daily_auto.js --only=1', dry:'node daily_auto.js --only=1 --dry' },
  { id:'orders', name:'望仙镇委托上交', icon:'📜', color:'#b8915a', doneKey:'ordersDone', group:'daily',
    desc:'仓库备齐的委托逐单上交，最多 3 单/天（缺料会自行备料）', cmd:'node auto_orders.js', dry:'node auto_orders.js --dry' },
  { id:'pill', name:'丹药晋阶闭环', icon:'💊', color:'#c86bd6', group:'daily',
    desc:'采料 → 炼丹 → 服丹 → 达标自动晋阶，今日额度用完自动停', cmd:'node auto_pill.js', dry:'node auto_pill.js --dry' },
  { id:'bounty', name:'今日猎令', icon:'🏹', color:'#e08b3c', doneKey:'bountyDone', group:'daily',
    desc:'月泉湖南岸一次清水属 / 领地 / 精英三张，灵石+猎功', cmd:'node auto_bounty.js' },
  { id:'hunt', name:'自动狩猎（战斗周常）', icon:'⚔️', color:'#d9536b', doneKey:'combatDone', group:'daily',
    desc:'南郊泥谷打土系怪，补满战斗周常 30/30（做完自动禁用，下周重置）', cmd:'node auto_hunt.js --probe', dry:'node auto_hunt.js --dry' },
  // ---- ⚒️ 自动百艺 ----
  { id:'baiyi', name:'自动百艺', icon:'⚒️', color:'#3fa89a', group:'baiyi',
    desc:'每门采集自动选当前最高可达档刷经验，最高技能那门无限兜底防离线；二产炼丹按额度、三产顺手铸锭。任务优先（先跑一键清日常）', cmd:'node auto_baiyi.js', dry:'node auto_baiyi.js --dry' },
  // 采集四门单键：不消耗任何材料，quantity:null 无限执行
  { id:'gather_herb', name:'无限采药', icon:'🌿', color:'#46b96b', group:'baiyi',
    desc:'只做采药：按当前采药等级选最高可达档，quantity:null 无限采，不消耗材料（离线也照采）', cmd:'node auto_baiyi.js --gather=herbalism', dry:'node auto_baiyi.js --gather=herbalism --dry' },
  { id:'gather_wood', name:'无限伐木', icon:'🪵', color:'#a0784a', group:'baiyi',
    desc:'只做伐木：按当前伐木等级选最高可达档，quantity:null 无限砍，不消耗材料（离线也照采）', cmd:'node auto_baiyi.js --gather=woodcutting', dry:'node auto_baiyi.js --gather=woodcutting --dry' },
  { id:'gather_mine', name:'无限采矿', icon:'⛏️', color:'#6b8fa8', group:'baiyi',
    desc:'只做采矿：按当前采矿等级选最高可达档，quantity:null 无限挖，不消耗材料（离线也照采）', cmd:'node auto_baiyi.js --gather=mining', dry:'node auto_baiyi.js --gather=mining --dry' },
  { id:'gather_fish', name:'无限钓鱼', icon:'🎣', color:'#4aa3df', group:'baiyi',
    desc:'只做钓鱼（自动备饵）：按当前钓鱼等级选最高可达档，quantity:null 无限钓，不消耗炼制材料', cmd:'node auto_baiyi.js --gather=fishing', dry:'node auto_baiyi.js --gather=fishing --dry' },
  // ---- ☯️ 吐纳修为 ----
  { id:'chain_cult', name:'一键拉修为', icon:'🚀', color:'#7b68ee', group:'cult', groupBtn:true,
    desc:'跑到效率最高的青木林坐下，无限吐纳把修为拉到本境满', cmd:'node run_chain.js cult' },
  { id:'meditate', name:'无限吐纳挂机·青木林', icon:'☯️', color:'#7b68ee', group:'cult',
    desc:'走到效率最高的青木林坐下，修为随时间自动涨到本境满', cmd:'node infinite_meditate.js', dry:'node infinite_meditate.js --dry' },
  { id:'tech', name:'换功法·青木林', icon:'🌿', color:'#5aa45a', group:'cult',
    desc:'买青木诀、改修、挪到青木林吐纳（已做过可略）', cmd:'node script1_technique.js', dry:'node script1_technique.js --dry' },
  { id:'rest', name:'回城打坐', icon:'🧘', color:'#3fb9a5', doneKey:'restAtHome', group:'cult',
    desc:'回城存放/补给后打坐到血蓝全满再出发', cmd:'node switch_rest.js --on', offCmd:'node switch_rest.js --off' },
  // ---- 📖 合成查询 ----
  { id:'itemLookup', name:'物品合成树查询', icon:'📖', color:'#d4a017', group:'items', lookup:true,
    desc:'输入任意物品名/数量，反推完整合成树：缺多少基础材料、怎么采、中间产物怎么合成', cmd:'' },
  // ---- 🛠️ 系统工具 ----
  { id:'status', name:'刷新状态', icon:'📊', color:'#4aa3df', group:'sys',
    desc:'只读。重新拉取存档，刷新顶部状态面板', cmd:'node status_snapshot.js' },
  { id:'loot', name:'自动捡遗落物', icon:'💎', color:'#39b0c4', group:'sys',
    desc:'捡完当前遗落物就退出，不占控制台，捡完可继续跑别的任务（想常驻守护加 --watch）', cmd:'node auto_loot.js', dry:'node auto_loot.js --dry' },
  { id:'boss', name:'首领自动讨伐', icon:'🐉', color:'#e0b84b', doneKey:'bossOn', group:'sys',
    desc:'首领现身时做什么都放下前往，打完回来接着干（持久生效）', cmd:'node auto_boss_call.js', offCmd:'node auto_boss_call.js --mode=off' },
];

let current = null; // {id,name,child,log,started,finished,cmd}

function logFile(id) { return path.join(LOGDIR, id + '.log'); }

// ---- 状态快照：单独进程拉存档写 overview.json（不占长连接，避免与任务并发互踢）----
function refreshOverview() {
  if (current && !current.finished) return; // 任务运行中不同时连
  const lp = path.join(LOGDIR, 'status.log');
  fs.writeFileSync(lp, '');
  const fd = fs.openSync(lp, 'a');
  const child = spawn(NODE, ['status_snapshot.js'], {
    cwd: DIR, stdio:['ignore', fd, fd], windowsHide:true,
    env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED:'0' }
  });
  child.on('exit', () => { try { fs.closeSync(fd); } catch(e){} });
}

function startJob(id, dry, off) {
  if (current && !current.finished) return { ok:false, msg:'已有任务在运行，请先等它结束或点停止' };
  const job = JOBS.find(j => j.id === id);
  if (!job) return { ok:false, msg:'未知任务' };
  // off=1 且有 offCmd 时用关闭命令（首领/回城打坐的关闭入口）
  const cmd = off ? (job.offCmd || job.cmd) : ((dry && job.dry) ? job.dry : job.cmd);
  const parts = cmd.split(/\s+/).filter(p => p !== 'node');
  const file = parts.shift();
  const lp = logFile(id);
  fs.writeFileSync(lp, `[启动] ${new Date().toLocaleString('zh-CN')}  ${cmd}\n`);
  const fd = fs.openSync(lp, 'a');
  const child = spawn(NODE, [file, ...parts], {
    cwd: DIR, stdio:['ignore', fd, fd], windowsHide:true,
    // LIVE_FOCUS=1 让任务脚本自己写 live_focus.json，控制台秒级读焦点（不新建游戏连接）
    env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED:'0', LIVE_FOCUS: dry ? '0' : '1' }
  });
  current = { id, name:job.name, child, log:lp, started:Date.now(), finished:false, cmd };
  child.on('exit', code => {
    try { fs.appendFileSync(lp, `\n[结束] 退出码 ${code}  ${new Date().toLocaleString('zh-CN')}\n`); } catch(e){}
    if (current && current.child === child) current.finished = true;
    try { fs.closeSync(fd); } catch(e){}
    refreshOverview(); // 任务结束后自动刷新状态面板
  });
  return { ok:true };
}

function stopJob() {
  if (!current) return { ok:false, msg:'没有运行中的任务' };
  try { fs.appendFileSync(current.log, `\n[手动停止] ${new Date().toLocaleString('zh-CN')}\n`); } catch(e){}
  try { current.child.kill(); } catch(e){}
  current.finished = true;
  return { ok:true, msg:'已发送停止信号' };
}

function tailLog(id, n) {
  try { return fs.readFileSync(logFile(id), 'utf8').slice(-(n||6000)); }
  catch(e) { return '（暂无日志）'; }
}

function readOverview() {
  try { return JSON.parse(fs.readFileSync(OVERVIEW, 'utf8')); }
  catch(e) { return null; }
}

// ============ 网页 ============
const HTML = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>修仙自动化控制台</title>
<link rel="stylesheet" href="/theme/xiuxian.css">
<script>
/* 首帧定主题：URL 带 ?theme=paper|lacquer 优先，其次 localStorage。写在 head 里避免白闪。 */
try{
  var _q=(location.search.match(/[?&]theme=(paper|lacquer)/)||[])[1];
  var _t=_q||localStorage.getItem('xiuxian.ctl.theme');
  if(_t==='paper')document.documentElement.dataset.theme='paper';
}catch(e){}
</script>
</head><body><div class="wrap">
<div class="top"><h1>修仙自动化控制台 <small>LOCAL DASHBOARD · ZERO DEPS</small></h1><span class="badge">● 本地运行 · 数据不出这台电脑</span></div>
<div class="tip">⚠️ 跑脚本时<b>不要打开网页版游戏客户端</b>，同一个账号两处登录会互相踢下线（code=replaced）。这里跑完再开网页看结果。</div>
<div class="bar"><span class="dot" id="dot"></span><span id="statusText">空闲</span>
<button id="btnProgress" title="从本地快照读取进度，不影响正在挂机的任务">📈 查看进度</button>
<button class="stop" id="btnStop" disabled>停止当前任务</button>
<button id="btnTheme">🎨 宣纸</button><button id="btnQuit">关闭服务</button></div>
<div class="layout">
  <div class="main">
    <div class="ov" id="ov">状态加载中…</div>
    <div class="sec">任务台 <span class="hint">按分组 · 组内自适应多列 · 卡片底部对齐</span></div>
    <div id="grid"></div>
  </div>
  <aside class="side">
    <div class="logPanel">
      <div class="logHead"><span>实时日志 / TERMINAL</span><span class="logTools">
        <label class="chk"><input type="checkbox" id="autoScroll" checked> 自动滚动</label>
        <button class="mini" id="clearLog" type="button">清屏</button>
      </span></div>
      <pre id="log">（点任意任务后，这里会滚动显示进度）</pre>
    </div>
  </aside>
</div>
</div>
<script>
const JOBS = JOBS_PLACEHOLDER;
const GROUPS = GROUPS_PLACEHOLDER;
const grid = document.getElementById('grid'), logEl = document.getElementById('log'), ovEl = document.getElementById('ov');
const autoScrollEl = document.getElementById('autoScroll'), clearLogEl = document.getElementById('clearLog');
let curId=null, lastLen=-1, ovData=null, logHidden=false, logLock=false;
function esc(s){return String(s).replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
function kv(k,v,cls){return '<div class="kv"><div class="k">'+esc(k)+'</div><div class="v '+(cls||'')+'">'+esc(v)+'</div></div>'}
function pbarHtml(p,t){
  if(t==null) return '<span class="mono muted">∞ 无限</span>';
  var pct=t>0?Math.min(100,Math.max(0,Math.round(p/t*100))):0;
  return '<span class="pbar"><span class="pbarFill'+(pct>=100?' full':'')+'" style="width:'+pct+'%"></span></span><span class="mono">'+pct+'%</span>';
}
function questList(arr){
  if(!arr||!arr.length) return '<span class="muted">无</span>';
  return arr.map(function(e){
    var ok=e.p>=e.t;
    return '<div class="qrow"><span class="'+(ok?'done':'todo')+'">'+(ok?'✓ ':'')+esc(e.name)+' '+e.p+'/'+e.t+'</span>'+pbarHtml(e.p,e.t)+(e.done?' <span class="claimed">已领</span>':'')+'</div>';
  }).join('');
}
function panel(title, body){
  return '<details class="panel" open><summary>'+title+'</summary><div class="panelBody">'+body+'</div></details>';
}
function renderOverview(o){
  ovData=o;
  if(!o){ovEl.innerHTML='<div class="loading">状态加载中…</div>';return}
  var metrics =
    kv('境界',o.realm,'done')+
    kv('修为',Number(o.cultivation).toFixed(2))+
    kv('灵石',o.stones)+
    kv('丹药额度','剩 '+o.quotaLeft+' 份')+
    kv('回城打坐',o.restAtHome?'已开启 ✓':'未开启',o.restAtHome?'done':'todo')+
    kv('首领召唤',o.bossCall==='any'?'做什么都去 ✓':(o.bossCall==='hunt'?'狩猎时去':(o.bossCall==='off'?'不去':'未设置')))+
    kv('今日首领次数',o.bossLeft+' 次')+
    kv('宗门',o.sect)+
    kv('功法·吐纳',o.technique+' '+o.meditateRate+'/h @'+o.medPlace)+
    kv('炼气首领奖励','剩 '+o.bossLeftToday+' 次')+
    kv('更新于',o.updated);
  var td=o.taskDetail;
  var focus =
    '<div class="fRow"><span class="fK">当前工作</span><span class="fV">'+esc(o.task)+' <span class="muted">· 位置 '+esc(o.pos)+'</span></span></div>'+
    (td?'<div class="fRow"><span class="fK">队列进度·本批</span><span class="fV mono">'+esc(td.workName)+' <b>'+td.completed+'</b>/'+(td.quantity==null?'∞':td.quantity)+pbarHtml(td.completed,td.quantity)+(td.nextWorkName?' <span class="muted">→ 下一项 '+esc(td.nextWorkName)+'</span>':' <span class="muted">· 队尾</span>')+'</span></div>':'')+
    (td&&td.boundQuest?'<div class="fRow"><span class="fK">绑定周常</span><span class="fV mono">'+esc(td.workName)+' <b>'+td.boundQuest.p+'</b>/'+td.boundQuest.t+pbarHtml(td.boundQuest.p,td.boundQuest.t)+(td.boundQuest.rewarded?' <span class="claimed">已领</span>':(td.boundQuest.done?' <span class="done">可领奖 ✓</span>':''))+'</span></div>':'');
  var lv=(o.baiyiLevels||[]).map(function(b){
    var pct=b.need?Math.min(100,Math.floor(b.cur/b.need*100)):0;
    var cls=pct>=70?' hi':(pct===0?' zero':'');
    return '<span class="lvl'+cls+'" title="下级 '+b.cur+'/'+b.need+'">'+esc(b.name)+' <b>Lv'+b.lv+'</b> <i>'+pct+'%</i></span>';
  }).join('');
  var orders='<div class="line"><span class="'+(o.ordersDone?'done':'todo')+'">'+(o.ordersDone?'今日 '+esc(o.ordersToday)+'/'+esc(o.ordersPerDay)+' 单已交满 ✓':'仓库备齐委托物品可交付 · '+esc(o.ordersToday)+'/'+esc(o.ordersPerDay))+'</span></div>';
  var bounty='<div class="line">'+(o.bounties&&o.bounties.length?questList(o.bounties):'<span class="muted">今日未刷新/无</span>')+(o.bountyIsToday?'':' <span class="warn">· 昨日残留</span>')+'</div>';
  ovEl.innerHTML=
    '<div class="metrics">'+metrics+'</div>'+
    '<div class="focus"><div class="focusTitle" id="focusTitle">执行焦点</div><div id="focusBody">'+focus+'</div></div>'+
    '<div class="sections">'+
      panel('百艺等级 <span class="cnt">'+((o.baiyiLevels||[]).length)+' 门</span>', lv||'<span class="muted">无</span>')+
      panel('每日历练 · '+esc(o.dayLabel), questList(o.daily))+
      panel('周常任务', questList(o.weekly))+
      panel('今日猎令', bounty)+
      panel('望仙镇委托', orders)+
    '</div>';
}
function huntDesc(){
  if(!ovData) return '南郊泥谷打土系怪补战斗周常，进度实时刷新';
  var d=ovData.combatDetail||[];
  if(!d.length) return '本周周常没有「战斗/击杀」类，无需狩猎（实时检测，跨周自动更新）';
  var parts=d.map(function(e){return esc(e.name)+' '+e.p+'/'+e.t+(e.done?' ✓':'');});
  return '本周战斗周常（实时 · 第'+esc(ovData.weeklyKey||'?')+'周）：'+parts.join('；')+'。南郊泥谷打土系怪补进度';
}
function cardHtml(j){
  if(j.lookup){
    return '<div class="card" style="border-left-color:'+j.color+'">'+
      '<div class="top"><span class="ic">'+j.icon+'</span><span class="nm">'+esc(j.name)+'</span></div>'+
      '<div class="desc">'+esc(j.desc)+'</div>'+
      '<div class="lookupIn"><input id="lkQ" placeholder="物品名 / id，如 青铜法剑" value="">'+
        '<input id="lkN" class="qty" type="number" min="1" value="1">'+
        '<button class="primary" id="lkBtn" onclick="doLookup()">查询</button></div>'+
      '<div class="lookupRes" id="lkRes"></div></div>';
  }
  var off=!!(j.doneKey && ovData && ovData[j.doneKey]);
  var ra="run('"+j.id+"'";
  var acts='';
  if(j.dry&&!off) acts+='<button class="ghost" onclick="'+ra+',1)"'+(curId?' disabled':'')+'>预演</button>';
  if(off){
    acts+='<span class="offTag">'+(j.offCmd?'✓ 已开启':'✓ 本周已完成')+'</span>'+
      (j.offCmd?'<button class="ghost" onclick="'+ra+',0,1)"'+(curId?' disabled':'')+'>关闭</button>':'');
  }
  else acts+='<button class="primary" onclick="'+ra+',0)"'+(curId?' disabled':'')+'>执行</button>';
  var desc = j.id==='hunt' ? huntDesc() : esc(j.desc);
  return '<div class="card'+(off?' off':'')+'" style="border-left-color:'+j.color+'">'+
    '<div class="top"><span class="ic">'+j.icon+'</span><span class="nm">'+esc(j.name)+'</span></div>'+
    '<div class="desc">'+desc+'</div>'+
    '<div class="acts">'+acts+'</div></div>';
}
function render(){
  // 合成查询卡片：重建前留存输入/结果，重建后恢复（面板每轮刷新会重建 grid）
  var lkQ=document.getElementById('lkQ'), lkN=document.getElementById('lkN'), lkRes=document.getElementById('lkRes');
  var lkState=lkQ?{q:lkQ.value,n:lkN.value,res:lkRes.innerHTML,show:lkRes.style.display}:null;
  var html='';
  for(var g=0;g<GROUPS.length;g++){
    var grp=GROUPS[g];
    var chainJob=grp.chain?JOBS.find(function(j){return j.id===grp.chain}):null;
    var head='<div class="grpHead"><span class="gIcon">'+grp.icon+'</span><span class="grpTitle">'+esc(grp.name)+'</span>';
    if(chainJob){
      var oc="run('"+chainJob.id+"',0)";
      head+='<button class="chainBtn" onclick="'+oc+'"'+(curId?' disabled':'')+'>🚀 '+esc(chainJob.name)+'</button>';
    }
    head+='</div>';
    var cards='';
    for(var i=0;i<JOBS.length;i++){
      var j=JOBS[i];
      if(j.group===grp.key && !j.groupBtn) cards+=cardHtml(j);
    }
    html+='<section class="grp">'+head+'<div class="grid">'+cards+'</div></section>';
  }
  grid.innerHTML=html;
  if(lkState){
    var nq=document.getElementById('lkQ'), nn=document.getElementById('lkN'), nr=document.getElementById('lkRes');
    if(nq){nq.value=lkState.q;nn.value=lkState.n;nr.innerHTML=lkState.res;nr.style.display=lkState.show}
  }
}
async function run(id,dry,off){
  const r=await fetch('/api/start?id='+encodeURIComponent(id)+(dry?'&dry=1':'')+(off?'&off=1':''));
  const j=await r.json(); if(!j.ok){alert(j.msg);return}
  curId=id; lastLen=-1; logHidden=false; logLock=false; logEl.textContent=''; render(); poll();
}
async function doLookup(){
  var q=document.getElementById('lkQ').value.trim();
  var n=document.getElementById('lkN').value||'1';
  var box=document.getElementById('lkRes');
  if(!q){box.style.display='block';box.textContent='请输入物品名或 id';return}
  box.style.display='block';box.textContent='查询中…';
  var r=await(await fetch('/api/item-lookup?q='+encodeURIComponent(q)+'&n='+encodeURIComponent(n))).json();
  if(!r.ok){box.innerHTML='<span class="w">'+esc(r.error)+'</span>';return}
  var h='<b>目标：'+esc(r.name)+' ×'+r.qty+'（'+esc(r.id)+'）</b><br>';
  h+=r.tree.map(function(l){return esc(l)}).join('<br>');
  h+='<br>--- 执行清单 ---<br>'+r.plan.map(function(l){
    if(l.indexOf('采集 ')===0||l.indexOf('中间产物 ')===0||l.indexOf('  · ')===0) return '<span class="g">'+esc(l)+'</span>';
    if(l.indexOf('⚠')>=0) return '<span class="w">'+esc(l)+'</span>';
    return esc(l);
  }).join('<br>');
  box.innerHTML=h;
}
async function stop(){await fetch('/api/stop');render();poll()}
async function showProgress(){
  var txt=await(await fetch('/api/progress')).text();
  logLock=true; logEl.textContent=txt;
  if(autoScrollEl.checked)logEl.scrollTop=0;
}
function resumeLog(){logLock=false;lastLen=-1}
async function quit(){if(confirm('关闭控制台服务？（运行中的任务会一并停止）')){await fetch('/api/quit');document.body.innerHTML='<h2 style="padding:40px">服务已关闭，可以关掉这个页面了。</h2>'}}
async function poll(){
  const s=await(await fetch('/api/status')).json();
  const dot=document.getElementById('dot');
  // 关键：只有「正在运行」才走运行分支；finished 也归到空闲分支，
  // 否则原先 finished 时直接 return，会跳过底部的 overview 刷新，导致面板进度卡死。
  if(s.current && !s.current.finished){
    dot.className='dot on';
    const sec=Math.floor(s.elapsed/1000);
    document.getElementById('statusText').textContent='运行中：'+s.current.name+' · '+Math.floor(sec/60)+'分'+(sec%60)+'秒';
    document.getElementById('btnStop').disabled=false;
    if(curId!==s.current.id){logHidden=false;lastLen=-1;logLock=false}
    curId=s.current.id;
    const txt=await(await fetch('/api/log?id='+encodeURIComponent(curId))).text();
    if(!logHidden && !logLock && txt.length!==lastLen){logEl.textContent=txt;lastLen=txt.length;if(autoScrollEl.checked)logEl.scrollTop=logEl.scrollHeight}
  }else{
    dot.className='dot';
    document.getElementById('statusText').textContent=s.current?('■ '+s.current.name+' 执行结束（查看日志确认任务是否真正完成）'):'空闲 · 选一个任务点执行';
    document.getElementById('btnStop').disabled=true;
    if(curId){const txt=await(await fetch('/api/log?id='+encodeURIComponent(curId))).text();if(!logHidden&&!logLock)logEl.textContent=txt;curId=null;render();if(autoScrollEl.checked)logEl.scrollTop=logEl.scrollHeight}
  }
  // 面板进度：只在 overview 数据真正变化时才重建（30s 一次）。
  // 之前这里每秒无条件 renderOverview → 整个面板 innerHTML 每秒重建 → 进度条一秒一闪。
  const o=await(await fetch('/api/overview')).json();
  if(o){const ch=JSON.stringify(o)!==JSON.stringify(ovData);if(ch){renderOverview(o);render()}}
  // 执行焦点实时刷新：运行中任务脚本自己写 live_focus.json，秒级局部更新焦点区。
  // 只改 #focusBody / #focusTitle，不重建整页，避免卡片闪烁。
  try{
    var lf=await(await fetch('/api/live-focus')).json();
    var fb=document.getElementById('focusBody');
    if(fb){
      if(lf.live && (Date.now()-lf.ts<6000)){
        document.getElementById('focusTitle').textContent='执行焦点 · 实时';
        var done=lf.completed||0;
        var pct=(lf.quantity>0)?Math.min(100,Math.floor(done/lf.quantity*100)):0;
        // 工作行只在内容真变化时重建（进度涨一格才动 miniBar）；刷新时间只改文本节点，
        // 避免每秒 innerHTML 重建整个焦点区造成进度条闪烁。
        var bq=lf.boundQuest;
        var workHtml='<div class="fRow"><span class="fK">当前工作</span><span class="fV">'+esc(lf.work)+' <span class="muted">· 位置 '+esc(lf.pos||'')+'</span>'+
          (lf.quantity>0?'<span class="miniBar"><i style="width:'+pct+'%"></i></span>':'')+'</span></div>'+
          (lf.workName?'<div class="fRow"><span class="fK">队列进度·本批</span><span class="fV mono">'+esc(lf.workName)+' <b>'+done+'</b>/'+(lf.quantity==null?'∞':lf.quantity)+'</span></div>':'')+
          (bq?'<div class="fRow"><span class="fK">绑定周常</span><span class="fV mono">'+esc(bq.name)+' <b>'+bq.p+'</b>/'+bq.t+
            (bq.t>0?'<span class="miniBar"><i style="width:'+Math.min(100,Math.floor(bq.p/bq.t*100))+'%"></i></span>':'')+
            (bq.rewarded?' <span class="claimed">已领</span>':(bq.done?' <span class="done">可领奖 ✓</span>':''))+'</span></div>':'');
        if(fb.dataset.workHtml!==workHtml){
          fb.dataset.workHtml=workHtml;
          fb.innerHTML=workHtml+'<div class="fRow"><span class="fK">刷新</span><span class="fV muted" id="focusRefresh">--:--:-- · 秒级</span></div>';
        }
        var rt=document.getElementById('focusRefresh');
        if(rt) rt.textContent=new Date(lf.ts).toLocaleTimeString('zh-CN')+' · 秒级';
      }else{
        // 无实时焦点（空闲/刚结束/TTL 过期）：标题复原；若焦点区还停留在实时内容则用 overview 重建一次
        document.getElementById('focusTitle').textContent='执行焦点';
        if(fb.dataset.workHtml){
          // 说明正停在实时内容上，回退到快照版本（task + 队列进度），并清标记
          fb.dataset.workHtml='';
          var td=ovData&&ovData.taskDetail;
          fb.innerHTML='<div class="fRow"><span class="fK">当前工作</span><span class="fV">'+esc((ovData&&ovData.task)||'空闲')+' <span class="muted">· 位置 '+esc((ovData&&ovData.pos)||'')+'</span></span></div>'+
            (td?'<div class="fRow"><span class="fK">队列进度·本批</span><span class="fV mono">'+esc(td.workName)+' <b>'+td.completed+'</b>/'+(td.quantity==null?'∞':td.quantity)+'</span></div>':'');
        }
      }
    }
  }catch(e){}
}
clearLogEl.onclick=function(){logEl.textContent='';logHidden=true;logLock=false;lastLen=-1};
document.getElementById('btnStop').onclick=stop;
document.getElementById('btnProgress').onclick=showProgress;
document.getElementById('btnQuit').onclick=quit;
// 主题切换：暗（漆器）/ 亮（宣纸）。存 localStorage，刷新后保持。
function paintThemeBtn(){
  var b=document.getElementById('btnTheme'); if(!b) return;
  b.textContent=document.documentElement.dataset.theme==='paper'?'🌙 漆器':'🎨 宣纸';
}
document.getElementById('btnTheme').onclick=function(){
  var d=document.documentElement, next=(d.dataset.theme==='paper')?'':'paper';
  if(next) d.dataset.theme='paper'; else d.removeAttribute('data-theme');
  try{localStorage.setItem('xiuxian.ctl.theme', next||'lacquer')}catch(e){}
  paintThemeBtn();
};
paintThemeBtn();
render();poll();setInterval(poll,1000);
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  if (p.startsWith('/theme/')) {
    // 主题静态资源（字体/CSS），只允许 _theme 目录内的固定文件名，不拼任意路径
    const THEMEDIR = path.join(DIR, '_theme');
    const name = path.basename(p);
    const f = path.join(THEMEDIR, name);
    const mime = name.endsWith('.css') ? 'text/css; charset=utf-8'
              : name.endsWith('.woff2') ? 'font/woff2'
              : 'application/octet-stream';
    if (f.startsWith(THEMEDIR) && fs.existsSync(f)) {
      res.writeHead(200, {'Content-Type': mime, 'Cache-Control':'public, max-age=86400'});
      res.end(fs.readFileSync(f));
    } else { res.writeHead(404); res.end('not found'); }
  } else if (p === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
    res.end(HTML.replace('JOBS_PLACEHOLDER', JSON.stringify(JOBS))
                 .replace('GROUPS_PLACEHOLDER', JSON.stringify(GROUPS)));
  } else if (p === '/api/status') {
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify({
      current: current ? { id:current.id, name:current.name, cmd:current.cmd, finished:current.finished } : null,
      elapsed: current ? Date.now() - current.started : 0
    }));
  } else if (p === '/api/overview') {
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(readOverview()));
  } else if (p === '/api/live-focus') {
    // 运行时焦点：任务脚本自己写盘，控制台只读文件（绝不新建游戏连接，避免互踢）
    let f = null;
    try { f = JSON.parse(fs.readFileSync(path.join(LOGDIR, 'live_focus.json'), 'utf8')); } catch(e){}
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(f || { live:false }));
  } else if (p === '/api/progress') {
    // 只读本地快照，绝不连游戏——挂机时新连接会把挂机踢下线
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'});
    res.end(formatProgress(readOverview()));
  } else if (p === '/api/log') {
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'});
    res.end(tailLog(u.searchParams.get('id')));
  } else if (p === '/api/item-lookup') {
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(itemLookup.lookup(u.searchParams.get('q'), u.searchParams.get('n'))));
  } else if (p === '/api/start') {
    const r = startJob(u.searchParams.get('id'), u.searchParams.get('dry') === '1', u.searchParams.get('off') === '1');
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(r));
  } else if (p === '/api/stop') {
    const r = stopJob();
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(r));
  } else if (p === '/api/quit') {
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'});
    res.end('ok');
    setTimeout(() => { try { if (current && !current.finished) current.child.kill(); } catch(e){} process.exit(0); }, 300);
  } else {
    res.writeHead(404); res.end('not found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('修仙控制台已启动：http://127.0.0.1:' + PORT);
  refreshOverview(); // 启动即刷新一次状态面板
  setInterval(refreshOverview, 30000); // 每30秒自动刷新（任务运行时跳过，避免互踢）
});
