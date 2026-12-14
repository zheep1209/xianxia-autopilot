// 游客身份静默探测：只发 hello 握手 + 正常心跳，收集服务端推包，不执行任何写操作
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');

const cred = JSON.parse(fs.readFileSync('guest_cred.json', 'utf8'));
const device = cred.device;
const token = cred.token || (JSON.parse(cred.resp)).token;
const WS_URL = 'wss://211.161.232.211/ws';

const frames = [];          // 原始帧
const typeCount = {};       // 消息类型统计
let req = 1;
const pending = new Map();

const ws = new WebSocket(WS_URL);
const localNow = () => Math.round(performance.timeOrigin + performance.now());

ws.onopen = () => {
  console.log('[open] 已连接，发送 hello 握手');
  ws.send(JSON.stringify({
    t: 'hello', v: 66,
    auth: { kind: 'token', token },
    device,
    publicNotices: true,
    marketRecoveryVersion: 2,
    playerDisplay: 'balanced'
  }));
  // 正常客户端心跳：5秒一次 ping（zM=5000）
  setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'ping', c: localNow() }));
  }, 5000);
};

ws.onmessage = (ev) => {
  let raw = String(ev.data);
  frames.push(raw);
  try {
    const m = JSON.parse(raw);
    const t = m.t || (m.ok !== undefined ? '<rpc-reply>' : '<no-t>');
    typeCount[t] = (typeCount[t] || 0) + 1;
    // RPC 回复
    if (m.req && pending.has(m.req)) { clearTimeout(pending.get(m.req)); pending.delete(m.req); }
    // 精简打印关键帧摘要，不刷屏
    if (t === 'game' || t === 'welcome' || t === 'error' || t === '<rpc-reply>') {
      const keys = Object.keys(m).slice(0, 12).join(',');
      console.log(`[recv] t=${t} keys=[${keys}] len=${raw.length}`);
    }
  } catch (e) {
    console.log('[recv] 非JSON帧 len=' + raw.length);
  }
};

ws.onerror = (e) => console.log('[error]', e.message || 'ws error');
ws.onclose = (e) => console.log('[close] code=' + e.code + ' reason=' + e.reason);

// 20 秒后收工，保存全部数据
setTimeout(() => {
  fs.writeFileSync('ws_capture.json', JSON.stringify({ typeCount, frames }, null, 2));
  console.log('\n=== 消息类型统计 ===');
  console.log(JSON.stringify(typeCount, null, 2));
  console.log('\n=== 总帧数 === ' + frames.length);
  try { ws.close(1000, 'done'); } catch {}
  process.exit(0);
}, 20000);
