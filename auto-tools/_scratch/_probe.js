const fs = require('fs');
const file = __dirname + '/../index-BLs62wmU.js';
const s = fs.readFileSync(file, 'utf8');
const args = process.argv.slice(2);
const mode = args[0];
if (mode === 'slice') {
  const start = parseInt(args[1], 10), end = parseInt(args[2], 10);
  console.log(`--- ${start}..${end} (len ${end-start}) ---`);
  console.log(s.slice(start, end));
} else if (mode === 'grep') {
  const pattern = args[1];
  const re = new RegExp(pattern, 'g');
  let m, count = 0, max = parseInt(args[2] || '200', 10);
  const minPos = parseInt(args[3] || '0', 10), maxPos = parseInt(args[4] || String(s.length), 10);
  while ((m = re.exec(s)) !== null && count < max) {
    if (m.index >= minPos && m.index <= maxPos) {
      const ctx = s.slice(Math.max(0, m.index - 120), m.index + 200).replace(/\n/g, ' ');
      console.log(`@${m.index}: ...${ctx}...`);
      count++;
    }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  console.log(`[matches shown ${count}]`);
} else if (mode === 'len') {
  console.log('LEN', s.length);
}
