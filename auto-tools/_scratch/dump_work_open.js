'use strict';
const fs=require('fs');
const idx=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
const ch=fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
function seg(s,a,b,tag){console.log(`\n=== ${tag} [${a},${b}] ===\n`+s.slice(a,b));}
// start 命令完整校验（含猎场判断）
seg(idx,27600,28650,'idx start 校验完整');
// wE 工作列表定义 & 工作开放校验
let i=idx.indexOf('wE='); console.log('\n=== wE= 定义 @'+i+' ===\n'+idx.slice(i,i+600));
// chores 服务端 start 处理："尚未开放的工作" 服务端版
for(const kw of ['没有这项工作','工作尚未','workId not','unknown work','not open','未解锁','当前境界']){
  let from=0,n=0;
  while(n<4&&(i=ch.indexOf(kw,from))>=0){ seg(ch,Math.max(0,i-250),i+350,`chores ${kw} #${n+1} @${i}`); from=i+kw.length;n++; }
}
