'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
function ctx(kw,max=5,before=200,after=350){
  console.log('\n===== '+kw+' =====');
  const re=new RegExp(kw,'g');let m,n=0;
  while((m=re.exec(s))&&n<max){n++;console.log('--- @'+m.index+' ---\n'+s.slice(Math.max(0,m.index-before),m.index+after));}
}
['cook_bone_crucian_broth','bone_crucian','crucian','meditate','quest_queue','quest_start'].forEach(k=>ctx(k,5));
