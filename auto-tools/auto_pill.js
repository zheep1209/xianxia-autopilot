// =============================================================================
// auto_pill.js — 修仙页游「采料→炼丹→服丹→晋阶」闭环脚本
// -----------------------------------------------------------------------------
// 依据：直接移植游戏客户端打包 JS 的真实数值与协议（非猜测）
//   · 游戏日：island-chores  D={offsetMs:288e5,resetHour:5,dayMs:864e5}
//             ee=288e5-5*36e5=108e5;  O=e=>floor((e+ee)/dayMs)
//   · 额度：Uu() 每日补100半份(50份)、封顶300半份(150份)、最多补3天
//   · 服丹封顶 mf()：min(请求数, 额度, 本境剩余容量, 300)
//   · 本境容量 df()：capacity=本境剩余各层需求之和，可连升、溢出保留
//   · 命令：{t:'task',req,cmd:{c:...}}；写后发 {t:'resync'} 回读全量存档
//
// 用法：
//   node auto_pill.js            # 真跑（连正式号、发写命令）
//   node auto_pill.js --dry      # 预演：只打印决策，不发 task
//   node auto_pill.js --realm=zhuji   # 切换境界（默认按存档当前境界自动识别）
//
// 停止条件：修为丹「今日额度用完」(remaining<=0) 或 本境容量满且无法晋阶
//           或 连续 N 轮修为无变化（防高频/冷却卡死空转）
// 防高频：写命令间隔≥MIN_WRITE_GAP_MS；收到协议冷却自动等待窗口后恢复；
//         每轮之间 sleep；轮询间隔放宽；轮询工作用 1.5s 而非 0.7s。
// =============================================================================
'use strict';
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');
const tls = require('tls');
const crypto = require('crypto');

// ----------------------------- 运行开关 --------------------------------------
const ARGV        = process.argv.slice(2);
const DRY_RUN     = ARGV.includes('--dry');
const REALM_OVERRIDE = (ARGV.find(a => a.startsWith('--realm=')) || '').split('=')[1] || null;
const HOST = '211.161.232.211', PORT = 443, PATH = '/ws';
const PING_MS = 5000;          // 心跳
const WAIT_WORK_MS = 90000;    // 单个采集/炼丹工作最长等待
const RPC_TIMEOUT_MS = 15000;  // 单条 task 响应超时
const RESYNC_TIMEOUT_MS = 15000;
// —— 防高频 / 防死循环（协议冷却根因修复）——
const MIN_WRITE_GAP_MS = 900;   // 写命令之间的最小间隔：限制 task 频率，从源头避免触发冷却
const COOLDOWN_WAIT_MS = 45000; // 收到协议冷却后自动等待窗口（服务端冷却一般几十秒）
const MAX_CONSEC_FAIL = 3;      // 连续失败熔断：连续 N 轮无进展就停，不再刷屏
const ROUND_GAP_MS = 1200;      // 每轮之间的固定喘息
const POLL_WORK_MS = 1500;      // waitWorkDone 轮询间隔（原 700ms 太密）
const POLL_MOVE_MS = 1000;      // gotoWarehouse 轮询间隔（原 500ms 太密）
const sleep = (ms) => new Promise(r => setTimeout(r, Math.max(0, ms)));

// ----------------------------- 凭据 ------------------------------------------
const credDir = __dirname;
const cred = JSON.parse(fs.readFileSync(credDir + '/full_cred.json', 'utf8'));
const device = cred.device;
const token = cred.token || (() => { try { return JSON.parse(cred.resp).token; } catch { return cred.resp; } })();

// =============================================================================
// 一、游戏数值表（从打包 JS 原样提取，改境界只需动这里）
// =============================================================================
const CFG = {
  ningqi: {
    pill: 'qi_pill', per: 10, brew: 'brew_qi_pill',
    advPill: 'qi_advancement_pill', brewAdv: 'brew_qi_advancement_pill',
    need: [100,150,200,300,450,650,900,1200,1600],
    adv:  [1,1,2,2,3,3,4,4],
    inputs: { spirit_grass:2, pine_log:2 },
    gather: { spirit_grass:'gather_spirit_grass', pine_log:'cut_pine' },
    fuel: 'pine_log',
  },
  zhuji: {
    pill: 'essence_pill', per: 30, brew: 'brew_essence_pill',
    advPill: 'zhuji_advancement_pill', brewAdv: 'brew_zhuji_advancement_pill',
    need: [2450,2900,3350,2900,3430,3970,3400,4030,4670],
    adv:  [1,1,4,1,1,5,1,1],
    inputs: { cloud_flower:2, birch_log:2 },
    gather: { cloud_flower:'gather_cloud_flower', birch_log:'cut_birch' },
    fuel: 'birch_log',
  },
  jindan: {
    pill: 'ningyuan_pill', per: 90, brew: 'brew_ningyuan_pill',
    advPill: 'jindan_advancement_pill', brewAdv: 'brew_jindan_advancement_pill',
    need: [37300,41400,45400,49500,43900,48700,53600,58400,51900,57600,63300,69000],
    adv:  [1,1,1,5,1,1,1,6,1,1,1],
    inputs: { nineleaf_ginseng:2, ancient_sandalwood:2 },
    gather: { nineleaf_ginseng:'gather_nineleaf_ginseng', ancient_sandalwood:'cut_ancient_sandalwood' },
    fuel: 'ancient_sandalwood',
  },
  yuanying: {
    pill: 'yangying_pill', per: 270, brew: 'brew_yangying_pill',
    advPill: 'yuanying_advancement_pill', brewAdv: 'brew_yuanying_advancement_pill',
    need: [443500,480100,516700,553300,589900,522700,565800,609000,652100,695200,617800,668700,719700,770700,821600],
    adv:  [1,1,1,1,6,1,1,1,1,7,1,1,1,1],
    inputs: { snow_lotus:2, thunderstruck_wood:2 },
    gather: { snow_lotus:'gather_snow_lotus', thunderstruck_wood:'cut_thunderstruck_wood' },
    fuel: 'thunderstruck_wood',
  },
};
// 采集工作产出对应（用于解析 activityHistory / 反查）
const FUEL_BUFFER = 1; // 每颗丹药额外多备的燃料份数（燃油可能额外消耗，留余量）

// =============================================================================
// 二、游戏日 / 额度算法（移植 island-chores 的 O / Uu / Wu / df）
// =============================================================================
const DAY_MS = 864e5, OFFSET_MS = 288e5, RESET_HOUR = 5;
const EE = OFFSET_MS - RESET_HOUR * 36e5; // = 10800000，即 UTC+8 的 5:00 重置
const gameDay = (t) => Math.floor((t + EE) / DAY_MS);

/**
 * 移植 Uu()：算出「当前时刻」真实可用的服丹额度。
 * 这是「检测当天额度是否被提前用掉」的核心：
 *   - day === 今日  → halfUnits 就是今日剩余，没被跨天补齐污染
 *   - day <  今日   → 跨天，按原码补 min(3,r)*100 半份，最多补到 300
 *   - remaining      = halfUnits/2（份）
 */
function allowance(save, now) {
  const n = save.pillAllowance || { halfUnits: 0, day: gameDay(save.settledAt || now) };
  const dayNow = gameDay(Math.max(now, save.settledAt || now));
  const r = Math.max(0, dayNow - n.day);
  const halfUnits = r > 0
    ? Math.max(n.halfUnits, Math.min(300, n.halfUnits + Math.min(3, r) * 100))
    : n.halfUnits;
  return {
    storedDay:   n.day,
    gameDayNow:  dayNow,
    daysBehind:  r,
    halfUnits,
    remaining:   halfUnits / 2,       // 剩余可服颗数（份）
    cap:         300 / 2,             // 单日封顶 150 份（跨天补齐后）
  };
}

/** 移植 df()：本境剩余容量 / 本层需求 / 是否可晋阶 */
function realmInfo(save, id) {
  const cfg = CFG[id];
  const stage = save.realm && save.realm.stage || 1;
  const cult  = save.realm && save.realm.cultivation || 0;
  const idx   = Math.max(0, Math.min(cfg.need.length - 1, stage - 1)); // need[stage-1] 是本层阈值
  const required  = cfg.need[idx];
  const capacity  = cfg.need.slice(idx).reduce((a, b) => a + b, 0); // 本境剩余各层需求之和
  const remaining = Math.max(0, capacity - cult);
  const canAdvance = cult >= required && stage < cfg.need.length;
  const atBoundary = stage >= cfg.need.length && cult >= required;
  return { stage, cult, required, capacity, remaining, canAdvance, atBoundary,
           needForNext: Math.max(0, required - cult) };
}

// =============================================================================
// 三、WebSocket 客户端（抄 full_probe_raw.js 的 TLS + 手写帧，绕过 1006）
// =============================================================================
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
function pongFrame(payload) { // opcode 0xA，控制帧也要 mask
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
    this.req = 0;
    this.pending = new Map();      // req -> {resolve,reject,timer}
    this.resyncWaiters = [];       // resolve[]
    this.pendingPong = [];
    this.recvBuf = Buffer.alloc(0);
    this.handshakeDone = false;
    this.serverTime = Date.now();
    this.socket = null;
    this.spawn = null;              // welcome 帧的出生点，用于动态算仓库柜台坐标
    this.cooldown = false;          // 协议冷却标志（收到 error 帧置位，等待窗口过后自动清）
    this.cooldownUntil = 0;         // 冷却自动解除的时间戳
    this.lastWriteAt = 0;           // 上一条写命令发出时刻，用于写节流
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
      onReady();
    } else this.recvBuf = Buffer.concat([this.recvBuf, chunk]);

    // 解帧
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
        // 出生点只在这里下发；game.save 不带 spawn，柜台坐标要据此动态算
        if (m.spawn) this.spawn = m.spawn;
        if (typeof m.serverTime === 'number') this.serverTime = m.serverTime;
        break;
      case 'game':
        this.save = m.save;
        this.saveNumber = m.n ?? null;
        while (this.resyncWaiters.length) this.resyncWaiters.shift()();
        break;
      case 'task_result':
      case 'market_result':
      case 'visit_result': {
        const p = this.pending.get(m.req);
        if (!p) return;
        clearTimeout(p.timer);
        this.pending.delete(m.req);
        p.resolve({ ok:!!m.ok, message:m.message });
        break;
      }
      case 'pong':
        if (typeof m.s === 'number') this.serverTime = m.s;
        break;
      case 'error': {
        // 服务端主动错误帧。带 req 的要关联回原命令，让 task() 立即失败并报出具体是哪条
        const msg = m.message || m.reason || '';
        console.log(`  [server error] code=${m.code || '-'} ${msg}`);
        if (/cooldown|限制|冷却|异常协议/i.test(String(m.reason || m.message || ''))) {
          this.cooldown = true;
          this.cooldownUntil = Date.now() + COOLDOWN_WAIT_MS;
          console.log(`  ⏸ 服务端协议冷却，暂停写命令 ${COOLDOWN_WAIT_MS/1000}s 后自动恢复`);
        }
        if (m.req !== undefined && this.pending.has(m.req)) {
          const p = this.pending.get(m.req);
          clearTimeout(p.timer);
          this.pending.delete(m.req);
          p.resolve({ ok:false, message:`${m.code || 'error'}: ${msg}` });
        }
        break;
      }
      // game_patch 是增量补丁，外部不复用客户端的 nre() 应用；统一靠 resync 拿全量
      default: break;
    }
  }
  send(obj) { if (this.socket && !this.socket.destroyed) this.socket.write(encodeFrame(JSON.stringify(obj))); }

  /** 发一条写命令，等 task_result；成功后发 resync 回读全量存档 */
  async task(cmd) {
    if (DRY_RUN) { console.log('  [dry] task', JSON.stringify(cmd)); return { ok:true, dry:true }; }
    // 冷却不再永久失败：等到窗口结束自动恢复（原逻辑永久 return fail → 主循环空转刷屏）
    if (this.cooldown) {
      const wait = this.cooldownUntil - Date.now();
      if (wait > 0) {
        console.log(`  ⏳ 协议冷却中，等待 ${Math.ceil(wait/1000)}s 后恢复…`);
        await sleep(wait);
      }
      this.cooldown = false;
      console.log('  ▶ 冷却结束，恢复写命令');
    }
    // 写节流：任何两条写命令之间至少隔 MIN_WRITE_GAP_MS，从源头避免高频发包
    const gap = Date.now() - this.lastWriteAt;
    if (gap < MIN_WRITE_GAP_MS) await sleep(MIN_WRITE_GAP_MS - gap);
    this.lastWriteAt = Date.now();
    const req = ++this.req;
    // 客户端 task 帧必带 key（16字节随机hex，幂等键）与 stateSeq（存档序号），缺一服务端回 bad_message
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

  /** 请求全量存档并等待 game 帧 */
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

  /**
   * 走到仓库柜台（舆图「前往仓库」的目标点）。
   * 依据客户端：
   *   · 仓库坐标 Bu(spawn) = {x:spawn.x+13, y:spawn.y-2}
   *   · 舆图/交互目标 sj() 取 (warehouse.x, warehouse.y+1) = (spawn.x+13, spawn.y-1)
   *     —— 站在柜台南侧一格才算「在场」
   *   · 走位帧 {t:'move',x,y,travel:true}（travel=true 即舆图的快速旅行）
   *   · iE()：若 save.task 非空，move 会被挂起等任务结束 —— 所以调用前必须 ensureFreeSlot()
   * 判定到达：轮询 resync 后的 save.motion.{x,y} 与柜台站位一致（chebyshev<=1）。
   */
  async gotoWarehouse(timeoutMs = 20000) {
    if (DRY_RUN) { console.log('  [dry] 前往仓库柜台（warehouse）'); return true; }
    await this.ensureFreeSlot();                 // 先腾出工位
    // 原生命令：服务端同步把角色送到仓库柜台，回执返回即到位，不占用工作位
    // （对齐客户端「去上交/仓库」按钮，省掉手算坐标 + move + 轮询）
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
      await sleep(POLL_MOVE_MS);
      await this.resync();
      if (near(this.save && this.save.motion)) return true;
      if (Date.now() > deadline - 8000) this.send({ t:'move', x:tx, y:ty, travel:true });
    }
    console.log('  [warn] 走位超时，仍尝试取物');
    return false;
  }

  /** 等待当前工作完成（save.task 由非 null 变 null） */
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
      await sleep(POLL_WORK_MS);
      await this.resync();
      if (++ticks % 5 === 0) {
        const t = this.save.task || {};
        const prog = t.quantity == null
          ? `${t.completed ?? t.cycles ?? 0} 轮`
          : `${t.completed ?? t.cycles ?? 0}/${t.quantity}`;
        console.log(`  ⏳ ${t.workId ?? '工作'} ${prog} · 已等 ${Math.round((Date.now()-started)/1000)}s`);
      }
    }
    // 超时兜底：若仍被无限任务占着，主动 stop，避免下一轮继续卡死
    if (this.save && this.save.task) {
      console.log(`  [warn] 工作等待超时（${this.save.task.workId} 未结束），主动 stop 兜底`);
      await this.task({ c:'stop' });
      await new Promise(r => setTimeout(r, 800));
      await this.resync();
    } else {
      console.log('  [warn] 工作等待超时，继续下一步');
    }
    return false;
  }

  /** 确保工位空闲：若有任务占着（尤其是无限采集 quantity:null），先 stop 腾位再等清空 */
  async ensureFreeSlot() {
    if (DRY_RUN) return;
    const deadline = Date.now() + 20000;
    let logged = false;
    while (this.save && this.save.task && Date.now() < deadline) {
      const t = this.save.task;
      if (!logged || t.quantity === null) {
        console.log(`  工位被 ${t.workId} 占用(gen=${t.generation ?? '?'}, qty=${t.quantity ?? '∞'})，发送 stop 腾位`);
        logged = true;
      }
      await this.task({ c:'stop' });
      await new Promise(r => setTimeout(r, 800));
      await this.resync();
    }
    if (this.save && this.save.task) console.log('  [warn] 工位仍被占用，仍尝试下发工作');
  }
  close() {
    clearInterval(this._pingTimer);
    clearInterval(this._pongTimer);
    try { this.socket.end(); } catch {}
    setTimeout(() => process.exit(0), 300); // 定时器清干净后主动退出，避免心跳挂住进程
  }
}

// =============================================================================
// 四、存档读取辅助
// =============================================================================
// 关键：服务端把 withdraw 取出的料、炼出的丹都放在 carried（随身/储物袋），
// inventory 字段恒为空。判定必须读 carried，否则永远以为没料没丹。
// 两端都算上，兼容不同版本可能落到任一字段。
const bagQty = (save, id) => ((save?.inventory?.[id] || 0) + (save?.carried?.[id] || 0));
const count = (save, id) => bagQty(save, id) + (save?.storage?.[id] || 0);
const inBag  = (save, id) => bagQty(save, id);
const inStore= (save, id) => (save?.storage?.[id] || 0) || 0;

/** 从仓库取到储物袋（移植 GL：withdraw quantity=null 表示全取） */
async function withdrawAll(cli, itemId) {
  const n = inStore(cli.save, itemId);
  if (n <= 0) return;
  await cli.gotoWarehouse();   // 取物前必须站到柜台旁（客户端 c$ 在场判定 + 非工作中）
  const r = await cli.task({ c:'withdraw', itemId, quantity:null });
  if (!r.ok) { console.log(`  [warn] 从仓库取出 ${itemId} 失败: ${r.message}`); return false; }
  console.log(`  从仓库取出 ${itemId} ×${n}`);
  return true;
}

/**
 * 按需从仓库取 itemId 到储物袋（quantity 为具体数值）。
 * 关键：储物袋容量有限，补料绝不能全取 —— 否则某一种料塞满袋子，
 * 后面的料取不进、丹炼不出，晋阶就断在这里（真跑 m01129 的教训）。
 */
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

// =============================================================================
// 五、预检：今日额度是否被提前用掉（用户重点要求）
// =============================================================================
function preflight(cli) {
  const now = cli.serverTime;
  const A = allowance(cli.save, now);
  console.log('\n=== 今日额度预检 ===');
  console.log(`  服务端时间      : ${new Date(now).toISOString()}`);
  console.log(`  今日游戏日      : ${A.gameDayNow}（重置点 UTC+8 05:00）`);
  console.log(`  存档额度日      : ${A.storedDay}${A.daysBehind ? ` (落后 ${A.daysBehind} 天)` : ''}`);
  console.log(`  当前剩余额度    : ${A.remaining} 份 / 单日上限 ${A.cap} 份`);
  // 关键判定：额度日就是今天、但剩余明显低于满额 → 今天已被提前用过
  if (A.daysBehind === 0 && A.remaining < 45) {
    console.log(`  ⚠ 今日额度已被提前使用：满额 50 份，现仅剩 ${A.remaining} 份 —— 按实际剩余执行，不多炼`);
  } else if (A.daysBehind > 0) {
    console.log(`  ℹ 跨天：服务端将在下次结算按原码补齐（最多补3天/封顶150份）`);
  }
  if (A.remaining <= 0) {
    console.log('  ⛔ 今日修为丹额度已用完（仍会检查能否晋阶）。');
    return false;
  }
  return true;
}

/** 若当前修为已达标则晋阶一次；晋阶丹不占今日额度。返回是否真的晋阶 */
async function advanceIfPossible(cli, id, cfg) {
  const info = realmInfo(cli.save, id);
  if (!info.canAdvance) return false;
  console.log(`  修为达标，晋阶 ${info.stage}→${info.stage+1}`);
  await ensureAdvPills(cli, cfg, id, info.stage);
  const r = await cli.task({ c:'realm_advance', itemId:cfg.advPill, stage:info.stage });
  console.log('  晋阶结果:', r.ok ? 'ok' : `fail(${r.message})`);
  return !!r.ok;
}

/** 连续晋阶（溢出修为可连升），返回实际晋阶次数 */
async function runAllAdvancements(cli, id, cfg) {
  let times = 0;
  for (let i = 0; i < 10; i++) {          // 最多连升 10 层，防止异常死循环
    const did = await advanceIfPossible(cli, id, cfg);
    if (!did) break;
    times++;
    if (DRY_RUN) break;                   // 预演不真改存档，只打印一次，避免重复刷同一层
  }
  return times;
}

// =============================================================================
// 六、补料 → 炼丹
// =============================================================================
/** 通用补料：needMap = { itemId: 需求总数 }。缺料才采集，采完立刻存回仓库 */
async function ensureMaterialsByMap(cli, cfg, needMap) {
  const lack = [];
  for (const [itemId, need] of Object.entries(needMap)) {
    const total = count(cli.save, itemId);
    if (total < need) lack.push([itemId, need - total]);
    else console.log(`  料够 ${itemId}：共 ${total}（需 ${need}）`);
  }
  if (!lack.length) return true;

  await cli.gotoWarehouse();
  await cli.task({ c:'deposit' });        // 清空储物袋，腾出格子
  for (const [itemId, qty] of lack) {
    const workId = cfg.gather[itemId];
    if (!workId) { console.log(`  [warn] 无 ${itemId} 的采集 workId，跳过`); return false; }
    console.log(`  缺 ${itemId} ×${qty}，采集（workId=${workId}）`);
    await cli.ensureFreeSlot();
    const r = await cli.task({ c:'start', workId, quantity:qty });
    if (!r.ok) { console.log(`  [warn] 采集 ${workId} 下发失败: ${r.message}`); return false; }
    await cli.waitWorkDone(Math.min(qty * 8000 + 30000, 3600000));
    if (count(cli.save, itemId) < qty) {
      console.log(`  [warn] ${itemId} 采集后仍不足，本轮停止补料`);
      return false;
    }
    await cli.gotoWarehouse();
    await cli.task({ c:'deposit' });      // 采完存回仓库，别占着格子
  }
  return true;
}

async function ensureMaterials(cli, cfg, pillsNeeded) {
  // 关键（真跑实证 m06576）：炼丹是「服务端自己从仓库领料、加工、回仓」，
  //   start brew 的回执原文就是「已安排制作：领料、加工、回仓，再补料继续」。
  // 所以绝不能先把料取到储物袋：储物袋按格子算（凝气 28 格，原料一件占一格），
  //   25 件原料就吃掉 25 格 → 炼丹判定 bag_full → cycles:0、一颗都炼不出来。
  const needMap = {};
  for (const [itemId, perPill] of Object.entries(cfg.inputs)) {
    let need = perPill * pillsNeeded;
    if (itemId === cfg.fuel) need += FUEL_BUFFER * pillsNeeded;
    needMap[itemId] = need;
  }
  return ensureMaterialsByMap(cli, cfg, needMap);
}

/** 炼 n 颗修为丹（队列只有1格，串行） */
async function brewPills(cli, cfg, n) {
  if (n <= 0) return true;
  if (!await ensureMaterials(cli, cfg, n)) return false;
  // 炼丹前必须清空储物袋：产出要占格子，袋子满了服务端直接判 bag_full
  await cli.gotoWarehouse();
  await cli.task({ c:'deposit' });
  console.log(`  炼丹 ${cfg.brew} ×${n}`);
  await cli.ensureFreeSlot();
  const r = await cli.task({ c:'start', workId:cfg.brew, quantity:n });
  if (!r.ok) { console.log(`  [warn] 炼丹 ${cfg.brew} 下发失败: ${r.message}`); return false; }
  // 单颗约 8 秒，按数量放大等待上限
  await cli.waitWorkDone(Math.min(n * 12000 + 30000, 1800000));
  // 丹回仓库，服丹只认储物袋，取回来
  const made = inStore(cli.save, cfg.pill) + inBag(cli.save, cfg.pill);
  if (made <= 0) { console.log('  [warn] 炼丹后没有产出正常丹（可能全成劣丹）'); return false; }
  console.log(`  炼成 ${cfg.pill} 共 ${made} 颗（在仓库），取回储物袋`);
  await cli.task({ c:'deposit' });
  await withdrawNeed(cli, cfg.pill, Math.min(made, n));
  return true;
}

/** 晋阶丹按全境效力一次性预置（不占额度；本脚本默认按需炼，见下） */
async function ensureAdvPills(cli, cfg, id, stage) {
  const needPotency = cfg.adv[stage - 1] || 0;
  // 关键：realm_advance 只认「储物袋」里的晋阶丹，仓库里的不算数。
  // 必须先看储物袋，不足再从仓库取出（withdrawAll 内含走位柜台），最后才补炼。
  let have = inBag(cli.save, cfg.advPill);
  if (have < needPotency && inStore(cli.save, cfg.advPill) > 0) {
    console.log(`  晋阶丹在仓库中，先取出到储物袋`);
    await withdrawAll(cli, cfg.advPill);
    have = inBag(cli.save, cfg.advPill);
  }
  if (have >= needPotency) return;
  const n = needPotency - have;
  console.log(`  预置晋阶丹 ${cfg.advPill} ×${n}（本层需效力 ${needPotency}）`);
  // 晋阶丹料：inputs *4（配方 brew_qi_advancement_pill 为 4+4）
  const advInputs = {};
  for (const [k] of Object.entries(cfg.inputs)) advInputs[k] = 4 * n;
  // 与修为丹同一套：料从仓库走，绝不预先塞进储物袋（会 bag_full）
  if (!await ensureMaterialsByMap(cli, cfg, advInputs)) return;
  await cli.gotoWarehouse();
  await cli.task({ c:'deposit' });          // 腾格子给产出
  await cli.ensureFreeSlot();
  const rb = await cli.task({ c:'start', workId:cfg.brewAdv, quantity:n });
  if (!rb.ok) { console.log(`  [warn] 炼晋阶丹 ${cfg.brewAdv} 下发失败: ${rb.message}`); return; }
  await cli.waitWorkDone(Math.min(n * 15000 + 30000, 1800000));
  // 炼丹产出自动回仓，而 realm_advance 只认储物袋 —— 炼完必须取回
  console.log(`  炼成后从仓库取回晋阶丹 ${cfg.advPill}`);
  await withdrawNeed(cli, cfg.advPill, needPotency);
}

// =============================================================================
// 七、主循环
// =============================================================================
async function main() {
  console.log(`auto_pill 启动${DRY_RUN ? ' [预演模式 --dry]' : ' [真跑]'}`);
  const cli = new GameClient();
  await cli.connect();
  // 等第一帧 game（握手后服务端会推全量存档）
  if (!cli.save) {
    await new Promise(r => {
      const t = setInterval(() => { if (cli.save) { clearInterval(t); r(); } }, 200);
      setTimeout(() => { clearInterval(t); r(); }, 12000);
    });
  }
  if (!cli.save) { console.log('未收到 game 存档帧，退出'); cli.close(); return; }

  const id = REALM_OVERRIDE || (cli.save.realm && cli.save.realm.id) || 'ningqi';
  const cfg = CFG[id];
  if (!cfg) { console.log('未知境界', id); cli.close(); return; }
  console.log(`境界=${id}  修为丹=${cfg.pill}(+${cfg.per}/颗)  晋阶丹=${cfg.advPill}`);

  // —— 预检（用户要求）——
  const quotaOk = preflight(cli);

  // —— 即便额度用完，也先检查能否晋阶（晋阶丹不占额度）——
  const initAdv = await runAllAdvancements(cli, id, cfg);
  if (initAdv > 0) console.log(`  ✅ 预检阶段已晋阶 ${initAdv} 次`);
  if (!quotaOk) { console.log('\n最终状态:', JSON.stringify({ realm: cli.save && cli.save.realm })); cli.close(); return; }

  let rounds = 0, noProgress = 0;
  let lastCult = cli.save.realm ? cli.save.realm.cultivation : 0;
  while (rounds++ < 500) {
    // 轮间喘息 + 冷却会自动在 task() 内等待，从源头消除高频发包
    if (rounds > 1) await sleep(ROUND_GAP_MS);

    const A = allowance(cli.save, cli.serverTime);
    if (A.remaining <= 0) {
      // 额度用完这一刻可能刚好达标，最后再检查一次晋阶（不占额度）
      const lateAdv = await runAllAdvancements(cli, id, cfg);
      if (lateAdv > 0) console.log(`  ✅ 收尾晋阶 ${lateAdv} 次`);
      console.log('\n✅ 今日修为丹额度已用完，停止。'); break;
    }

    const info = realmInfo(cli.save, id);
    console.log(`\n[轮${rounds}] 层${info.stage} 修为${info.cult.toFixed(2)} 本层需${info.required} ` +
                `本境剩余容量${info.remaining} 今日额度${A.remaining}份`);

    // 连续无进展熔断：修为没涨、没晋阶、命令没成功，就不再刷同一段日志
    const curCult = cli.save.realm ? cli.save.realm.cultivation : 0;
    if (Math.abs(curCult - lastCult) < 0.001) noProgress++; else noProgress = 0;
    lastCult = curCult;
    if (noProgress >= MAX_CONSEC_FAIL) {
      console.log(`\n⛔ 连续 ${noProgress} 轮修为无变化，判定卡死/高频受限，停止（明日 5:00 额度重置后再跑）。`);
      break;
    }

    // 修为够本层 → 晋阶（先备好晋阶丹，不占额度；溢出修为可连升）
    if (info.canAdvance) {
      const adv = await runAllAdvancements(cli, id, cfg);
      if (adv > 0) { console.log(`  ✅ 晋阶 ${adv} 次`); noProgress = 0; }
      continue;
    }
    // 本境容量满但未达标（边界层）→ 也只能等晋阶，理论不会到这里
    if (info.remaining <= 0) { console.log('  本境容量已满且无法晋阶，停止。'); break; }

    // 目标：够下一层（受本境剩余容量与今日额度双重封顶）—— 移植 mf() 的封顶思想
    const needByCult = Math.ceil(info.needForNext / cfg.per);
    const target = Math.min(needByCult, Math.ceil(info.remaining / cfg.per), A.remaining);
    if (target <= 0) { console.log('  无可服目标，停止。'); break; }

    // —— 按用户要求的顺序盘点：份额 → 材料 → 差额 → 采集 → 炼制 ——
    const have = inBag(cli.save, cfg.pill);
    const stored = inStore(cli.save, cfg.pill);
    console.log(`  ① 今日额度 ${A.remaining} 份   ② 目标 ${target} 颗`);
    console.log(`  ③ 材料盘点：修为丹 储物袋${have} + 仓库${stored} = ${have + stored}，还差 ${Math.max(0, target-have-stored)}`);
    for (const [itemId] of Object.entries(cfg.inputs)) {
      console.log(`     ${itemId}：储物袋${inBag(cli.save,itemId)} 仓库${inStore(cli.save,itemId)}`);
    }

    // 仓库有丹先取出
    if (stored > 0) await withdrawAll(cli, cfg.pill);

    // ④ 不够就补料（采集）→ 炼制
    const totalHave = inBag(cli.save, cfg.pill);
    if (totalHave < target) {
      const ok = await brewPills(cli, cfg, target - totalHave);
      if (!ok) { console.log('  补料/炼制未完成，本轮结束等下轮（已限频，不空转刷屏）。'); continue; }
    }

    // 服丹：min(目标, 额度, 持有)；count≤300（mf 封顶已保证 ≤150）
    const take = Math.min(target, allowance(cli.save, cli.serverTime).remaining, inBag(cli.save, cfg.pill));
    if (take > 0) {
      console.log(`  服 ${cfg.pill} ×${take}`);
      const r = await cli.task({ c:'consume', itemId:cfg.pill, count:take });
      console.log('  服丹结果:', r.ok ? 'ok' : `fail(${r.message})`);
      if (!r.ok) continue;
    } else {
      console.log('  无丹可服，本轮不空转，等下轮（已限频）。');
    }
  }

  console.log('\n最终状态:', JSON.stringify({
    realm: cli.save && cli.save.realm,
    pillAllowance: cli.save && cli.save.pillAllowance,
    bag: cli.save && cli.save.inventory,
  }));
  cli.close();
}

main().catch(e => { console.error('[fatal]', e); process.exit(1); });
