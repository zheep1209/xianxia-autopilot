const fs=require('fs');
const main=fs.readFileSync('index-BLs62wmU.js','utf8');
const chores=fs.readFileSync('../island-chores-D7IPcKmW.js','utf8');
function ctx(label,file,needle,before,after,max){let i=0,n=0;console.log(`\n=== ${label} (${needle}) ===`);while((i=file.indexOf(needle,i))>=0&&n<max){console.log(`--- @${i} ---`);console.log(file.slice(Math.max(0,i-before),i+after));i+=needle.length;n++;}}
ctx('main 猎令中文字',main,'猎令',120,260,6);
ctx('chores 猎令中文字',chores,'猎令',120,260,6);
ctx('main bountiesCredited',main,'bountiesCredited',150,400,3);
ctx('main bounties.pending',main,'bounties?.pending',150,400,2);
ctx('chores bounty entries',chores,'entries:[',100,500,3);
