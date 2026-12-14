const fs = require('fs');
const s = fs.readFileSync(__dirname + '/../index-BLs62wmU.js', 'utf8');

function grep(re, label, max=60, min=0, maxp=s.length) {
  console.log(`\n===== ${label} =====`);
  let m, c=0; re.lastIndex=0;
  while ((m=re.exec(s))!==null && c<max) {
    if (m.index>=min && m.index<=maxp) {
      console.log(`@${m.index}: ...${s.slice(Math.max(0,m.index-90), m.index+130).replace(/\n/g,' ')}...`);
      c++;
    }
    if (re.lastIndex===m.index) re.lastIndex++;
  }
  console.log(`[${c} shown]`);
}

// hunt territory keys
grep(/["'`]hunt:|hunt:\$\{|`hunt:/g, 'hunt: occurrences');
// order.target assignments / duty target
grep(/target:\s*[a-zA-Z_$][\w$]*\.target|target:\s*[`'"][a-z]/g, 'target assignments');
// totem/element hunt keys
grep(/[`'"](?:hunt|metal|wood|water|fire|earth)[:`'"]/g, 'element/hunt keys in duty region', 80, 0, 2957716);
// tally lookalike keys
grep(/[`'"](?:meditation|kills|herbalism|woodcutting|mining|smithing|fishing|alchemy|cooking|talismans|crafting)[:`'"]/g, 'skill keys', 60, 0, 50000);
