const fs = require('fs');
const s = fs.readFileSync('auto-tools/index-BLs62wmU.js', 'utf8');
// 找 X_ 和 hl 的定义
for (const name of ['X_', 'hl']) {
  const re = new RegExp(`(?:var|let|const)\\s+${name.replace('_', '\\_')}\\s*=`, 'g');
  let m;
  while ((m = re.exec(s))) {
    console.log(`\n### def ${name} @${m.index}`);
    console.log(s.slice(m.index, m.index + 900).replace(/\s+/g, ' '));
  }
}
