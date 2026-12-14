const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js', 'utf8');

// Extract all template-literal string constants that start with sect:
const sectStrings = new Map();
const re = /`([^`\n]{1,120})`/g;
let m;
while ((m = re.exec(s)) !== null) {
  const v = m[1];
  if (v.startsWith('sect:') || /^(meditation|hunt:|craft|kills)$/.test(v)) {
    if (!sectStrings.has(v)) sectStrings.set(v, []);
    const arr = sectStrings.get(v);
    if (arr.length < 6) arr.push(m.index);
  }
}
console.log('=== string constants matching sect: / meditation / hunt: etc ===');
for (const [k, positions] of sectStrings) console.log(k, '  @', positions.join(', '));

// Search for patterns like .target=`...` or target:`...`
console.log('\n=== target:`...` assignments ===');
const re2 = /target:`([^`\n]{1,96})`/g;
while ((m = re2.exec(s)) !== null) {
  console.log(`@${m.index} target=\`${m[1]}\`  ctx: ...${s.slice(Math.max(0,m.index-80), m.index+100)}...`);
}

// Any backtick string containing 'hunt:'
console.log('\n=== hunt: string constants ===');
const re3 = /`([^`\n]*hunt:[^`\n]*)`/g;
seen = new Set();
while ((m = re3.exec(s)) !== null) {
  const v = m[1];
  if (seen.has(v)) continue;
  seen.add(v);
  console.log(`@${m.index} \`${v}\``);
}
