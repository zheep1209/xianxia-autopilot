'use strict';
const { GameClient } = require('./game_client');
const J = v => { try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch { return String(v); } };
(async () => {
  const cli = new GameClient();
  await cli.connect();
  await cli.waitSave();
  const v = cli.save;
  for (const k of ['mail','bounties','merit','currency','onboarding','tactics','loadouts','bestiary','huntReport']) {
    const s = J(v[k]);
    console.log('\n'+k+':', s.length > 1800 ? s.slice(0,1800)+'…' : s);
  }
  cli.close();
})().catch(e => { console.error('[fatal]', e); process.exit(1); });
