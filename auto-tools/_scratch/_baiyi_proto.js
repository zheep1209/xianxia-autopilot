const fs=require('fs');
for(const f of ['server.browser-BHjT1pwQ.js','index-iA9QraQh.js','index-BLs62wmU.js']){
  const s=fs.readFileSync(f,'utf8');
  let i=-1,n=0;
  const needle='queue_add';
  while((i=s.indexOf(needle,i+1))>=0 && n<6){
    console.log('=== '+f+' @'+i);
    console.log(s.slice(Math.max(0,i-400), i+400));
    n++;
  }
}
