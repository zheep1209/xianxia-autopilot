'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
function all(kw,before,after,max=8){
  let from=0,n=0,i;
  while(n<max&&(i=s.indexOf(kw,from))>=0){
    console.log(`\n=== ${kw} #${n+1} @${i} ===`);
    console.log(s.slice(Math.max(0,i-before),i+after));
    from=i+kw.length;n++;
  }
  if(n===0)console.log(`\n=== ${kw}: 无匹配 ===`);
}
all('Ce=async',200,700,5);
all('function Ce',100,900,5);
all('在此狩猎',1500,300,2);
all('v8(',300,400,6);
