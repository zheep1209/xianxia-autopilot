const fs = require('fs');
const files = {
  idx: __dirname + '/../index-iA9QraQh.js',
  island: __dirname + '/../../island-chores-DTS3amrE.js',
};
const which = process.env.FILE || 'idx';
const src = fs.readFileSync(files[which], 'utf8');
const pad = (n) => Math.max(0, n);
const pats = process.argv.slice(2);
for (const p of pats) {
  const re = new RegExp(p, 'g');
  let m, count = 0;
  const out = [];
  while ((m = re.exec(src)) !== null) {
    count++;
    if (out.length < 30) {
      out.push({ idx: m.index, ctx: src.slice(pad(m.index - 180), Math.min(src.length, m.index + 260)) });
    }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  console.log(`\n===== [${which}] PATTERN ${JSON.stringify(p)} count=${count} =====`);
  for (const o of out) console.log(`--- ${o.idx} ---\n${o.ctx}`);
}
