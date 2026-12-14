// 开启/关闭「回城打坐」：每次回城存放/补给后在柜台旁打坐到气血灵力全满再出发
// 用法：node switch_rest.js --on | --off（无参数默认 --on）
const { GameClient } = require('./game_client');
const WANT_OFF = process.argv.includes('--off');
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  const before = cli.save;
  console.log('before restAtHome =', before.restAtHome, '| vitals =', JSON.stringify(before.vitals));
  const r = await cli.task({ c:'rest_at_home', on: !WANT_OFF });
  console.log(`${WANT_OFF ? '关闭' : '开启'}回城打坐:`, JSON.stringify(r));
  await cli.resync();
  console.log('after  restAtHome =', cli.save.restAtHome);
  cli.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
