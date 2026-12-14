'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname+'/index-BLs62wmU.js','utf8');
console.log('文件字符数:',s.length);
// 抓 c:`cmd` / c:'cmd' / c:"cmd"
const re=/c:[`'"]([a-zA-Z_][a-zA-Z0-9_]*)[`'"]/g;
const set=new Set();let m;
while((m=re.exec(s)))set.add(m[1]);
const cmds=[...set].sort();
console.log('命令总数:',cmds.length);
console.log(cmds.join(', '));
// 抓 mastery / collection / sect / delivery 相关命令上下文
function ctx(kw,max=12){
  console.log('\n===== '+kw+' =====');
  const r=new RegExp(kw,'g');let n=0;
  while((m=r.exec(s))&&n<max){
    n++;
    const a=Math.max(0,m.index-120),b=Math.min(s.length,m.index+220);
    console.log('--- @'+m.index+' ---\n'+s.slice(a,b));
  }
  console.log('(命中 '+n+' 段, 上限 '+max+')');
}
['collection_rank','collection_point','spend_rank','mastery','collection','deliver','sect_deliver','sect_daily','quest_claim','quest_reward','claim_quest'].forEach(k=>ctx(k,6));
