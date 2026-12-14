'use strict';
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const fs=require('fs'),tls=require('tls'),crypto=require('crypto');
const cred=JSON.parse(fs.readFileSync(__dirname + '/../full_cred.json','utf8'));
const token=cred.token||(()=>{try{return JSON.parse(cred.resp).token}catch{return cred.resp}})();
const device=cred.device,HOST='211.161.232.211',PORT=443;
function frame(str){const p=Buffer.from(str),m=crypto.randomBytes(4),n=p.length;let h;if(n<126){h=Buffer.alloc(2);h[0]=0x81;h[1]=0x80|n}else if(n<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=0xfe;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x81;h[1]=0xff;h.writeBigUInt64BE(BigInt(n),2)}const x=Buffer.alloc(n);for(let i=0;i<n;i++)x[i]=p[i]^m[i%4];return Buffer.concat([h,m,x])}
let buf=Buffer.alloc(0),ready=false,seq=0,pending=new Map(),lastSave=null;
const s=tls.connect({host:HOST,port:PORT,rejectUnauthorized:false},()=>{const k=crypto.randomBytes(16).toString('base64');s.write(`GET /ws HTTP/1.1\r\nHost: ${HOST}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${k}\r\nSec-WebSocket-Version: 13\r\nOrigin: https://xxidle.com\r\n\r\n`)});
s.on('data',c=>{if(!ready){const str=c.toString('latin1'),i=str.indexOf('\r\n\r\n');if(i<0)return;ready=true;buf=Buffer.from(c.subarray(Buffer.byteLength(str.slice(0,i+4),'latin1')));s.write(frame(JSON.stringify({t:'hello',v:67,auth:{kind:'token',token},device,playerDisplay:'balanced'})))}else buf=Buffer.concat([buf,c]);
 while(buf.length>=2){const b0=buf[0],b1=buf[1],op=b0&15;let len=b1&127,off=2;if(len===126){if(buf.length<4)break;len=buf.readUInt16BE(2);off=4}else if(len===127){if(buf.length<10)break;len=Number(buf.readBigUInt64BE(2));off=10}if(buf.length<off+len)break;const pl=buf.subarray(off,off+len);buf=buf.subarray(off+len);if(op===1){try{const m=JSON.parse(pl.toString());if(m.t==='game'){lastSave=m.save;const p=pending.get(m.req);if(p){pending.delete(m.req);p()}}if(m.t==='task_result')console.log('  task_result:',JSON.stringify(m))}catch(e){}}}});
function dump(tag,v){const pick=k=>({carried:v.carried?.[k]||0,inventory:v.inventory?.[k]||0,storage:v.storage?.[k]||0});console.log(`--- ${tag} ---`);console.log('  spirit_grass',JSON.stringify(pick('spirit_grass')));console.log('  qi_adv_pill ',JSON.stringify(pick('qi_advancement_pill')));console.log('  qi_pill     ',JSON.stringify(pick('qi_pill')));console.log('  realm       ',JSON.stringify(v.realm),' motion',JSON.stringify(v.motion))}
async function resync(){return new Promise(r=>{const req=++seq;s.write(frame(JSON.stringify({t:'resync',req})));pending.set(req,r);setTimeout(r,6000)})}
async function task(cmd){const req=++seq;return new Promise(r=>{pending.set(req,r);s.write(frame(JSON.stringify({t:'task',req,key:crypto.randomBytes(16).toString('hex'),stateSeq:seq-1,cmd})));setTimeout(r,6000)})}
setTimeout(async()=>{
 if(!lastSave){console.log('no save');return finish()}
 dump('初始',lastSave);
 console.log('发 withdraw spirit_grass ×4');await task({c:'withdraw',itemId:'spirit_grass',quantity:4});await resync();
 dump('withdraw后',lastSave);
 finish();
},2500);
function finish(){try{s.end()}catch{};process.exit(0)}
setTimeout(()=>{console.log('timeout');finish()},15000);