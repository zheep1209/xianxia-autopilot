'use strict';
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const fs=require('fs'),tls=require('tls'),crypto=require('crypto');
const cred=JSON.parse(fs.readFileSync(__dirname + '/../full_cred.json','utf8'));
const device=cred.device;
const token=cred.token||(()=>{try{return JSON.parse(cred.resp).token}catch{return cred.resp}})();
const HOST='211.161.232.211',PORT=443;
function frame(str){const p=Buffer.from(str),m=crypto.randomBytes(4),n=p.length;let h;if(n<126){h=Buffer.alloc(2);h[0]=0x81;h[1]=0x80|n}else if(n<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=0xfe;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x81;h[1]=0xff;h.writeBigUInt64BE(BigInt(n),2)}const x=Buffer.alloc(n);for(let i=0;i<n;i++)x[i]=p[i]^m[i%4];return Buffer.concat([h,m,x])}
let buf=Buffer.alloc(0),ready=false,sent=false;
const s=tls.connect({host:HOST,port:PORT,rejectUnauthorized:false},()=>{
  const k=crypto.randomBytes(16).toString('base64');
  s.write(`GET /ws HTTP/1.1\r\nHost: ${HOST}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${k}\r\nSec-WebSocket-Version: 13\r\nOrigin: https://xxidle.com\r\n\r\n`);
});
s.on('data',c=>{
  if(!ready){const str=c.toString('latin1'),i=str.indexOf('\r\n\r\n');if(i<0)return;ready=true;buf=Buffer.from(c.subarray(Buffer.byteLength(str.slice(0,i+4),'latin1')));s.write(frame(JSON.stringify({t:'hello',v:67,auth:{kind:'token',token},device,publicNotices:true,marketRecoveryVersion:2,playerDisplay:'balanced'})));}
  else buf=Buffer.concat([buf,c]);
  while(buf.length>=2){const b0=buf[0],b1=buf[1],op=b0&15;let len=b1&127,off=2;if(len===126){if(buf.length<4)break;len=buf.readUInt16BE(2);off=4}else if(len===127){if(buf.length<10)break;len=Number(buf.readBigUInt64BE(2));off=10}if(buf.length<off+len)break;const pl=buf.subarray(off,off+len);buf=buf.subarray(off+len);if(op===1){try{const m=JSON.parse(pl.toString());
    if(m.t==='game'){dump(m.save);if(!sent){sent=true;doDeposit(m.save)}}
    if(m.t==='game'&&m.req===999){console.log('=== deposit 回执后存档 ===');dump(m.save);setTimeout(finish,500)}
  }catch(e){}}}
});
function dump(v){
  const pick=id=>({bag:v.inventory?.[id]||0,store:v.storage?.[id]||0});
  console.log('realm       ',JSON.stringify(v.realm));
  console.log('task        ',JSON.stringify(v.task));
  console.log('carried     ',JSON.stringify(v.carried));
  console.log('practiceCarry',JSON.stringify(v.practiceCarry));
  console.log('qi_adv_pill ',JSON.stringify(pick('qi_advancement_pill')));
  console.log('spirit_grass',JSON.stringify(pick('spirit_grass')));
  console.log('pine_log    ',JSON.stringify(pick('pine_log')));
  console.log('qi_pill     ',JSON.stringify(pick('qi_pill')));
  const inv=v.inventory||{},ent=Object.entries(inv).sort((a,b)=>b[1]-a[1]);
  console.log('inventory 种类数:',ent.length,' 总件数:',ent.reduce((s,e)=>s+e[1],0));
  const st=v.storage||{},sent2=Object.entries(st).sort((a,b)=>b[1]-a[1]);
  console.log('storage 种类数:',sent2.length,' 总件数:',sent2.reduce((s,e)=>s+e[1],0));
  const ah=v.activityHistory||[];
  console.log('activityHistory(last6):');
  for(const a of ah.slice(-6)) console.log('  ',JSON.stringify(a));
}
function doDeposit(v){
  console.log('--- 发 deposit 空参数 ---');
  s.write(frame(JSON.stringify({t:'task',req:999,key:crypto.randomBytes(16).toString('hex'),cmd:{c:'deposit'}})));
  setTimeout(finish,4000);
}
function finish(){try{s.end()}catch{};process.exit(0)}
setTimeout(()=>{console.log('timeout');finish()},15000);