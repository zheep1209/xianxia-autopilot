'use strict';
const fs = require('fs');
const chores = fs.readFileSync(__dirname + '/../../island-chores-D7IPcKmW.js', 'utf8');
function show(label, re, limit=12) {
  console.log('\n===== '+label+' =====');
  let m,n=0; re.lastIndex=0;
  while((m=re.exec(chores))&&n++<limit){const i=m.index;console.log(`@${i}: ...${chores.slice(Math.max(0,i-160),i+220).replace(/\n/g,' ')}...`)}
}
show('bronze_ingot', /bronze_ingot/g, 8);
show('grilled_crucian', /grilled_crucian/g, 8);
show('smelt workId', /id:`smelt_/g, 12);
show('cook workId', /id:`cook_/g, 12);
show('mine workId', /id:`mine_/g, 12);
show('fish workId', /id:`fish_/g, 12);
