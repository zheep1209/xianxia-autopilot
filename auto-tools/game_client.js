'use strict';
// =============================================================================
// game_client.js — 通用协议客户端（从已验证的 auto_pill.js 抽取）
// 任何自动化脚本 require 本模块即可拿到：GameClient、存档辅助、取物辅助。
// 写法完全对齐客户端真实协议（hello/game/task/task_result/resync/move/ping/pong）。
// =============================================================================
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');
const tls = require('tls');
const crypto = require('crypto');

const ARGV = process.argv.slice(2);
const DRY_RUN = ARGV.includes('--dry');
const HOST = '211.161.232.211', PORT = 443, PATH = '/ws';
const PING_MS = 5000;
const WAIT_WORK_MS = 90000;
const RPC_TIMEOUT_MS = 15000;
const RESYNC_TIMEOUT_MS = 15000;

const cred = JSON.parse(fs.readFileSync(__dirname + '/full_cred.json', 'utf8'));
const device = cred.device;
const token = cred.token || (() => { try { return JSON.parse(cred.resp).token; } catch { return cred.resp; } })();

// 运行时焦点实时快照：任务脚本（LIVE_FOCUS=1，由控制台 startJob 注入）持有唯一连接，
// 收到存档帧时顺手写盘，控制台只读文件。status_snapshot 等短连接脚本不设此变量，不受影响。
const LIVE_FOCUS = process.env.LIVE_FOCUS === '1';
const liveFocus = require('./live_focus');
if (LIVE_FOCUS && !DRY_RUN) liveFocus.clearFocus(); // 脚本启动即标记"本任务接管焦点"

function encodeFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const mask = crypto.randomBytes(4);
  const len = payload.length;
  let header;
  if (len < 126) { header = Buffer.alloc(2); header[0]=0x81; header[1]=0x80|len; }
  else if (len < 65536) { header = Buffer.alloc(4); header[0]=0x81; header[1]=0x80|126; header.writeUInt16BE(len,2); }
  else { header = Buffer.alloc(10); header[0]=0x81; header[1]=0x80|127; header.writeBigUInt64BE(BigInt(len),2); }
  const masked = Buffer.alloc(len);
  for (let i=0;i<len;i++) masked[i]=payload[i]^mask[i%4];
  return Buffer.concat([header,mask,masked]);
}
function pongFrame(payload) {
  const mask = crypto.randomBytes(4);
  const h = Buffer.from([0x8A, 0x80|payload.length]);
  const m = Buffer.alloc(payload.length);
  for (let i=0;i<payload.length;i++) m[i]=payload[i]^mask[i%4];
  return Buffer.concat([h,mask,m]);
}

class GameClient {
  constructor() {
    this.save = null;
    this.saveNumber = null;
    this.sectState = null; // sect_state 帧（含 duties.day.list 订单明细），由服务端单独推送
    this.req = 0;
    this.pending = new Map();
    this.resyncWaiters = [];
    this.pendingPong = [];
    this.recvBuf = Buffer.alloc(0);
    this.handshakeDone = false;
    this.serverTime = Date.now();
    this.socket = null;
    this.spawn = null;
    this.cooldown = false;
    this.lootPiles = new Map(); // 遗落物：服务端 loot 帧推送，key=loot.id，value={id,x,y,...}
    this.selfId = null;         // 自己角色 id（welcome.selfId）
    this._replaced = false;     // 账号在别处登录被踢（所有监控脚本读它决定停）
  }
  connect() {
    return new Promise((resolve, reject) => {
      this.socket = tls.connect({ host:HOST, port:PORT, rejectUnauthorized:false }, () => {
        const key = crypto.randomBytes(16).toString('base64');
        const req =
          `GET ${PATH} HTTP/1.1\r\nHost: ${HOST}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\nOrigin: https://xxidle.com\r\n` +
          `User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36\r\n\r\n`;
        this.socket.write(req);
      });
      this.socket.on('data', c => this._onData(c, resolve));
      this.socket.on('error', e => { if (!this.handshakeDone) reject(e); else console.error('[ws error]', e.message); });
      this.socket.on('close', () => console.log('[ws close]'));
      setTimeout(() => { if (!this.handshakeDone) reject(new Error('握手超时')); }, 10000);
    });
  }
  _onData(chunk, onReady) {
    if (!this.handshakeDone) {
      const s = chunk.toString('latin1');
      const idx = s.indexOf('\r\n\r\n');
      if (idx === -1) return;
      if (!/101 Switching Protocols/.test(s.slice(0,idx))) { console.log('握手失败'); return; }
      this.handshakeDone = true;
      this.recvBuf = Buffer.from(chunk.subarray(Buffer.byteLength(s.slice(0,idx+4),'latin1')));
      this.send({ t:'hello', v:67, auth:{ kind:'token', token }, device,
                  publicNotices:true, marketRecoveryVersion:2, playerDisplay:'balanced' });
      this._pingTimer = setInterval(() => { if (this.handshakeDone && !this.socket.destroyed) this.send({ t:'ping', c:Date.now() }); }, PING_MS);
      this._pongTimer = setInterval(() => { while (this.pendingPong.length) this.socket.write(pongFrame(this.pendingPong.shift())); }, 50);
      // 焦点保活：即使存档帧稀疏，也每 1.5s 强制刷 ts，让控制台 TTL 判定为"实时"
      if (LIVE_FOCUS && !DRY_RUN) this._focusTimer = setInterval(() => {
        if (this.save) liveFocus.writeFocus(liveFocus.focusFromSave(this.save, Date.now()), true);
      }, 1500);
      onReady();
    } else this.recvBuf = Buffer.concat([this.recvBuf, chunk]);

    while (this.recvBuf.length >= 2) {
      const b0=this.recvBuf[0], b1=this.recvBuf[1];
      const opcode=b0&0x0f;
      let len=b1&0x7f, off=2;
      if (len===126) { if (this.recvBuf.length<4) break; len=this.recvBuf.readUInt16BE(2); off=4; }
      else if (len===127) { if (this.recvBuf.length<10) break; len=Number(this.recvBuf.readBigUInt64BE(2)); off=10; }
      if (this.recvBuf.length < off+len) break;
      const payload=this.recvBuf.subarray(off,off+len);
      this.recvBuf=this.recvBuf.subarray(off+len);
      if (opcode===0x1) { try { this._dispatch(JSON.parse(payload.toString('utf8'))); } catch {} }
      else if (opcode===0x9) this.pendingPong.push(payload);
      else if (opcode===0x8) { try { this.socket.end(); } catch {} }
    }
  }
  _dispatch(m) {
    switch (m.t) {
      case 'welcome':
        if (m.spawn) this.spawn = m.spawn;
        if (typeof m.serverTime === 'number') this.serverTime = m.serverTime;
        if (m.selfId !== undefined) this.selfId = m.selfId;
        // welcome 帧可能带全量 loot 数组（若有）
        if (Array.isArray(m.loot)) for (const l of m.loot) if (l && l.id) this.lootPiles.set(l.id, l);
        break;
      case 'lost':
        // 遗落物全量推送：m.piles=[{id,x,y,...}]（world.reset 后初始填充）
        if (Array.isArray(m.piles)) {
          this.lootPiles.clear();
          for (const l of m.piles) if (l && l.id) this.lootPiles.set(l.id, l);
        }
        break;
      case 'loot':
        // 服务端推遗落物增量：m.loot={id,x,y,...}
        if (m.loot && m.loot.id) this.lootPiles.set(m.loot.id, m.loot);
        break;
      case 'loot_leave':
        // 遗落物消失（过期/被捡）
        if (m.id !== undefined) this.lootPiles.delete(m.id);
        break;
      case 'game':
        this.save = m.save;
        this.saveNumber = m.n ?? null;
        // 实时焦点：把存档里的当前工作/吐纳写盘，控制台秒级读取（不新建连接）
        if (LIVE_FOCUS && !DRY_RUN && m.save) liveFocus.writeFocus(liveFocus.focusFromSave(m.save, Date.now()));
        while (this.resyncWaiters.length) this.resyncWaiters.shift()();
        break;
      case 'task_result':
      case 'fight_result':
      case 'market_result':
      case 'visit_result': {
        const p = this.pending.get(m.req);
        if (!p) return;
        clearTimeout(p.timer);
        this.pending.delete(m.req);
        // 尽量把回执里的额外信息透传，便于调试
        p.resolve({ ok:!!m.ok, message:m.message, raw:m });
        break;
      }
      case 'sect_state':
        this.sectState = m.state;
        break;
      case 'pong':
        if (typeof m.s === 'number') this.serverTime = m.s;
        break;
      case 'error': {
        const msg = m.message || m.reason || '';
        console.log(`  [server error] code=${m.code || '-'} ${msg}`);
        // 账号在别处登录被踢：置标记，监控脚本读到后停，避免重连互踢刷屏
        if (/replaced|别处登录/i.test(String(m.reason || m.message || ''))) this._replaced = true;
        if (/cooldown|限制|冷却|异常协议/i.test(String(m.reason || m.message || ''))) this.cooldown = true;
        if (m.req !== undefined && this.pending.has(m.req)) {
          const p = this.pending.get(m.req);
          clearTimeout(p.timer);
          this.pending.delete(m.req);
          p.resolve({ ok:false, message:`${m.code || 'error'}: ${msg}`, raw:m });
        }
        break;
      }
      default: break;
    }
  }
  send(obj) { if (this.socket && !this.socket.destroyed) this.socket.write(encodeFrame(JSON.stringify(obj))); }

  async task(cmd) {
    if (DRY_RUN) { console.log('  [dry] task', JSON.stringify(cmd)); return { ok:true, dry:true }; }
    if (this.cooldown) return { ok:false, message:'服务端协议冷却中，稍后重试' };
    const req = ++this.req;
    const key = crypto.randomBytes(16).toString('hex');
    const frame = { t:'task', req, key, cmd, ...(this.saveNumber === null ? {} : { stateSeq:this.saveNumber }) };
    const res = await new Promise((resolve) => {
      const timer = setTimeout(() => { this.pending.delete(req); resolve({ ok:false, message:'响应超时' }); }, RPC_TIMEOUT_MS);
      this.pending.set(req, { resolve, timer });
      this.send(frame);
    });
    if (res.ok) await this.resync();
    return res;
  }

  /** fight 通道：拾取遗落物走这里（协议 t:'fight', req, cmd；回执 t:'fight_result'） */
  async fight(cmd) {
    if (DRY_RUN) { console.log('  [dry] fight', JSON.stringify(cmd)); return { ok:true, dry:true }; }
    if (this.cooldown) return { ok:false, message:'服务端协议冷却中，稍后重试' };
    const req = ++this.req;
    const frame = { t:'fight', req, cmd };
    const res = await new Promise((resolve) => {
      const timer = setTimeout(() => { this.pending.delete(req); resolve({ ok:false, message:'响应超时' }); }, RPC_TIMEOUT_MS);
      this.pending.set(req, { resolve, timer });
      this.send(frame);
    });
    if (res.ok) await this.resync();
    return res;
  }

  resync() {
    if (DRY_RUN) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.resyncWaiters = this.resyncWaiters.filter(w => w !== done);
        resolve();
      }, RESYNC_TIMEOUT_MS);
      const done = () => { clearTimeout(timer); resolve(); };
      this.resyncWaiters.push(done);
      this.send({ t:'resync' });
    });
  }

  async gotoWarehouse(timeoutMs = 20000) {
    if (DRY_RUN) { console.log('  [dry] 前往仓库柜台（warehouse）'); return true; }
    await this.ensureFreeSlot();
    // 原生命令：服务端同步把角色送到仓库柜台，回执返回即到位，不占用工作位
    // （对应客户端「去上交/仓库」按钮，省掉手算坐标 + move + 轮询）
    const r = await this.task({ c:'warehouse' });
    if (r && r.ok) { console.log('  已到仓库柜台（warehouse）'); return true; }
    console.log(`  [warn] warehouse 失败(${r && r.message})，回退坐标走位`);
    // 兜底：舆图快速旅行 + 轮询 motion（老办法）
    const sp = this.spawn || { x:512, y:512 };
    const tx = sp.x + 13, ty = sp.y - 1;
    const near = (m) => m && Math.max(Math.abs(m.x - tx), Math.abs(m.y - ty)) <= 1;
    if (near(this.save && this.save.motion)) return true;
    this.send({ t:'move', x:tx, y:ty, travel:true });
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 500));
      await this.resync();
      if (near(this.save && this.save.motion)) return true;
      if (Date.now() > deadline - 8000) this.send({ t:'move', x:tx, y:ty, travel:true });
    }
    console.log('  [warn] 走位超时，仍尝试操作');
    return false;
  }

  /** 走到一个指定坐标（舆图快速旅行），near 判定 chebyshev<=1 */
  async goto(x, y, label='目标点', timeoutMs = 20000) {
    if (DRY_RUN) { console.log(`  [dry] 走到 ${label} (${x},${y})`); return true; }
    await this.ensureFreeSlot();
    const near = (m) => m && Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1;
    if (near(this.save && this.save.motion)) { console.log(`  已在${label} (${x},${y})`); return true; }
    console.log(`  走向${label} (${x},${y})`);
    this.send({ t:'move', x, y, travel:true });
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 500));
      await this.resync();
      if (near(this.save && this.save.motion)) { console.log(`  已到${label} (${x},${y})`); return true; }
      if (Date.now() > deadline - 8000) this.send({ t:'move', x, y, travel:true });
    }
    console.log(`  [warn] 走向${label}超时`);
    return false;
  }

  async waitWorkDone(timeoutMs = WAIT_WORK_MS) {
    if (DRY_RUN) return true;
    const deadline = Date.now() + timeoutMs;
    const started = Date.now();
    let ticks = 0;
    while (Date.now() < deadline) {
      if (!this.save || !this.save.task) {
        if (Date.now() - started > 1000) console.log(`  ✓ 工作完成（用时 ${Math.round((Date.now()-started)/1000)}s）`);
        return true;
      }
      await new Promise(r => setTimeout(r, 700));
      await this.resync();
      if (++ticks % 7 === 0) {
        const t = this.save.task || {};
        const prog = t.quantity == null
          ? `${t.completed ?? t.cycles ?? 0} 轮`
          : `${t.completed ?? t.cycles ?? 0}/${t.quantity}`;
        console.log(`  ⏳ ${t.workId ?? '工作'} ${prog} · 已等 ${Math.round((Date.now()-started)/1000)}s`);
      }
    }
    if (this.save && this.save.task) {
      console.log(`  [warn] 工作等待超时（${this.save.task.workId}），主动 stop`);
      await this.task({ c:'stop' });
      await new Promise(r => setTimeout(r, 800));
      await this.resync();
    }
    return false;
  }

  async ensureFreeSlot() {
    if (DRY_RUN) return;
    const deadline = Date.now() + 20000;
    let logged = false;
    while (this.save && this.save.task && Date.now() < deadline) {
      const t = this.save.task;
      if (!logged || t.quantity === null) {
        console.log(`  工位被 ${t.workId} 占用(gen=${t.generation ?? '?'}, qty=${t.quantity ?? '∞'})，stop 腾位`);
        logged = true;
      }
      await this.task({ c:'stop' });
      await new Promise(r => setTimeout(r, 800));
      await this.resync();
    }
  }

  /** 等第一帧 game 存档 */
  async waitSave(timeoutMs = 12000) {
    if (this.save) return true;
    return new Promise(r => {
      const t = setInterval(() => { if (this.save) { clearInterval(t); r(true); } }, 200);
      setTimeout(() => { clearInterval(t); r(!!this.save); }, timeoutMs);
    });
  }

  close() {
    clearInterval(this._pingTimer);
    clearInterval(this._pongTimer);
    clearInterval(this._focusTimer);
    try { this.socket.end(); } catch {}
    if (LIVE_FOCUS && !DRY_RUN) liveFocus.clearFocus(); // 任务收尾：焦点交回 overview
    setTimeout(() => process.exit(0), 300);
  }
}

// 存档物品辅助：服务端把 withdraw/产出放 carried，inventory 常空，两处都要算
const bagQty = (save, id) => ((save?.inventory?.[id] || 0) + (save?.carried?.[id] || 0));
const count  = (save, id) => bagQty(save, id) + (save?.storage?.[id] || 0);
const inBag  = (save, id) => bagQty(save, id);
const inStore= (save, id) => (save?.storage?.[id] || 0) || 0;

async function withdrawAll(cli, itemId) {
  const n = inStore(cli.save, itemId);
  if (n <= 0) return false;
  await cli.gotoWarehouse();
  const r = await cli.task({ c:'withdraw', itemId, quantity:null });
  if (!r.ok) { console.log(`  [warn] 从仓库取出 ${itemId} 失败: ${r.message}`); return false; }
  console.log(`  从仓库取出 ${itemId} ×${n}`);
  return true;
}
async function withdrawNeed(cli, itemId, qty) {
  if (qty <= 0) return true;
  const avail = inStore(cli.save, itemId);
  if (avail <= 0) return false;
  const take = Math.min(qty, avail);
  await cli.gotoWarehouse();
  const r = await cli.task({ c:'withdraw', itemId, quantity:take });
  if (!r.ok) { console.log(`  [warn] 从仓库取出 ${itemId}×${take} 失败: ${r.message}`); return false; }
  console.log(`  从仓库取出 ${itemId} ×${take}`);
  return true;
}

module.exports = { GameClient, DRY_RUN, HOST, PORT, cred, device, token,
  bagQty, count, inBag, inStore, withdrawAll, withdrawNeed, encodeFrame };
