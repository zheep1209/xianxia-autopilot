const fs=require('fs');
for (const f of ['index-BLs62wmU.js','island-chores-D7IPcKmW.js','index-iA9QraQh.js']) {
  const s=fs.readFileSync(f,'utf8');
  // find assignments rr=
  let i=-1, hits=0;
  while((i=s.indexOf('rr=',i+1))>=0 && hits<5){ console.log(f+' rr= @'+i+': '+s.slice(i-80,i+250).replace(/\s+/g,' ')); hits++; }
  // find "maxSlots" occurrences with digits nearby
  i=-1; hits=0;
  const re=/maxSlots:\s*\d+/g; let m;
  while((m=re.exec(s))){ console.log(f+' '+m[0]+' @'+m.index+' :: '+s.slice(m.index-150,m.index+150).replace(/\s+/g,' ')); hits++; if(hits>=5) break; }
}
