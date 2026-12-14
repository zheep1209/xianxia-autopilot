'use strict';
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function win(kw, before, after, max) {
  console.log(`\n===== ${kw} =====`);
  let i=0, n=0;
  while ((i = ch.indexOf(kw, i)) >= 0 && n < max) {
    console.log(`--- @${i} ---\n${ch.slice(Math.max(0,i-before), i+after)}`);
    i += kw.length; n++;
  }
  if (n===0) console.log('(无匹配)');
}
// monitorMatcher 全貌（@218700-219200）
console.log('===== 战斗结算 monitor @218600-219200 =====');
console.log(ch.slice(218600, 219200));
// broken 计算 S.broken 来源
win('S.broken', 600, 400, 4);
win('broken:', 400, 300, 8);
// 元素来源 l.skill
win('l.skill', 300, 300, 6);
