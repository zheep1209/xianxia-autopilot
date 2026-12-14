'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 提取所有反引号包裹的 workId 候选
const pats=[/gather_[a-z0-9_]+/g,/cut_[a-z0-9_]+/g,/mine_[a-z0-9_]+/g,/fish_[a-z0-9_]+/g,/brew_[a-z0-9_]+/g,/fight_[a-z0-9_]+/g,/cook_[a-z0-9_]+/g,/smith_[a-z0-9_]+/g];
for(const re of pats){
  const set=new Set();let m;
  while((m=re.exec(s)))set.add(m[0]);
  console.log('\n'+re.source+' ('+set.size+'):\n  '+[...set].sort().join(', '));
}
// 搜 quantity:null 无限模式的 start 下发以及 work 定义表
console.log('\n===== start 下发上下文 =====');
const re2=/c:`start`/g;let m,n=0;
while((m=re2.exec(s))&&n<8){n++;console.log('--- @'+m.index+' ---\n'+s.slice(Math.max(0,m.index-150),m.index+250));}
