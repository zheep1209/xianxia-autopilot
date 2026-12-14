'use strict';
// =============================================================================
// run_chain.js — 组级一键：串行执行一组脚本，全部跑完整体才算结束
// -----------------------------------------------------------------------------
// 复用 launcher.js 的单槽 current（整条链 = 一个 job）：
//   launcher 把 run_chain.js <stage> 当成一个 job 启动，本脚本内部按 stage
//   串行 spawn 子脚本，等前一个 exit code 0 再跑下一个。
//
// 阶段定义：
//   daily   每日清任务（精通/吐纳/挂机不代劳，最后接百艺挂机）：
//           daily_quest → orders → weekly(领奖+下发) → pill → bounty
//           → daily(仅领奖/宗门/首领, --only=0,1,3) → baiyi(百艺挂机)
//   baiyi   自动百艺：auto_baiyi（一次排完队列，服务端离线衔接）
//   cult    吐纳修为：infinite_meditate
//
// 用法（由 launcher 调）：node run_chain.js daily | baiyi | cult
// =============================================================================
const { spawn } = require('child_process');
const path = require('path');

// 每项：[文件, 标签, 附加参数数组(可选)]
const STAGES = {
  daily: [
    ['auto_daily_quest.js', '每日历练'],
    ['auto_orders.js',      '望仙镇委托'],
    ['auto_weekly.js',      '周常(领奖+下发)'],
    ['auto_pill.js',        '丹药额度'],
    ['auto_bounty.js',      '今日猎令'],
    ['daily_auto.js',       '领奖/宗门(不含精通)', ['--only=0,1,3']],
    ['auto_baiyi.js',       '百艺挂机(收尾)'],
  ],
  baiyi: [
    ['auto_baiyi.js',       '自动百艺队列'],
  ],
  cult: [
    ['infinite_meditate.js', '无限吐纳·青木林'],
  ],
};

const stage = process.argv[2] || '';
const list = STAGES[stage];
if (!list) {
  console.error(`未知阶段 "${stage}"。可选：${Object.keys(STAGES).join(', ')}`);
  process.exit(2);
}

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const NODE = process.execPath;
const DIR = __dirname;

function runOne(file, label, extraArgs) {
  return new Promise(resolve => {
    console.log(`\n===== [链:${stage}] ${label} (${file}${extraArgs ? ' ' + extraArgs.join(' ') : ''}) =====`);
    const child = spawn(NODE, [path.join(DIR, file), ...(extraArgs || [])], {
      stdio: 'inherit',
      env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED: '0' },
    });
    child.on('error', err => {
      console.error(`[链:${stage}] ${file} 启动失败:`, err.message);
      resolve(1);
    });
    child.on('exit', (code, signal) => {
      if (signal) console.log(`[链:${stage}] ${file} 被信号 ${signal} 结束`);
      console.log(`[链:${stage}] ${label} 结束 (code=${code})`);
      resolve(code || 0);
    });
  });
}

(async () => {
  console.log(`===== 一键链 [${stage}] 开始，共 ${list.length} 步 =====`);
  for (const [file, label, extraArgs] of list) {
    const code = await runOne(file, label, extraArgs);
    if (code !== 0) {
      console.error(`[链:${stage}] ${file} 返回 ${code}，中止后续步骤。`);
      process.exit(code);
    }
  }
  console.log(`\n===== 一键链 [${stage}] 全部完成 =====`);
  process.exit(0);
})().catch(e => { console.error('[链:fatal]', e); process.exit(1); });
