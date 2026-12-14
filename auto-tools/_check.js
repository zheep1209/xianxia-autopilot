'use strict';
// =============================================================================
// _check.js — 每天一条命令，确认"我手上这套东西还是好的"
// -----------------------------------------------------------------------------
// 存在的理由：代码是让 agent 写的，人会慢慢不知道哪些文件还活着。
// 本脚本不修任何东西、不改任何文件、不连游戏服务器，只做静态检查，
// 输出一个能直接看的健康报告。红了再去问 agent，绿的就不用管。
//
// 用法：
//   node _check.js            # 全量检查
//   node _check.js --brief    # 只看结论，不列文件
//
// 检查项：
//   1) 所有业务脚本语法能不能过（node --check）
//   2) require 的模块是否都存在
//   3) 哪些文件是"活"的（被依赖或被打包/入口引用），哪些是"死"的
//   4) 关键常量是否在多处写重复且已经不一致
//   5) 协议版本号是否统一
// =============================================================================
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = __dirname;
const BRIEF = process.argv.includes('--brief');

// 游戏打包产物（逆向素材，不是我们的代码，不参与业务检查）
const BUNDLE_RE = /^(index-|island-|phaser-|react-|rolldown-runtime|server\.browser|homestead-)/;
// 一次性探针/临时脚本：保留但视为"归档区"
const PROBE_RE = /^(probe_|dump_|_|tmp)/;
// 入口文件：不是被 require 的，是直接 node 跑的
const ENTRY_HINT = /^(launcher|run_chain|status_snapshot|auto_|daily_auto|infinite_meditate|switch_rest|script\d|fix_gear|resume_hunt|monitor_hunt|test_client|login_full|full_probe_raw|extract_cmds|_check)/;

const all = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
const bundle = all.filter(f => BUNDLE_RE.test(f));
const probe = all.filter(f => PROBE_RE.test(f));
const biz = all.filter(f => !BUNDLE_RE.test(f) && !PROBE_RE.test(f));

const problems = [];
const warns = [];

// ---------- 1) 语法检查 ----------
// 用 vm.Script 在内存里编译，不 spawn 子进程（Windows 上 spawn + pipe 会踩沙箱 EPERM），
// 也不执行任何一行代码，只让 V8 parser 过一遍。
function syntaxCheck(files) {
  const bad = [];
  for (const f of files) {
    const p = path.join(DIR, f);
    try {
      const src = fs.readFileSync(p, 'utf8');
      new vm.Script(src, { filename: p });
    } catch (e) {
      bad.push({ file: f, err: String(e.message || e).split('\n')[0] });
    }
  }
  return bad;
}

// ---------- 2) require 完整性 ----------
function requireCheck(files) {
  const missing = [];
  const depsOf = {};
  for (const f of files) {
    const src = fs.readFileSync(path.join(DIR, f), 'utf8');
    const re = /require\(\s*['"]\.\/([A-Za-z0-9_.\-]+?)(?:\.js)?['"]\s*\)/g;
    let m;
    const deps = new Set();
    while ((m = re.exec(src))) {
      const target = m[1] + '.js';
      deps.add(m[1]);
      if (!fs.existsSync(path.join(DIR, target))) missing.push({ file: f, need: m[1] });
    }
    if (deps.size) depsOf[f] = [...deps];
  }
  return { missing, depsOf };
}

// ---------- 3) 存活分析 ----------
function liveness(depsOf) {
  const used = new Set();
  for (const list of Object.values(depsOf)) list.forEach(d => used.add(d + '.js'));
  // 打包/探针也可能被 require，上面已经覆盖；这里再补"被入口字符串直接 spawn"
  for (const f of biz.concat(probe)) {
    const src = fs.readFileSync(path.join(DIR, f), 'utf8');
    for (const g of biz) {
      if (f !== g && src.includes(g)) used.add(g);
    }
  }
  const dead = biz.filter(f => !used.has(f) && !ENTRY_HINT.test(path.basename(f, '.js')));
  return dead;
}

// ---------- 4) 重复常量比对 ----------
const IMPORTANT = [
  { name: '协议版本 hello', re: /t:\s*['"]hello['"]\s*,\s*v:\s*(\d+)/g },
  { name: '游戏日偏移 EE', re: /\bEE\s*=\s*([0-9eE+.]+)/g },
  { name: '游戏日长度 DAY_MS', re: /DAY_MS\s*=\s*([0-9eE+.]+)/g },
];
function dupConstants(files) {
  for (const k of IMPORTANT) {
    const hits = [];
    for (const f of files) {
      const src = fs.readFileSync(path.join(DIR, f), 'utf8');
      k.re.lastIndex = 0;
      let m;
      while ((m = k.re.exec(src))) hits.push({ file: f, val: m[1] });
    }
    const vals = [...new Set(hits.map(h => h.val))];
    if (vals.length > 1) {
      problems.push(`常量【${k.name}】出现 ${vals.length} 个不同值：` +
        vals.map(v => `${v} ← ${hits.filter(h => h.val === v).map(h => h.file).join(', ')}`).join(' | '));
    } else if (hits.length > 1 && !BRIEF) {
      warns.push(`常量【${k.name}】在 ${hits.length} 处重复写死（当前值一致 ${vals[0]}，改的时候要全改）：` +
        hits.map(h => h.file).join(', '));
    }
  }
}

// ---------- 执行 ----------
console.log('================ 修仙自动化 · 健康检查 ================');
console.log(`目录: ${DIR}`);
console.log(`业务脚本 ${biz.length} 个 | 探针/临时 ${probe.length} 个 | 打包产物 ${bundle.length} 个`);

const bad = syntaxCheck(biz);
if (bad.length) {
  problems.push(`语法错误 ${bad.length} 个：`);
  bad.forEach(b => problems.push(`  ✗ ${b.file} — ${b.err}`));
}

const { missing, depsOf } = requireCheck(biz);
for (const m of missing) problems.push(`✗ ${m.file} require 了不存在的模块 ./${m.need}`);

dupConstants(biz);

const dead = liveness(depsOf);
if (!BRIEF && dead.length) {
  warns.push(`疑似没人调用（既不 require 也不被入口引用）的 ${dead.length} 个：` + dead.join(', '));
}

// 模块最多被引用排行 —— 帮人建立"哪个文件是地基"的直觉
if (!BRIEF) {
  const inDeg = {};
  for (const list of Object.values(depsOf)) for (const d of list) inDeg[d] = (inDeg[d] || 0) + 1;
  const top = Object.entries(inDeg).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log('\n--- 地基模块（被引用次数）---');
  top.forEach(([n, c]) => console.log(`  ${String(c).padStart(3)} × ${n}.js`));
}

console.log('\n--- 结论 ---');
if (problems.length) {
  console.log('【必须处理】');
  problems.forEach(p => console.log('  ' + p));
} else {
  console.log('【必须处理】无。语法全过，require 全在，关键常量一致。');
}
if (warns.length) {
  console.log('【知道就行，不用动】');
  warns.forEach(w => console.log('  · ' + w));
}
console.log('\n提示：这份报告只做静态检查，不连服务器、不改文件。红了把这段原文贴给 agent。');
process.exit(problems.length ? 1 : 0);
