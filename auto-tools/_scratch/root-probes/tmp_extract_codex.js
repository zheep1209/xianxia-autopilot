const fs=require("fs");
const c=fs.readFileSync(__dirname + "/../../../index-BLs62wmU.js","utf8");
const gi=c.indexOf("{id:`guide`");
let s=gi; while(s>0 && c[s]!=="[") s--;
let depth=0,end=s;
for(;end<c.length;end++){
  if(c[end]==="[")depth++; else if(c[end]==="]"){depth--; if(depth===0)break;}
}
const arr=c.slice(s,end+1);

// 条件文案统一取"新版本"分支（用户浏览器为完整功能版）
function simplify(str){
  let prev;
  do{ prev=str; str=str.replace(/[A-Za-z0-9_$.&|!]+\?`([^`]*)`:`[^`]*`/g,(_m,a)=>"`"+a+"`"); }while(str!==prev);
  return str.replace(/`/g,"");
}
function field(txt,name){
  const i=txt.indexOf(name+":");
  if(i<0)return "";
  let j=i+name.length+1, d=0, q=null, st=j;
  for(;j<txt.length;j++){
    const ch=txt[j];
    if(q){ if(ch===q)q=null; continue; }
    if(ch==="`"||ch==="'"||ch==='"'){q=ch;continue;}
    if(ch==="{"||ch==="["||ch==="(")d++;
    else if(ch==="}"||ch==="]"||ch===")"){ if(d===0)break; d--; }
    else if(ch===","&&d===0)break;
  }
  return txt.slice(st,j).trim();
}

const re=/\{id:`([a-z-]+)`/g;
let m, pos=[];
while((m=re.exec(arr))!==null)pos.push({id:m[1],at:m.index});
const items=pos.map((p,k)=>{
  const txt=arr.slice(p.at, k+1<pos.length?pos[k+1].at:arr.length);
  const title=simplify((txt.match(/title:`([^`]*)`/)||[])[1]||"");
  const summary=simplify((txt.match(/summary:([\s\S]*?)(?:,terms:)/)||[])[1]||"");
  const termsRaw=field(txt,"terms");
  const terms=simplify(termsRaw).trim();
  const openRaw=field(txt,"open");
  const openM=openRaw.match(/window:`([^`]*)`[^}]*name:`([^`]*)`/);
  return {
    id:p.id, title, summary,
    terms:terms.split(/\s+/).filter(Boolean),
    open:openM?{window:openM[1],name:openM[2]}:null
  };
});

const chapters=[
  {id:"basics",title:"入门",sections:["guide","numbers","offline","weather","faq"]},
  {id:"skills",title:"百艺",sections:["gathering","angling","field","husbandry","crafting","famous","talismans","levels"]},
  {id:"cultivation",title:"修炼",sections:["cultivation","daotu","meditation","abode","flight","techniques"]},
  {id:"combat",title:"斗法",sections:["combat","elements","hunting","bosses","attributes","gear-upkeep","bestiary"]},
  {id:"items",title:"百物",sections:["items","quality","warehouse","market"]},
  {id:"town",title:"望仙镇",sections:["quests","sect","collection","social","mail","ranking","jade"]}
].map(ch=>({...ch,sections:ch.sections.filter(id=>items.some(x=>x.id===id))}));

const out={source:"index-BLs62wmU.js (iN 数组 offset 954628-964768)",extractedAt:new Date().toISOString(),count:items.length,chapters,items};
fs.mkdirSync(__dirname + "/../../../codex",{recursive:true});
fs.writeFileSync(__dirname + "/../../../codex/game-codex.json",JSON.stringify(out,null,2),"utf8");
console.log("条目数:",items.length);
console.log("目录:");
for(const ch of chapters){
  console.log("\n## "+ch.title);
  for(const id of ch.sections){
    const it=items.find(x=>x.id===id);
    console.log(`  ${id} | ${it.title} | ${it.summary.slice(0,60)} | 词${it.terms.length}`);
  }
}
const unused=items.filter(it=>!chapters.some(ch=>ch.sections.includes(it.id)));
if(unused.length){console.log("\n未归类条目:");unused.forEach(x=>console.log("  "+x.id+" "+x.title));}
