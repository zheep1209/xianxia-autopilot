const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
let i=-1,n=0;
for(const pat of ['limits', 'offlineLimitMs', 'queue:']){
  i=-1;n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<8){
    const seg=s.slice(Math.max(0,i-160), i+200).replace(/\s+/g,' ');
    if(/queue|offline|jade|level|max/.test(seg)){ console.log('--- '+pat+' @'+i); console.log(seg); n++; }
  }
}
