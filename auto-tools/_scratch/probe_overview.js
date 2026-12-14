'use strict';
// 只读总览探针：dump 存档顶层字段 + 成长相关子系统，用于判断下一步该练什么
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const fs=require('fs'),tls=require('tls'),crypto=require('crypto');
const cred=JSON.parse(fs.readFileSync(__dirname + '/../full_cred.json','utf8'));
const device=cred.device;
const token=cred.token||(()=>{try{return JSON.parse(cred.resp).token}catch{return cred.resp}})();
const HOST='211.161.232.211',PORT=443;
function frame(str){const p=Buffer.from(str),m=crypto.randomBytes(4),n=p.length;let h;if(n<126){h=Buffer.alloc(2);h[0]=0x81;h[1]=0x80|n}else if(n<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=0xfe;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x81;h[1]=0xff;h.writeBigUInt64BE(BigInt(n),2)}const x=Buffer.alloc(n);for(let i=0;i<n;i++)x[i]=p[i]^m[i%4];return Buffer.concat([h,m,x])}
let buf=Buffer.alloc(0),ready=false,done=false;
const s=tls.connect({host:HOST,port:PORT,rejectUnauthorized:false},()=>{
  const k=crypto.randomBytes(16).toString('base64');
  s.write(`GET /ws HTTP/1.1\r\nHost: ${HOST}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${k}\r\nSec-WebSocket-Version: 13\r\nOrigin: https://xxidle.com\r\n\r\n`);
});
s.on('data',c=>{
  if(!ready){const str=c.toString('latin1'),i=str.indexOf('\r\n\r\n');if(i<0)return;ready=true;buf=Buffer.from(c.subarray(Buffer.byteLength(str.slice(0,i+4),'latin1')));s.write(frame(JSON.stringify({t:'hello',v:67,auth:{kind:'token',token},device,publicNotices:true,marketRecoveryVersion:2,playerDisplay:'balanced'})));}
  else buf=Buffer.concat([buf,c]);
  while(buf.length>=2){const b0=buf[0],b1=buf[1],op=b0&15;let len=b1&127,off=2;if(len===126){if(buf.length<4)break;len=buf.readUInt16BE(2);off=4}else if(len===127){if(buf.length<10)break;len=Number(buf.readBigUInt64BE(2));off=10}if(buf.length<off+len)break;const pl=buf.subarray(off,off+len);buf=buf.subarray(off+len);if(op===1){try{const m=JSON.parse(pl.toString());if(m.t==='game'&&!done){done=true;dump(m.save);finish()}}catch(e){}}}
});
function J(v){try{return JSON.stringify(v)}catch{return String(v)}}
function dump(v){
  console.log('顶层字段:',Object.keys(v).join(', '));
  for(const k of ['realm','level','xp','exp','cultivation','motion','task'])
    if(k in v) console.log(k+':',J(v[k]).slice(0,300));
  console.log('--- 成长子系统 ---');
  for(const k of ['skills','levels','skillLevels','attributes','attribute','stats','equipment','gear','loadout','sect','collection','mastery','talent','daotu','abode','farm']){
    if(k in v){const s=J(v[k]);console.log(k+':',s.length>600?s.slice(0,600)+'…':s)}
  }
  console.log('--- 任务/日常 ---');
  for(const k of ['quests','daily','weekly','questProgress']){
    if(k in v){const s=J(v[k]);console.log(k+':',s.length>1500?s.slice(0,1500)+'…':s)}
  }
}
function finish(){try{s.end()}catch{};setTimeout(()=>process.exit(0),200)}
setTimeout(()=>{console.log('timeout');finish()},12000);
