'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// wE 是工作定义数组; 找 `wE=` 任意形式
for(const pat of ['wE=', 'wE =', 'var wE','const wE','wE:[', 'Zh=', 'function Zh','fight_earth','hunt_t_canyon','t_meadow','territory:','kind:`combat`']){
  const i=s.indexOf(pat);
  console.log(`${pat} @ ${i}`);
  if(i>=0) console.log('   ', s.slice(Math.max(0,i-80),i+400).replace(/\n/g,' '));
}
