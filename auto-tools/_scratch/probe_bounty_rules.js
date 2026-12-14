const fs=require('fs');
const main=fs.readFileSync('index-BLs62wmU.js','utf8');
const chores=fs.readFileSync('../island-chores-D7IPcKmW.js','utf8');
function ctx(file,needle,before=200,after=400,max=8){
  let i=0,n=0;
  while((i=file.indexOf(needle,i))>=0&&n<max){console.log(`--- @${i} ---`);console.log(file.slice(Math.max(0,i-before),i+after));i+=needle.length;n++;}
  if(n===0)console.log('（未找到）');
}
console.log('=== 主包：猎功/猎令 ===');
ctx(main,'猎功',150,250,10);
console.log('\n=== 主包：金精 ===');
ctx(main,'金精',150,250,6);
console.log('\n=== 主包：秘境碎片 ===');
ctx(main,'秘境碎片',150,250,6);
console.log('\n=== 主包：首领碎片 ===');
ctx(main,'首领碎片',150,250,6);
console.log('\n=== chores：bounty/猎令定义 ===');
ctx(chores,'bounty',150,250,10);
