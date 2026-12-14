// 样式体检：launcher.js 里用到的 class 是否都在 _theme/xiuxian.css 里有定义
// 用法：node _scratch/theme_check.js
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(R, 'launcher.js'), 'utf8');
const css = fs.readFileSync(path.join(R, '_theme', 'xiuxian.css'), 'utf8');

// 1) 从 CSS 抽出全部选择器里出现过的 class
const cssClasses = new Set();
for (const m of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) cssClasses.add(m[1]);

// 2) 从 launcher.js 抽 class 名。只取干净写法：
//    静态 class="a b"、模板里 class="a b" 、'class="card'（动态拼接的前缀）、className='x'
//    带 + ( ? $ 的拼接片段整段跳过，避免把 JS 表达式当成类名。
const used = new Set();
const clean = t => t.split(/\s+/).filter(Boolean).filter(c => /^[a-zA-Z][\w-]*$/.test(c));
for (const m of js.matchAll(/class="([^"]*)"/g)) {
  if (/[+?$()]/.test(m[1])) continue;
  clean(m[1]).forEach(c => used.add(c));
}
// 动态拼接：'class="card'+(off?' off':'')  → 抓引号内带引号结束的静态前缀
for (const m of js.matchAll(/class="([\w -]+)['"]/g)) clean(m[1]).forEach(c => used.add(c));
for (const m of js.matchAll(/className\s*=\s*'([^']*)'/g)) {
  if (/[+?$()]/.test(m[1])) continue;
  clean(m[1]).forEach(c => used.add(c));
}
// 动态类名：CSS 里本来就有的 hi/zero/lvl/off/full/todo/done 属于运行时拼出来的，单独补进来
['hi', 'zero', 'lvl', 'off', 'full', 'todo', 'done', 'card', 'pbarFill'].forEach(c => used.add(c));

const missing = [...used].filter(c => !cssClasses.has(c)).sort();
const unused  = [...cssClasses].filter(c => !used.has(c)).sort();

console.log('CSS 定义 class 数：', cssClasses.size);
console.log('页面用到 class 数：', used.size);
console.log('\n【缺失：页面用了但 CSS 没写】', missing.length ? missing.join(', ') : '无');
console.log('\n【多写：CSS 有但页面没用到】', unused.length ? unused.join(', ') : '无');

// 3) 花括号配平
const open = (css.match(/{/g) || []).length, close = (css.match(/}/g) || []).length;
console.log('\nCSS 花括号：', open, '开 /', close, '闭 →', open === close ? '配平 OK' : '不配平 !!');

// 4) 关键变量是否齐全
const vars = ['--bg','--text','--accent','--line','--line-dim','--panel-surface','--font-pixel','--jade','--cinnabar','--btn-bg'];
const missVar = vars.filter(v => !css.includes(v + ':'));
console.log('关键变量缺失：', missVar.length ? missVar.join(', ') : '无');

process.exit(missing.length === 0 && open === close && missVar.length === 0 ? 0 : 1);
