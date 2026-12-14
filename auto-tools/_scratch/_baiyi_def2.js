const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
for(const pat of ['queueSlots', 'queue:']){
  let i=-1,n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<40){
    console.log('--- '+pat+' @'+i);
    console.log(s.slice(Math.max(0,i-120), i+160).replace(/\s+/g,' '));
    n++;
  }
}
