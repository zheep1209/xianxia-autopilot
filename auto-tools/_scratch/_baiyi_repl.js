const fs=require('fs');
for (const f of ['index-BLs62wmU.js','island-chores-D7IPcKmW.js']) {
  const s=fs.readFileSync(f,'utf8');
  let i=-1,n=0;
  while((i=s.indexOf('替换',i+1))>=0 && n<20){
    const seg=s.slice(Math.max(0,i-220), i+160).replace(/\s+/g,' ');
    if(/排队|队列|queue|最后/.test(seg)){ console.log('--- '+f+' @'+i); console.log(seg); n++; }
  }
}
