const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
// find limits defaults: search for "queue_slots" and array of levels
let i=-1,n=0;
while((i=s.indexOf('queue_slots',i+1))>=0 && n<10){
  console.log('=== queue_slots @'+i);
  console.log(s.slice(Math.max(0,i-300), i+400));
  n++;
}
