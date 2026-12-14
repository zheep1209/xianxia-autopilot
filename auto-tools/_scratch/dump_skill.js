'use strict';
// 只读：确认入账 element 用的 l.skill 到底是妖兽属性还是手法属性
const fs = require('fs');
const ch = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js','utf8');
// 战斗结算 monitor 段 l 的定义，往前找 let l=
console.log('===== 218200-218950 完整（找 l 定义）=====');
console.log(ch.slice(218200,218950));
