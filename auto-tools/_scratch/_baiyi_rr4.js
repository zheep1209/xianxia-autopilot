const fs=require('fs');
const s=fs.readFileSync('index-BLs62wmU.js','utf8');
const re=/\brr\s*=\s*\{/g; let m;
while((m=re.exec(s))){ console.log('@'+m.index+': '+s.slice(m.index-100,m.index+300).replace(/\s+/g,' ')); }
// also search "maxSlots:" anywhere
let i=-1;
while((i=s.indexOf('maxSlots:',i+1))>=0){ const seg=s.slice(i-100,i+200).replace(/\s+/g,' '); if(!/rr\.|\$o\.|cm\./.test(seg)) console.log('MS @'+i+': '+seg); }
