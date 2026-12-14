const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
function ctx(needle,before,after,max=5){let i=-1,n=0;while((i=s.indexOf(needle,i+1))>=0&&n<max){console.log('=== '+needle+' @'+i);console.log(s.slice(Math.max(0,i-before),i+after));n++;}}
ctx('queueSlots:',200,200,5);
ctx('function Ig',200,400,2);
ctx('maxSlots',200,200,4);
