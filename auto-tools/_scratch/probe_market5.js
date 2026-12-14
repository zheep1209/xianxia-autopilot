const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
let i = -1, c = 0;
while ((i = s.indexOf('taxPercent', i + 1)) >= 0 && c < 12) {
  console.log(`@${i}: ${s.slice(Math.max(0, i - 300), i + 300).replace(/\s+/g, ' ')}`);
  console.log('---');
  c++;
}
console.log('count cancelFeePercent', (s.match(/cancelFeePercent/g) || []).length);
i = -1; c = 0;
while ((i = s.indexOf('cancelFeePercent', i + 1)) >= 0 && c < 6) {
  console.log(`C@${i}: ${s.slice(Math.max(0, i - 200), i + 200).replace(/\s+/g, ' ')}`);
  c++;
}
