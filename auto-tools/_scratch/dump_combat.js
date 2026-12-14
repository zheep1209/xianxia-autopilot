'use strict';
// 只读：从 bundle 提取 combat 周常推进路径 / 元素怪与狩猎地对应 / hunt 工作参数
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
function show(kw,before=400,after=900,max=4){
  let re=new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'),m,n=0;
  while((m=re.exec(s))&&n<max){
    console.log(`\n--- ${kw} @${m.index} ---`);
    console.log(s.slice(Math.max(0,m.index-before),m.index+after));
    n++;
  }
  if(n===0)console.log(`\n--- ${kw}: 无匹配 ---`);
}
show('kind===`combat`',500,1200,5);
show('fight_earth',300,500,3);
show('weeklyXpPercent',200,400,2);
// hunt territory 与元素
show('hunt_t_',300,600,4);
