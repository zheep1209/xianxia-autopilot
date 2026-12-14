'use strict';
const fs=require('fs');
const s=fs.readFileSync(__dirname + '/../index-BLs62wmU.js','utf8');
// 提取命令校验分支（客户端 buildCmd 函数里 e.c===`xxx` 的那段）
for(const cmd of ['mail_claim','paid_claim','bounty_claim','notification_read','sect_board','sect_bless']){
  console.log('\n===== '+cmd+' =====');
  const re=new RegExp('e\\.c===`'+cmd+'`','g');let m,n=0;
  while((m=re.exec(s))&&n<3){n++;console.log('--- @'+m.index+' ---\n'+s.slice(m.index,m.index+420));}
}
