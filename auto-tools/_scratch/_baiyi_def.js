const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
for(const pat of ['queueSlots:', 'queueSlots:', 'queue:1', 'rr={', 'Ig =', 'Ig=', 'limitDefaults', 'defaultLimits']){
  let i=-1,n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<3){
    console.log('=== '+pat+' @'+i);
    console.log(s.slice(Math.max(0,i-200), i+300));
    n++;
  }
}
