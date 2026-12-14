'use strict';
const fs = require('fs');
const dir = __dirname + '/../../../';
const files = ['index-BLs62wmU.js','island-chores-D7IPcKmW.js','homestead-materials-Dqy3WU_R.js','island-files-CBBGPoxh.js'];
const src = Object.fromEntries(files.map(f => [f, fs.readFileSync(dir+f,'utf8')]));
function extract(label, re, before, after, max) {
  console.log('\n========', label, '========');
  let total=0;
  for (const [f,s] of Object.entries(src)) {
    let m; const rx=new RegExp(re,'g');
    while ((m=rx.exec(s)) && total<max) {
      const line=s.slice(0,m.index).split('\n').length;
      console.log(`\n[${f}:L${line} @${m.index}]`);
      console.log(s.slice(Math.max(0,m.index-before),m.index+after));
      total++;
    }
  }
  if(!total) console.log('未匹配');
}
// 功法表 vd 定义
extract('功法表 vd=', 'vd=\\[', 100, 900, 2);
extract('功法 grade/name 定义', 'grade:`huang`', 300, 600, 3);
extract('功法 id 候选', 'basic_breath|basic_qi|breathing', 150, 250, 3);
// ov: 熟练度 -> layer
extract('函数 ov(', 'function ov\\(', 0, 500, 3);
// L_: 功法 rate
extract('函数 L_(', 'function L_\\(', 0, 500, 3);
// Vi: roots 对功法加成
extract('函数 Vi(', 'function Vi\\(', 0, 400, 3);
// To: 通用加成(精通?)
extract('函数 To(', 'function To\\(', 0, 600, 3);
// ze: layer 倍率
extract('函数 ze(', 'function ze\\(', 0, 300, 3);
// QA: 当前 active 功法
extract('函数 QA(', 'function QA\\(', 0, 300, 3);
// vd 使用点
extract('vd 引用', '\\bvd\\b', 80, 120, 4);
