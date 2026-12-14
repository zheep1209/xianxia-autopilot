const fs=require("fs");
const c=fs.readFileSync(__dirname + "/../../../index-BLs62wmU.js","utf8");

// ---------- 1. 稳健取函数体（跳过参数解构） ----------
function funcBody(name){
  const i=c.indexOf("function "+name+"(");
  if(i<0)return "";
  // 跳过参数：从 "(" 开始平衡到 ")"
  let p=c.indexOf("(",i), d=0, j=p;
  for(;j<c.length;j++){
    if(c[j]==="(")d++;
    else if(c[j]===")"){d--; if(d===0){j++;break;}}
  }
  // 找函数体的 "{"
  while(j<c.length && c[j]!=="{") j++;
  const st=j; d=0;
  for(;j<c.length;j++){
    if(c[j]==="{")d++;
    else if(c[j]==="}"){d--; if(d===0){j++;break;}}
  }
  return c.slice(st,j);
}

// ---------- 2. 提取字符串中的中文文本 ----------
function extractTexts(body){
  const out=[];
  const re=/`([^`]*(?:\\.[^`]*)*)`|"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/g;
  let m;
  while((m=re.exec(body))!==null){
    let s=m[1]||m[2]||m[3]||"";
    s=s.replace(/\\n/g," ").replace(/\\`/g,"`").trim();
    if(/[\u4e00-\u9fa5]/.test(s) && s.length>=4 && !/^[\u4e00-\u9fa5]{1,3}$/.test(s)){
      if(!out.includes(s)) out.push(s);
    }
  }
  return out;
}

// ---------- 3. 目录数组 ----------
const gi=c.indexOf("{id:`guide`");
let s=gi; while(s>0 && c[s]!=="[") s--;
let depth=0,end=s;
for(;end<c.length;end++){
  if(c[end]==="[")depth++; else if(c[end]==="]"){depth--; if(depth===0)break;}
}
const arr=c.slice(s,end+1);
function simplify(str){
  let prev;
  do{prev=str;str=str.replace(/[A-Za-z0-9_$.&|!]+\?`([^`]*)`:`[^`]*`/g,(_m,a)=>"`"+a+"`");}while(str!==prev);
  return str.replace(/`/g,"");
}
function field(txt,name){
  const i=txt.indexOf(name+":"); if(i<0)return "";
  let j=i+name.length+1,q=null,d=0,st=j;
  for(;j<txt.length;j++){
    const ch=txt[j];
    if(q){if(ch===q)q=null;continue;}
    if(ch==="`"||ch==="'"||ch==='"'){q=ch;continue;}
    if(ch==="{"||ch==="["||ch==="(")d++;
    else if(ch==="}"||ch==="]"||ch===")"){if(d===0)break;d--;}
    else if(ch===","&&d===0)break;
  }
  return txt.slice(st,j).trim();
}
const re=/\{id:`([a-z-]+)`/g; let mm,pos=[];
while((mm=re.exec(arr))!==null)pos.push({id:mm[1],at:mm.index});
const items=pos.map((p,k)=>{
  const txt=arr.slice(p.at,k+1<pos.length?pos[k+1].at:arr.length);
  const title=simplify((txt.match(/title:`([^`]*)`/)||[])[1]||"");
  const summary=simplify((txt.match(/summary:([\s\S]*?)(?:,terms:)/)||[])[1]||"");
  const terms=simplify(field(txt,"terms")).trim().split(/\s+/).filter(Boolean);
  const openM=field(txt,"open").match(/window:`([^`]*)`[^}]*name:`([^`]*)`/);
  return {id:p.id,title,summary,terms,open:openM?{window:openM[1],name:openM[2]}:null};
});

// ---------- 4. id -> 正文组件映射（来自 r9 分发器 offset 2794899） ----------
const map={
  numbers:"yje",attributes:"lAe","gear-upkeep":"CAe",daotu:"hAe",meditation:"Zke",
  abode:"$ke",flight:"wAe",weather:"kAe",angling:"MAe",field:"nAe",husbandry:"FAe",
  famous:"RAe",techniques:"eAe",guide:"Uje",faq:"Wje",quality:"Gje",changelog:"Kje",
  ranking:"Fke",social:"zke",mail:"Bke",jade:"rAe",collection:"Ike",quests:"cAe",
  combat:"$Ae",elements:"UAe",hunting:"XAe",bosses:"oje",bestiary:"BAe",levels:"Vje",
  items:"Rje",gathering:"Bje",crafting:"Hje",talismans:"uje",sect:"_je",
  cultivation:["Xke","tAe"]
};

// ---------- 5. r9 内联分支切片（offline/warehouse/market 等不经过组件函数） ----------
const r9Body=funcBody("r9");
function inlineBranch(id){
  const key="e===`"+id+"`?";
  const at=r9Body.indexOf(key);
  if(at<0)return "";
  const next=r9Body.indexOf("e===`", at+key.length);
  return r9Body.slice(at, next<0?r9Body.length:next);
}
// 空正文条目用 r9 内联分支补齐；所有条目都补充内联分支文本以完整
for(const it of items){
  const comp=map[it.id];
  const comps=Array.isArray(comp)?comp:comp?[comp]:[];
  const texts=[];
  for(const cn of comps){
    const body=funcBody(cn);
    if(!body)continue;
    for(const t of extractTexts(body)) if(!texts.includes(t)) texts.push(t);
  }
  // 内联分支（无论组件是否存在，都可能含补充文本）
  for(const t of extractTexts(inlineBranch(it.id))) if(!texts.includes(t)) texts.push(t);
  it.body=texts;
}

const chapters=[
  {id:"basics",title:"入门",sections:["guide","numbers","offline","weather","faq"]},
  {id:"skills",title:"百艺",sections:["gathering","angling","field","husbandry","crafting","famous","talismans","levels"]},
  {id:"cultivation",title:"修炼",sections:["cultivation","daotu","meditation","abode","flight","techniques"]},
  {id:"combat",title:"斗法",sections:["combat","elements","hunting","bosses","attributes","gear-upkeep","bestiary"]},
  {id:"items",title:"百物",sections:["items","quality","warehouse","market"]},
  {id:"town",title:"望仙镇",sections:["quests","sect","collection","social","mail","ranking","jade"]}
].map(ch=>({...ch,sections:ch.sections.filter(id=>items.some(x=>x.id===id))}));

const out={
  source:"index-BLs62wmU.js",
  note:"目录元数据来自 iN 数组(offset 954628-964768)；正文来自 r9 分发器(offset 2794899)映射的 React 组件函数体，按出现顺序提取其中中文文本。{p0}{p1} 等为运行时从配置注入的数值占位符；部分条目正文为表格/动态计算，提取后可能失去结构。",
  extractedAt:new Date().toISOString(),
  count:items.length,
  chapters,
  items
};
fs.mkdirSync(__dirname + "/../../../codex",{recursive:true});
fs.writeFileSync(__dirname + "/../../../codex/game-codex.json",JSON.stringify(out,null,2),"utf8");

console.log("条目数:",items.length);
let total=0, empty=[];
for(const it of items){
  total+=it.body.length;
  console.log(it.id.padEnd(14), "正文段数:"+String(it.body.length).padStart(3));
  if(it.body.length===0)empty.push(it.id);
  if(it.body[0]&&it.body[0].startsWith("【")) console.log("   !! "+it.body[0]);
}
console.log("\n正文总段数:",total,"空正文条目:",empty.length?empty.join(","):"无");
console.log("输出: codex/game-codex.json");
