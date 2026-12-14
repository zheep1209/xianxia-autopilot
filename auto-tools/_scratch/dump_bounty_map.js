'use strict';
// 只读：提取 ① hunt 工作定义(id/territory/element/band) ②五行相克表 at() ③猎令进度入账条件
const fs = require('fs');
const main = fs.readFileSync('index-BLs62wmU.js','utf8');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function ctx(file, needle, before, after, max){
  let i=0,n=0,found=false;
  const label = file===main?'main':'chores';
  while((i=file.indexOf(needle,i))>=0 && n<max){
    found=true;
    console.log(`\n--- [${label}] ${needle} #${n+1} @${i} ---\n` + file.slice(Math.max(0,i-before), i+after));
    i+=needle.length; n++;
  }
  if(!found) console.log(`\n--- [${label}] ${needle}: 无匹配 ---`);
}
console.log('===== hunt 工作 id 清单（hunt_t_ 在 chores 里）=====');
ctx(ch,'hunt_t_',120,180,20);
console.log('\n===== 工作定义 cj / kind.workId =====');
ctx(ch,'workId:`hunt',150,250,10);
ctx(ch,'territory:`t_',150,200,15);
console.log('\n===== 五行相克表 at() =====');
ctx(main,'function at(',50,450,3);
ctx(ch,'function at(',50,450,3);
ctx(main,'metal:`wood`',150,250,4);
ctx(ch,'metal:`wood`',150,250,4);
console.log('\n===== 猎令进度入账（bountiesCredited / 击败计数）=====');
ctx(ch,'bountiesCredited',250,500,6);
ctx(main,'bountiesCredited',250,500,6);
