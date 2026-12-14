const fs = require('fs');
const files = process.argv.slice(3);
const pat = process.argv[2];
let re;
try { re = new RegExp(pat, 'g'); } catch (e) { console.log('bad regex'); process.exit(1); }
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  let m, c = 0;
  while ((m = re.exec(s)) && c < 10) {
    console.log('=== ' + f.split(/[\\/]/).pop() + ' @' + m.index);
    console.log(s.slice(Math.max(0, m.index - 300), m.index + 700).replace(/\n/g, ' '));
    c++;
  }
}
