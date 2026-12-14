const fs=require('fs');
const s=fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function ctx(needle, before, after, max=3){ let i=-1,n=0; while((i=s.indexOf(needle,i+1))>=0 && n<max){ console.log('=== '+needle+' @'+i); console.log(s.slice(Math.max(0,i-before), i+after)); n++; } }
ctx('若木古林', 300, 300, 4);
console.log('\n\n######## fuel');
ctx('fuel', 200, 300, 6);
