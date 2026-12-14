'use strict';
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 找 "坊市" UI 相关的 onClick 命令: 搜索 shopBuy / KS 函数(前面看到 KS 跳坊市)
for (const kw of ['function KS(', 'KS=', 'market_buy', 'shop_buy', 'case`shop_buy`', 'buyItem']) {
  let p=0,n=0;
  while((p=s.indexOf(kw,p))>=0 && n<3){
    console.log('\n=== '+kw+' @'+p+' ===');
    console.log(s.slice(Math.max(0,p-200),p+600).replace(/\n/g,' '));
    p+=kw.length;n++;
  }
}
// 列出所有 case`xxx` 命令（完整）
const cases = new Set();
for (const m of s.matchAll(/case`([a-z_]+)`/g)) cases.add(m[1]);
console.log('\n=== 全部 case 命令 ===');
console.log([...cases].sort().join(' '));
