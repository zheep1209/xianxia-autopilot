'use strict';
// 只读：从 bundle 提取猎令生成规则——三条令怎么选、territory/element/kind 取值、相克逻辑、领地→狩猎工作映射
const fs = require('fs');
const main = fs.readFileSync('index-BLs62wmU.js','utf8');
const chores = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function ctx(file, needle, before, after, max){
  let i=0,n=0,found=false;
  while((i=file.indexOf(needle,i))>=0 && n<max){
    found=true;
    console.log(`\n--- ${needle} #${n+1} @${i} ---\n` + file.slice(Math.max(0,i-before), i+after));
    i+=needle.length; n++;
  }
  if(!found) console.log(`\n--- ${needle}: 无匹配 ---`);
}
console.log('===== chores：猎令 entries 生成 =====');
ctx(chores,'entries:[',300,700,5);
ctx(chores,'kind:`territory`',300,500,4);
ctx(chores,'kind:`element`',300,600,4);
ctx(chores,'kind:`broken`',300,500,4);
console.log('\n===== chores：相克 / element 取值 =====');
ctx(chores,'相克',250,450,6);
ctx(chores,'counter',200,400,4);
console.log('\n===== main：领地 t_ → hunt 工作 / 五行克制 =====');
ctx(main,'hunt_t_',200,300,6);
ctx(main,'克制',200,350,6);
ctx(main,'相克',200,350,6);
