const fs = require('fs'), path = require('path');
const dir = __dirname;
let ok = 0, bad = 0;
const pats = [
  /__dirname\s*\+\s*'([^']+)'/g,
  /path\.join\(\s*__dirname\s*,\s*((?:'[^']*'\s*,\s*)*'[^']*')\s*\)/g,
];
for (const f of fs.readdirSync(dir).filter(x => /\.(js|cjs)$/.test(x))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const re of pats) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      // __dirname + 'xxx' 是字符串拼接，按拼接后整串解析
      let resolved;
      if (m[0].startsWith('__dirname')) resolved = path.resolve(dir + m[1]);
      else {
        const joined = [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]).filter(Boolean);
        if (!joined.length) continue;
        resolved = path.resolve(dir, ...joined);
      }
      if (fs.existsSync(resolved)) ok++;
      else { bad++; console.log('断链 ' + f + ' -> ' + resolved); }
    }
  }
}
console.log('可解析 ' + ok + ' | 断链 ' + bad);
