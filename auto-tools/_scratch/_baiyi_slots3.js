const fs=require('fs');
for (const f of ['index-BLs62wmU.js','index-iA9QraQh.js']) {
  const s=fs.readFileSync(f,'utf8');
  const re=/\{slots:\d+,[^}]{0,200}\}/g; let m;
  while((m=re.exec(s))){ console.log(f+' @'+m.index+': '+m[0].replace(/\s+/g,' ').slice(0,250)); }
}
