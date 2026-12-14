'use strict';
// 只读：VT(e) 定义 —— broken 的 needs，看它到底依赖什么（手法/技能属性/相克）
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
let m;
const re=/function VT\(/g;
while((m=re.exec(ch))){ console.log(`@${m.index}: ${ch.slice(m.index, m.index+500)}`); }
// VT 也可能是箭头函数 VT=e=>...
console.log('\n===== VT= 赋值 =====');
const re2=/VT\s*=/g; let n=0;
while((m=re2.exec(ch))&&n<8){ console.log(`@${m.index}: ...${ch.slice(m.index-80,m.index+300)}...`); n++; }
