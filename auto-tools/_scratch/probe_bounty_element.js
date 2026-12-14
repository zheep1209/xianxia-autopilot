const fs=require('fs');
const chores=fs.readFileSync('../island-chores-D7IPcKmW.js','utf8');
function ctx(label,needle,before,after,max){let i=0,n=0;console.log(`\n=== ${label} (${needle}) ===`);while((i=chores.indexOf(needle,i))>=0&&n<max){console.log(`--- @${i} ---`);console.log(chores.slice(Math.max(0,i-before),i+after));i+=needle.length;n++;}}
ctx('river_crab定义','river_crab:',300,300,3);
ctx('river_crab各处','river_crab',150,200,8);
ctx('精英elite定义','elite',100,200,4);
