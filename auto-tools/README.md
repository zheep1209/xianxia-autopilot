# xxidle.com 修仙页游 — 自动化工具资料包

本目录是「自动挂机工具」的代码 + 逆向素材 + 说明。逆向素材不进仓库（已 gitignore），凭据同样不进仓库。

## 一、文件用途对照

| 文件 | 作用 | 是否含账号凭据 |
|---|---|---|
| `full_cred.json` | 正式号 token + device（本地文件，已 gitignore） | 是 |
| `login_full.js` | 用用户名密码换 token：`POST /api/auth/login` | 是（硬编码密码） |
| `full_probe_raw.js` | 只读 WS 连接：hello + 每 5s ping，抓服务端推包 | 是（读 full_cred） |
| `full_capture.json` | 上面抓到的完整快照（账号全量状态） | 含账号数据 |
| `index-iA9QraQh.js` | 主逻辑包，协议/命令/按钮逻辑全在里面 | 否 |

## 二、连接链路（复用点）

1. 登录换 token：`POST https://211.161.232.211/api/auth/login`
   body `{"username":"<你的账号>","password":"..."}` → 返回 `token` + `account`。
2. WS 端点：`wss://211.161.232.211/ws`，握手头带 `Origin: https://xxidle.com` + Chrome UA。
   - **坑**：Node 原生 `WebSocket` 连这个 IP 会 1006 失败（证书/SNI 问题）。
   - **解法**：`tls.connect(host, 443, {rejectUnauthorized:false})` + 手写帧编解码（mask 必带）。`full_probe_raw.js` 里已有可用实现，直接抄。
3. 握手帧：`{t:'hello', v:66, auth:{kind:'token',token}, device, publicNotices:true, marketRecoveryVersion:2, playerDisplay:'balanced'}`
4. 心跳帧：每 5 秒 `{t:'ping', c:Date.now()}`。帧是纯 JSON 文本，无压缩。

## 三、命令协议（从主 JS 提取，共 253 个）

写命令格式：`{t:'task', req:<请求id>, cmd:{c:'命令名', ...参数}}`。
响应里 `{t:'game'}` 推全量存档，`{t:'batch'}` 推增量状态。

### 自动化最相关的命令

| 场景 | 命令 | 载荷示例 |
|---|---|---|
| 排队任务 | `quest_start` / `quest_queue` | `{c:'quest_queue',questId}` |
| 一次性排满日程 | 先 `quest_start` 第一条，其余 `quest_queue` | 见下方「一键排日程」逻辑 |
| 日程循环 | `queue_loop` | `{c:'queue_loop',on:true}` |
| 开始/排程工作 | `start` / `queue_add` | `{c:'queue_add',workId,quantity,auto:true}` |
| 自动狩猎（带补给） | `hunt_supply` | `{c:'hunt_supply',care,territory,auto:true,health,mana,talisman}` |
| 前往领地狩猎 | `hunt_ground` | `{c:'hunt_ground',territory}` |
| 自动讨伐首领 | `auto_boss` | `{c:'auto_boss',on:true}` |
| 首领召唤 | `boss_call` | `{c:'boss_call',call:'off'\|'hunt'\|'any'}` |
| 离线挂机模式 | `offline_mode` | `{c:'offline_mode',mode:'wandering'\|...}` |
| 打坐 | `meditate` | `{c:'meditate'}` |
| 回洞府 | `abode_enter` | 走到传送阵后自动入府 |
| 洞府领取/撤回/交料 | `abode_claim` / `abode_withdraw` / `abode_deliver` | 空 |
| 邮件领取 | `mail_claim` | `{c:'mail_claim',ids}` |
| 组队 / 匹配 | `recruit` / `match` | `{c:'recruit'}` / `{c:'match',tier}` |

### 一键排满日程（真实逻辑，主 JS 原文）

```js
oe = async () => {
  let i = ie.slice(0, ae);
  if (!r.task) {
    let r = await e.task({ c:'quest_start', questId: i[0].id });
    i = i.slice(1);
  }
  for (let t of i) await e.task({ c:'quest_queue', questId: t.id });
}
```

### 完整命令白名单

`cmd:{c:...}` 构造点 78 个 + `c===...` 校验点 175 个，合并去重 200+ 个。
全量列表可直接从 `index-iA9QraQh.js` 用正则再跑一遍：

```powershell
$c = Get-Content 'index-iA9QraQh.js' -Raw
[regex]::Matches($c,'c===`([a-z0-9_]+)`') | ForEach-Object{$_.Groups[1].Value} | Sort-Object -Unique
```

## 四、存档字段（来自 full_capture.json）

- 境界：`game.save.realm {id:'ningqi', stage:1, cultivation:16.35}`
- 货币/血量：`currency.spiritStones`、`vitals.{health,mana}`
- 当前任务：`task`（当前为 null）；日程队列：`queue`（当前空）
- 每日/每周任务：`quests.daily[]` / `quests.weekly[]`，进度形如 `0/100`
- 离线挂机：`offlineMode:'wandering'`
- 新手引导：`onboarding.status:'complete'`（里程碑 126 / 奖励 254 已领）
- 每日种子：`quests.seed = <账号 ID>`（说明每日任务按账号 ID 确定性生成）
- 限制：`limits {queueSlots:1, offlineLimitMs:86400000, loadoutSlots:2}`

## 五、可疑/有趣点

- 每日任务种子 = 账号 ID（`quests.seed`）：任务内容可预测、可本地预演。
- `queue_add` 带 `auto:true` 参数：官方客户端本身就支持自动排程，这是「一键挂机」的底层。
- `auto_boss` / `queue_loop` / `hunt_supply(auto:true)` 都是服务端认可的布尔开关，说明部分挂机是官方功能，不是外挂。
- 全服公告推送 `notifications`：boss 击杀、渡劫成败都带坐标与账号 ID，可做情报。
- 公告红线：禁止脚本/连点器/脱机/非官方发包、多开牟利、AI 代打 —— 写命令自动化需自行评估。

## 六、安全建议

- `full_cred.json` 和 `login_full.js` 含明文 token/密码，别外传、别提交到公开仓库。
- 真要跑自动化，建议先用游客号（`guest_*` 产物未复制到本目录，仍在上级目录）验证命令格式，再上正式号。

## 七、auto_pill.js — 采料→炼丹→服丹→晋阶闭环

| 项 | 内容 |
|---|---|
| 文件 | `auto_pill.js`（本目录） |
| 预演 | `node auto_pill.js --dry` —— 只连服、解析存档、打印决策，不发任何写命令 |
| 真跑 | `node auto_pill.js` |
| 切境界 | `node auto_pill.js --realm=zhuji`（ningqi/zhuji/jindan/yuanying，默认按存档自动识别） |

脚本按客户端打包 JS 原码移植，非猜测：

- **游戏日**：`offsetMs=288e5 / resetHour=5 / dayMs=864e5`，重置点 UTC+8 每天 05:00（`O=e=>floor((e+108e5)/864e5)`）。
- **额度算法**：移植 `Uu()`，每日补 100 半份（=50 份）、封顶 300 半份（=150 份）、最多补 3 天；`remaining=halfUnits/2`。
- **今日额度被提前用掉检测**（`preflight()`）：额度日==今日 且 `remaining<45` → 打印警告并按实际剩余执行；`remaining<=0` → 直接停止，绝不空炼。
- **封顶**：移植 `mf()` 四重封顶（请求数 / 今日额度 / 本境剩余容量 `df()` / 300）；目标取「够下一层」滚动，不按本境满额。
- **晋阶**：修为达标时先按全境效力备齐晋阶丹（不占额度），再 `realm_advance`；溢出修为保留，可连升。三个时机都会检查晋阶：① 预检之后（**哪怕今日额度已用完也会先晋阶**，修 `额度用完直接停、错过晋阶` 的漏洞）；② 主循环每轮达标即晋；③ 额度刚好用完那一刻最后查一次。`runAllAdvancements()` 最多连升 10 层，晋阶丹自动采集炼制（`ensureAdvPills`，按本层效力 `adv[stage-1]` 备料，inputs×4）。
- **回读**：每条写命令后发 `{t:'resync'}` 拿全量 `game` 帧（`game_patch` 增量未复用客户端 `nre()`，统一 resync）。
- **串行**：`queueSlots=1`，采集/炼丹/服丹严格排队，工作完成靠轮询 `save.task` 变 null 判定。

数值表在脚本顶部 `CFG`，改境界层数/配方只需动那里。劣丹不计入持有量（只认正常丹）。

## 八、实力提升落地脚本（第 33–34 轮）

用户问「哪部分提升对我帮助最大」，按四优先级排：① 换五行功法+挪福地 ② 装备佩戴 ③ 收藏精通 ④ 宗门周常（手动）。前两条已脚本化并真跑落地：

### script1_technique.js — 换青木诀 + 挪青木林吐纳（已真跑成功）
| 项 | 内容 |
|---|---|
| 预演 | `node script1_technique.js --dry` |
| 真跑 | `node script1_technique.js` |
| 结果 | 灵石 3046→1046（青木诀 2000）；功法 basic_breathing→wood_breathing；吐纳 rate 18.036→27.054（+50%）；density 1.5→1.8；placeId songfeng→qingmu；位置 (473,498) |

功法表 `wO`、品级表 `kf`、福地坐标 `TO()` 全在 `island-chores-DTS3amrE.js`。青木诀在藏经阁 (516,503) 买（`technique_buy`），`technique_use` 改修，再走到青木林 (473,498) `{c:'meditate'}` 重算。凝气期只能换黄阶五行功法（玄阶需筑基八层）。

### script2_gear.js + fix_gear.js — 锻造青铜法剑并佩戴（已真跑成功）
| 项 | 内容 |
|---|---|
| 预演 | `node script2_gear.js --dry` |
| 真跑 | `node script2_gear.js` → `node fix_gear.js` |
| 结果 | 3 青铜锭+1 松木→青铜法剑，佩戴到 `battleEquipment.weapon = bronze_spell_sword~in5mpxa5j`（金系，词条 haste+18） |

链路：采铜矿 `mine_copper` + 锡矿库仓已有 → 熔 `smelt_bronze`（1 铜+1 锡→1 锭）→ 锻 `forge_bronze_spell_sword`（3 锭+1 松木）→ **取回随身再 equip**（锻造产物落仓库且带实例后缀 `~inXXXX` 且 `equip` 只认精确 key）→ `{c:'equip',itemId:'真实key'}`。

**坑**：① 判断材料够不够用 `count()`（含仓库），别用 `bagQty()`（只算随身）；② 锻造产物带实例后缀，必须按前缀动态匹配真实 key；③ `equip` 前要 `withdrawNeed` 把装备从仓库取到随身，否则报「请先将装备取到储物袋」。

工具强化性价比低（每级仅 +1% 采集速度 `toolPerLevel=.01`），且需熔淬火砂（铜5+锡5）、强化技艺当前 0 级凝气期上限 +5，暂不作为优先项。砂/料配方：淬火砂 `smelt_quench_sand`，精钢砂 `smelt_steel_sand`（铁4+铜3+锡3，需锻造15级），玄晶砂需锻造30级。

## 九、每日循环审查与修复（第 53 轮）

审查全部任务脚本与控制台 10 个卡片，确认支持每日正常循环，查出并修复 3 个问题：

### 修复 1：auto_hunt.js 战斗周常地域映射（原错 3 个）
地域怪分布来自 `island-chores-DTS3amrE.js` 实测，五行周常 workId → 地域狩猎工作映射：

| 周常 | 地域工作 | 领地 | 地域怪 |
|---|---|---|---|
| `fight_earth` | `hunt_t_mud_valley` | `t_mud_valley` | 南郊泥谷 earth×6（另有 t_meadow_west earth×2）|
| `fight_wood` | `hunt_t_forest_edge` | `t_forest_edge` | 西林边缘 wood×5 |
| `fight_fire` | `hunt_t_ember_slope` | `t_ember_slope` | 南郊赤坡 fire×6（另有 t_red_hills fight_fire_3）|
| `fight_metal` | `hunt_t_stone_edge` | `t_stone_edge` | 西南石原 metal×6 |
| `fight_water` | `hunt_t_lake_south` | `t_lake_south` | 月泉湖南岸 water×3 |

原错误映射：`fight_fire→t_canyon`（只有 stone_beetle，无火怪）、`fight_metal→t_meadow_west`（实为 earth×2）、`fight_water→t_meadow_east`（只有 hare/snake）。当前周常是 earth 故未暴露，换成其他元素才触发。现已与 `daily_auto.js` 的 COMBAT_REGION 完全对齐。

### 修复 2：auto_hunt.js 监控循环死代码
`start` 下发后原代码无条件 `cli.close()`，而 `close()` 内含 `process.exit(0)`（300ms 后触发），导致 58–74 行的击杀监控永远执行不到。已重写为**持久单连接轮询**：不重连、不中途 close，达标或被顶下线才退。`--probe` 模式仍只下发即退（服务端会继续跑，合法）。

### 修复 3：被顶下线检测下沉到 game_client.js
原来只有 `auto_loot.js` 自己包装 `replaced` 检测，其它脚本读 `cli._replaced` 永远 false。现 `game_client.js` 在 `case 'error'` 里统一识别 `replaced|别处登录` 并置 `this._replaced=true`，所有监控脚本共用。

### 每日循环建议顺序
`首领讨伐/回城打坐`（各一次）→ `丹药晋阶闭环`（额度吃满）→ `每日日常一键`（领奖/精通/周常/吐纳）→ `自动狩猎`（战斗周常未满时）→ `无限吐纳挂机` 收尾。

## 十、控制台交互修复（第 55 轮）

### 首领讨伐/回城打坐可关闭
- 之前开启后卡片变灰禁用、关不掉。现 JOBS 加 `offCmd`：已开启时状态旁显示「关闭」按钮。
- 首领关闭：`node auto_boss_call.js --mode=off`（协议本就支持 `boss_call call:'off'`）；回城打坐：`switch_rest.js` 加 `--on/--off`（默认 --on），协议 `rest_at_home on:boolean` 已验证合法。
- 前端 `run(id,dry,off)` + `/api/start` 的 `off=1` 选择备用命令；执行后 `refreshOverview()` 自动刷新卡片。

### 自动捡遗物改为「捡完即退」
- 之前无参默认常驻守护，占住控制台 `current` 槽，导致其它任务全被「已有任务在运行」挡住。
- 现默认 `node auto_loot.js` = 连服捡完当前遗落物就退出，退出后控制台立刻空闲可跑别的；想常驻守护显式加 `--watch`；`--dry` 仍是不连服演示。
- `replaced` 检测已下沉到 `game_client.js`，所有脚本共用。

## 十一、对齐游戏原生「全自动」，避免重复造轮子（本轮）

探查主包 `index-iA9QraQh.js` 里的原生按钮逻辑，发现几处我原先手写的东西游戏自带：

### 1. `{c:'warehouse'}` = 原生「前往仓库柜台」（关键）
- 委托「去上交」按钮原文 @main:1421450：`if(C&&!r.task) town_deliver(...); else (await task({c:'warehouse'}))?.ok && 上交`。
- 实测：发 `{c:'warehouse'}` 后服务端**同步**把角色送到柜台 (525,511)，回执返回即到位，**不占用工作位**，紧跟 `withdraw`/`deposit`/`town_deliver` 都能立即成功。
- 原 `gotoWarehouse()` 手算 spawn+13/spawn-1 + `move travel:true` + 轮询 motion，慢且易超时。现 `game_client.js` 与 `auto_pill.js` 两处 `gotoWarehouse()` 都改为**先发 warehouse，失败才回退老办法**。`auto_orders.js`/`auto_bounty.js` 等调用方自动受益。

### 2. 原生自动化确已存在，不必自写轮询
- **猎令/历练自动入账**：「完成即自动入账，仓库满时先留着待领」——进度由服务端推包累加，`auto_bounty.js` 只需狩猎，不用手动结算进度；`daily_auto.js` 的 `quest_claim`/`bounty_claim` 仅补领「仓库满暂存」的漏网之鱼。
- **百艺自动领料加工回仓**：选配方后自动到仓库领料→工作台加工→成品回仓→继续补料，完成或缺料才停——印证 `start` 工作天然自动领料/回仓，脚本不必预先 withdraw 原料。
- **一键排进日程**：只排非狩猎历练，`queueSlots=1` 串行自动接续——`daily_auto.js` 阶段4已对齐。
- **委托上交**：仓库备齐后点「去上交」= warehouse + town_deliver，`auto_orders.js` 已按此链路。
- 其余原生开关（自动修理/自动防治/自动讨伐首领/回城打坐/回城补满）本就是纯服务端 flag，脚本只发一次开关命令，无重复轮子。

### 3. 未改的原生开关（保持现状即可）
`auto_repair`/`auto_ward`/`boss_call`/`rest_at_home` 都是发一次即持久生效，`boss` 卡与 `rest` 卡已提供开启/关闭按钮，无需脚本常驻守护。

