'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const idx = fs.readFileSync(dir+'index-BLs62wmU.js','utf8');
const chores = fs.readFileSync(dir+'island-chores-D7IPcKmW.js','utf8');
function show(label,src,p,b,a){console.log('\n===== '+label+' @'+p+' =====');if(p>=0)console.log(src.slice(Math.max(0,p-b),p+a).replace(/\n/g,' '));else console.log('(none)');}
// meditate 命令服务端/客户端处理
show('meditate cmd 校验', idx, idx.indexOf('e.c===`meditate`'), 40, 300);
// density/placeId 如何写入 meditation (搜索 meditation 相关赋值)
for(const kw of ['placeId:','density:','meditation=','meditation:','Uf(','c===`meditate`','meditate`']){
  let p=chores.indexOf(kw);
  show('chores kw '+kw, chores, p, 150, 250);
}
// 吐纳 UI rate 计算处完整 (offset ~512552)
show('吐纳 rate UI', idx, 512300, 0, 700);
