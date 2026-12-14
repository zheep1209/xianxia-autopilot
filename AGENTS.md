# 本项目的硬规矩（agent 每次开工前必读）

> 这个项目的代码全部由 agent 产出，人类不参与编码。
> 所以规矩不是给人看的，是给你（agent）看的：**你负责让人类始终能看懂、能回滚、能验证。**

## 一、改代码前必须做

1. 先跑 `cd auto-tools && node _check.js`，确认当前是绿的。**红的先修，不要叠加新功能。**
2. 先读要改的那个文件，不要凭印象改，不要凭"上次我记得是这样"改。
3. **查副本**：这段逻辑是否已经存在第二份？
   已知的重复点（改一处必须同时改另一处，并在回复里明确说出改了两处）：
   - `GameClient` / `encodeFrame`：`game_client.js` 与 `auto_pill.js`(145-413 行) 各一份
   - 地域→狩猎工作映射：`auto_hunt.js` 的 `COMBAT_REGION` 与 `daily_auto.js:420` 各一份
   - 游戏日公式 `DAY_MS / EE / gameDay`：`auto_orders.js`、`auto_pill.js`、`auto_bounty.js`、`status_snapshot.js`、`auto_baiyi.js` 各一份
   - 领地五行属性表：`auto_bounty.js` 的 `T`、`auto_hunt.js`、`daily_auto.js`
4. 涉及协议的改动（`hello` 的 `v`、命令名、帧类型）必须全仓搜索确认没有遗漏副本。

## 二、不许做的事

- 不许"顺手优化" `auto_pill.js` 里自带的 `GameClient`（145-413 行）。功能正常就别动。要合并必须先说明方案、等人类明确同意。
- 不许在 `auto-tools` 根目录新建临时脚本。一次性探索脚本一律放 `auto-tools/_scratch/`。
- **不许删除任何文件。** 要废弃就在文件头第一行加
  `// [已废弃] 原因：xxx　替代者：xxx.js　废弃日期：yyyy-mm-dd`
- 不许读写/提交 `full_cred.json`、`guest_cred.json`、`login_full.js`、`full_capture.json`、`ws_capture.json`。这些已在 `.gitignore` 里，也不许把它们的内容复制到别的文件。
- 不许改游戏打包产物（`index-*.js`、`island-*.js` 等），那是逆向素材，只读。
- 不许在没有人类确认的情况下执行真跑（带写命令）的脚本。预演一律加 `--dry`。

## 三、每次改完必须做

1. 跑 `node _check.js`，**把完整输出原样贴出来**，不要只说"检查通过"。
2. 用三句话汇报：
   - 改了哪个文件（给出行号范围）
   - 为什么改
   - 有没有第二副本需要同步改（有就说改了哪两处）
3. **给出验证方式**：一条命令 + 看到什么算成功 + 看到什么算失败。
   人类不会读你的代码，只会照这条命令验。

## 四、回答格式

先说结论（改了什么 / 现在什么状态），再说原因，最后说怎么验证。
不要写长篇背景解释，不要复述题目，不要罗列你考虑过的所有方案。
人类要的是"我现在该做什么"，不是"你都想了些什么"。

## 五、已知的合法但丑陋之处（不要试图修）

这些是历史遗留，功能正常，**人类明确决定先不动**：

| 位置 | 状况 | 决定 |
|---|---|---|
| `auto_pill.js` 145-413 行 | 自带 248 行 GameClient，与 `game_client.js` 重复 | 保留。等真出问题再合并 |
| `recipe_table.js` | 旧版反推引擎，已被 `material_engine.js` 取代，无人调用 | 保留标记，不删 |
| `full_probe_raw.js` | 仍发 `hello v66`（现网是 v67），不在任何入口中 | 保留标记，不删 |
| `auto-tools` 下 102 个 `probe_*`/`dump_*`/`_*` | 一次性历史脚本 | 归档区，除非人类要求整理否则不碰 |

## 六、项目的最小认知地图

```
game_client.js     ← 18 处引用的地基。协议/连接/存档全在这。动它要格外小心。
launcher.js        ← 控制台。加新任务改这里的 JOBS 数组（18 张卡片 = 18 条命令）。
daily_auto.js      ← 日常总控，同时被 auto_weekly.js 复用为模块。
material_engine.js ← 材料反推引擎，采集/制作全靠它。
run_chain.js       ← 一键链，调整执行顺序改这里。
其余 auto_*.js     ← 一次跑一件事的小脚本，互相不依赖。
```

分层是单向的：`game_client`（传输）→ `status_snapshot / live_focus / show_progress`（只读状态）
→ `material_engine / item_lookup`（领域算法）→ `auto_*.js / daily_auto.js`（任务）
→ `run_chain.js / launcher.js`（编排与界面）。

**不要为了"更标准"而打破这个方向。** 现状已经是健康的。
