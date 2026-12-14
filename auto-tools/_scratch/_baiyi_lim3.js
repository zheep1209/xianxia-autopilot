const fs=require('fs');
for (const f of ['index-BLs62wmU.js','island-chores-D7IPcKmW.js']) {
  const s=fs.readFileSync(f,'utf8');
  for (const pat of ['queue:1','queue:2','queue:3','queueSlots=','queueSlots =','queue_slots']) {
    let i=-1,n=0;
    while((i=s.indexOf(pat,i+1))>=0 && n<4){
      const seg=s.slice(Math.max(0,i-150), i+200).replace(/\s+/g,' ');
      if(!/data:image/.test(seg)){ console.log('--- '+f+' :: '+pat+' @'+i); console.log(seg); n++; }
    }
  }
}
