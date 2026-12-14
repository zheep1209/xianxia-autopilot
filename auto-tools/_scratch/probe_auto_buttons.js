'use strict';
const fs = require('fs');
const p = __dirname + '/../index-BLs62wmU.js';
const main = fs.readFileSync(p, 'utf8');
function hits(label, re, limit=30) {
  console.log('\n===== '+label+' =====');
  let m,n=0; re.lastIndex=0;
  while((m=re.exec(main))&&n++<limit){
    const i=m.index;
    console.log(`@${i}: ...${main.slice(Math.max(0,i-180),i+220).replace(/\n/g,' ')}...`);
  }
}
hits('全自动', /全自动/g, 40);
hits('自动上交/交付', /自动上交|自动交付|自动领取|自动取/g, 30);
hits('一键', /一键/g, 40);
hits('自动(通用,采样)', /自动/g, 60);
