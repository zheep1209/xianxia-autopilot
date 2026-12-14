'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 找关键函数/常量定义
function findDef(pattern,label,max=4){
  console.log('\n===== '+label+' =====');
  const re=new RegExp(pattern,'g');let m,n=0;
  while((m=re.exec(s))&&n<max){n++;console.log('--- @'+m.index+' ---\n'+s.slice(Math.max(0,m.index-80),m.index+500));}
}
findDef('function ki\\(','ki() ranks花费函数');
findDef('function op\\(','op() 收藏总点数函数');
findDef('var Lu=','Lu 常量(ceiling)');
findDef('Lu=\\{','Lu 对象定义');
findDef('var Wa=','Wa 8键数组');
findDef('Wa=\\[','Wa 数组');
findDef('function qp\\(','qp() ranks初始化');
