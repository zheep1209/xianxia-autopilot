const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
// rr defined maybe earlier; search "rr=" and "queue" near definitions of privilege constants
for (const pat of ['queue:[', 'jadePrivileges', 'privilege', 'rr.']) {
  let i=-1,n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<6){
    const seg=s.slice(Math.max(0,i-200), i+260).replace(/\s+/g,' ');
    if(!/data:image/.test(seg) && /queue|slot/.test(seg)){ console.log('--- '+pat+' @'+i); console.log(seg); n++; }
  }
}
