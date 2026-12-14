'use strict';
// 只读：搞清楚破甲(broken)判定里 dealt 伤害按什么元素归属——是武器元素还是功法/技能元素
const fs = require('fs');
const ch = fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
function dump(re,label,max=6,pre=200,post=500){
  console.log('\n===== '+label+' =====');
  let m,n=0;
  while((m=re.exec(ch))&&n<max){ console.log(`@${m.index}: ...${ch.slice(Math.max(0,m.index-pre),m.index+post).replace(/\n/g,' ')}...`); n++; }
  if(!n) console.log('(无)');
}
// dealt 伤害表怎么来的
dump(/dealt\s*[:=]/g,'dealt 赋值',8,180,300);
// work 定义里的 skill 字段（hunt 工作）
dump(/skill:`(metal|wood|water|fire|earth)`/g,'work.skill 五行',10,150,150);
// 攻击元素怎么取：weapon.element / technique.element
dump(/element:\w+\.element|\.element\b.{0,30}skill|skill.{0,30}element/g,'元素取用',8,150,250);
// 相克增伤判定（zT 表的使用处）
dump(/zT\[/g,'zT 相克表使用',10,200,300);
