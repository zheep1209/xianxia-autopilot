const fs = require('fs');
const s = fs.readFileSync('auto-tools/island-chores-D7IPcKmW.js', 'utf8');
const key = 'name:`' + '\u91c7\u6398\u8d64\u94dc\u77ff' + '`';
const i = s.indexOf(key);
console.log('idx', i);
console.log(s.slice(i - 60, i + 7000));
