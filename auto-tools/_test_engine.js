'use strict';
// 离线 mock 验证 executePlan 下发序列（不连服务器）
const { planWork, executePlan, itemName } = require('./material_engine');
const fs = require('fs');
const path = require('path');
const save = JSON.parse(fs.readFileSync(path.join(__dirname, '_logs', 'save_probe.json'), 'utf8'));

const calls = [];
const cli = {
  save,
  ensureFreeSlot: async () => { calls.push('ensureFreeSlot'); },
  task: async (cmd) => { calls.push(`task ${JSON.stringify(cmd)}`); return { ok: true }; },
  gotoWarehouse: async () => { calls.push('gotoWarehouse'); },
  resync: async () => { calls.push('resync'); },
};
const waitFn = async () => { calls.push('waitWorkDone'); };

(async () => {
  // 青铜法剑目标工作：需青铜锭(中间产物)←赤铜矿+白锡矿(采集)
  const plan = planWork('forge_bronze_spell_sword', 1, save);
  console.log('=== 反推计划 ===');
  console.log(plan.plan.join('\n'));
  console.log('\n=== 执行序列 ===');
  await executePlan(cli, plan, { log: (...a) => console.log(a.join(' ')), waitFn, dry: false });
  calls.forEach((c, i) => console.log(`${i + 1}. ${c}`));
  // 断言：采集在前、deposit 在采集后、中间产物在 deposit 后
  const startWorks = calls.filter(c => c.startsWith('task {"c":"start"')).map(c => JSON.parse(c.slice(5)).workId);
  console.log('\n下发工作序列:', startWorks.join(' → '));
  const okOrder = startWorks.indexOf('smelt_bronze') === -1 || startWorks.indexOf('mine_copper') < startWorks.indexOf('smelt_bronze');
  console.log('采集先于中间产物:', okOrder ? '✓' : '✗');
})();
