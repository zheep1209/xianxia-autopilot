// 提取所有修为丹物品(cultivation值) + 完整 tf/af 表，供全境界计算
const fs = require('fs');
const dir = __dirname + '/../../../';
const s = fs.readFileSync(dir + 'island-chores-D7IPcKmW.js', 'utf8');

// 1. 所有 pill:{realmId,cultivation} 物品
console.log('===== 所有修为丹物品 =====');
const re = /(\w+):\{name:`([^`]+)`[^}]*?pill:\{realmId:`(\w+)`,cultivation:(\d+)/g;
let m;
while ((m = re.exec(s)) !== null) {
  console.log(`${m[1]} | ${m[2]} | realm=${m[3]} | +${m[4]}修为`);
}

// 2. 完整 tf 表（修为需求）
console.log('\n===== 完整 tf 表 =====');
const p1 = s.indexOf('tf={');
console.log(s.slice(p1, p1 + 2400).split('},')[0] + '}');

// 3. 完整 af 表（晋阶效力）
console.log('\n===== 完整 af 表 =====');
const p2 = s.indexOf('af={');
console.log(s.slice(p2, p2 + 500).split('};')[0] + '}');
