const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
function ctx(needle,before,after,max=4){let i=-1,n=0;while((i=s.indexOf(needle,i+1))>=0&&n<max){console.log('=== '+needle+' @'+i);console.log(s.slice(Math.max(0,i-before),i+after));n++;}}
ctx('queue:{',100,400,4);
ctx('Ig=',100,500,3);
ctx('Ig=function',50,500,2);
ctx('rr={',50,400,3);
