const fs = require('fs');
const F = __dirname + '/../index-iA9QraQh.js';
const src = fs.readFileSync(F, 'utf8');
console.log('LEN', src.length);
const pats = process.argv.slice(2);
for (const p of pats) {
  const re = new RegExp(p, 'g');
  let m, count = 0;
  const out = [];
  while ((m = re.exec(src)) !== null) {
    count++;
    if (out.length < 40) {
      const s = Math.max(0, m.index - 220);
      const e = Math.min(src.length, m.index + 260);
      out.push({ idx: m.index, ctx: src.slice(s, e) });
    }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  console.log('\n===== PATTERN', JSON.stringify(p), 'count=', count, '=====');
  for (const o of out) {
    console.log('--- idx', o.idx, '---');
    console.log(o.ctx);
  }
}
