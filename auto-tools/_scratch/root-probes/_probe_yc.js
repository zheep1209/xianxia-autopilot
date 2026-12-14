'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');
for(const [name,src] of [['idx',idx],['chores',chores]]){
  const re=/function\s+yc\b|(?<![\w$])yc\s*=\s*(\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|\byc=\{/g;
  let m,n=0;
  while((m=re.exec(src))&&n<10){ console.log(`\n[${name} @${m.index}] `+src.slice(m.index,m.index+500).replace(/\n/g,' ')); n++; }
  if(!n) console.log(name+': yc 无定义(是import别名)');
}
// yc 的 import 来源(在 chores 的 import 行里找 x as yc)
const lines=chores.split('\n');
for(const ln of lines.slice(0,3)){
  const m=ln.match(/\b([A-Za-z_$][\w$]*)\s+as\s+yc\b/);
  if(m) console.log('\nchores import: yc <=',m[1]);
}
for(const ln of lines.slice(0,3)){
  const m=ln.match(/\b([A-Za-z_$][\w$]*)\s+as\s+yc\b/);
  if(m) console.log('idx import: yc <=',m[1]);
}
