const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
let i=-1,n=0;
while((i=s.indexOf('queue_add',i+1))>=0 && n<10){
  console.log('=== @'+i);
  console.log(s.slice(Math.max(0,i-300),i+300));
  n++;
}
