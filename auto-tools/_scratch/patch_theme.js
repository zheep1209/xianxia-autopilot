// 一次性补丁：把 launcher.js 内嵌样式换成 /theme/xiuxian.css 外链 + 主题开关 + /theme 静态路由
// 用法：node _scratch/patch_theme.js  （跑一次即可，已打过的会跳变）
const fs = require('fs');
const path = require('path');
const F = path.join(__dirname, '..', 'launcher.js');
let s = fs.readFileSync(F, 'utf8');
const before = s;

/* ---- 1. 抠掉内嵌 <style>…</style>，换成外链 ---- */
const startMark = '<style>\n:root{--bg:#0b0f17';
const endMark = '</style></head>';
const a = s.indexOf(startMark);
const b = s.indexOf(endMark);
if (a < 0 || b < 0) { console.error('锚点没找到，放弃'); process.exit(1); }
const newHead = [
  '<link rel="stylesheet" href="/theme/xiuxian.css">',
  '<script>',
  "try{if(localStorage.getItem('xiuxian.ctl.theme')==='paper')document.documentElement.dataset.theme='paper'}catch(e){}",
  '</script>',
  '</head>',
].join('\n');
s = s.slice(0, a) + newHead + s.slice(b + endMark.length);
console.log('1. 内嵌样式已外链化，删除', b - a, '字符');

/* ---- 2. 控制条加主题开关 ---- */
const barMark = '<button id="btnQuit">关闭服务</button>';
if (!s.includes(barMark)) { console.error('按钮锚点没找到'); process.exit(1); }
s = s.replace(barMark, '<button id="btnTheme">🎨 宣纸</button>' + barMark);
console.log('2. 主题开关按钮已插入');

/* ---- 3. 绑定开关逻辑 ---- */
const bindMark = "document.getElementById('btnQuit').onclick=quit;";
if (!s.includes(bindMark)) { console.error('绑定锚点没找到'); process.exit(1); }
s = s.replace(bindMark, bindMark + `
// 主题切换：暗（漆器）/ 亮（宣纸）。存 localStorage，刷新后保持。
function paintThemeBtn(){
  var b=document.getElementById('btnTheme'); if(!b) return;
  b.textContent=document.documentElement.dataset.theme==='paper'?'🌙 漆器':'🎨 宣纸';
}
document.getElementById('btnTheme').onclick=function(){
  var d=document.documentElement, next=(d.dataset.theme==='paper')?'':'paper';
  if(next) d.dataset.theme='paper'; else d.removeAttribute('data-theme');
  try{localStorage.setItem('xiuxian.ctl.theme', next||'lacquer')}catch(e){}
  paintThemeBtn();
};
paintThemeBtn();`);
console.log('3. 主题切换逻辑已绑定');

/* ---- 4. /theme/* 静态路由 ---- */
const routeMark = "  if (p === '/') {";
if (!s.includes(routeMark)) { console.error('路由锚点没找到'); process.exit(1); }
s = s.replace(routeMark, `  if (p.startsWith('/theme/')) {
    // 主题静态资源（字体/CSS），只允许 _theme 目录内的固定文件名，不拼任意路径
    const THEMEDIR = path.join(DIR, '_theme');
    const name = path.basename(p);
    const f = path.join(THEMEDIR, name);
    const mime = name.endsWith('.css') ? 'text/css; charset=utf-8'
              : name.endsWith('.woff2') ? 'font/woff2'
              : 'application/octet-stream';
    if (f.startsWith(THEMEDIR) && fs.existsSync(f)) {
      res.writeHead(200, {'Content-Type': mime, 'Cache-Control':'public, max-age=86400'});
      res.end(fs.readFileSync(f));
    } else { res.writeHead(404); res.end('not found'); }
  } else if (p === '/') {`);
console.log('4. /theme 静态路由已加');

fs.writeFileSync(F, s);
console.log('完成，原 ' + before.length + ' → 现 ' + s.length + ' 字符');
