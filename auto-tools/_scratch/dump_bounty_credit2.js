'use strict';
// 只读：挖 ①d.bounties 怎么算（猎令入账条件）②combat work / 怪物属性数据源 ③所有 workId 字面量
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

// 战斗结算 d 的来源：@234000-235200
console.log('===== 战斗结算大段 @233800-235200 =====');
console.log(ch.slice(233800, 235200));

// d.bounties 赋值
win('bounties:', 250, 350, 12);
// 猎令进度更新 entries
win('.progress', 200, 250, 12);
// territory 判断
win('territory:', 200, 300, 10);
// elite 判断
win('elite:', 150, 250, 8);
