const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
for (const pat of ['rr=', 'var rr', 'rr =', 'maxSlots:', 'queue_slots:']) {
  let i=-1,n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<5){
    const seg=s.slice(Math.max(0,i-200), i+300).replace(/\s+/g,' ');
    if(!/data:image/.test(seg)){ console.log('--- '+pat+' @'+i); console.log(seg); n++; }
  }
}
