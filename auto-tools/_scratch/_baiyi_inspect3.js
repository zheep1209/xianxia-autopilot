const fs=require('fs');
const s=fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
// list all work entries: id, location, skill, level, kind
const re=/\{id:`([a-z][a-z0-9_]+)`,name:`[^`]*`,location:`([^`]*)`,skill:`([a-z]+)`(?:,kind:`([a-z]+)`)?(?:,station:`[^`]*`)?,level:(\d+)/g;
let m, rows=[];
while((m=re.exec(s))) rows.push({id:m[1],loc:m[2],skill:m[3],kind:m[4]||'gather',lv:+m[5]});
for(const sk of ['herbalism','woodcutting','mining','fishing','cooking','talismans','crafting','enhancing','farming','husbandry','alchemy','smithing']){
  console.log('\n## '+sk);
  for(const r of rows.filter(r=>r.skill===sk && r.kind==='gather')) console.log(`  ${r.id} lv${r.lv} @${r.loc}`);
  const c=rows.filter(r=>r.skill===sk && r.kind!=='gather');
  if(c.length) console.log('  [crafting] '+c.length+' 个，例: '+c.slice(0,5).map(r=>`${r.id}@lv${r.lv}`).join(', '));
}
