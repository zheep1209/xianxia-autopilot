# 修仙页游自动化工具（xxidle.com）

一套跑在本地 Node.js 上的页游自动化脚本 + 网页控制台，覆盖日常历练、周常、委托、丹药晋阶、百艺、狩猎、吐纳、驿台点亮等玩法。

- 无第三方依赖：只要 Node.js（建议 v18+，实测 v24）和本机浏览器
- 所有脚本默认提供 `--dry` 预演，只打印决策、不下发写命令
- 网页控制台：`http://127.0.0.1:9876`，卡片式点按钮跑任务、看实时日志与状态面板

![控制台截图](docs/assets/console-dark.png)

## 快速开始

```powershell
# 1. 克隆仓库
git clone <你的仓库地址> 开源免费修仙游戏
cd 开源免费修仙游戏

# 2. 自检（只做静态检查，不连服务器、不改文件）
cd auto-tools
node _check.js

# 3. 准备凭据（不会进仓库，见“凭据说明”）
#    在 auto-tools 下放 full_cred.json，结构见 auto-tools/full_cred.example.json

# 4. 启动网页控制台
双击 auto-tools\启动控制台.bat
# 或命令行：node auto-tools/launcher.js
```

打开 `http://127.0.0.1:9876`，点卡片上的「执行」即可；卡片上带「预演」的可以先空跑确认。

## 运行前置

- Node.js 18+，无需 `npm install`（全部只用 Node 内置模块）
- 本地放置凭据文件 `auto-tools/full_cred.json`（已被 `.gitignore` 排除，绝不进版本库）：
  ```json
  {
    "username": "<你的账号>",
    "device": "<设备 ID>",
    "token": "<登录 token>",
    "account": { "id": 0, "name": "<账号名>" }
  }
  ```
  `token` 也可用 `"resp": "{\"token\":\"...\"}"` 形式；`device` 必须与申请 token 时一致。
- 当前游戏协议版本 `hello v67`，写死在 `auto-tools/game_client.js` 与 `auto-tools/auto_pill.js`
- 游戏服务端地址与 TLS 细节写在 `auto-tools/game_client.js` 顶部（`HOST` / `PORT` / `PATH`），换服只改这一处（另一副本在 `auto_pill.js`）
- 同一账号运行脚本时不要同时打开网页版游戏，否则互相顶下线（`code=replaced`）

## 目录结构

```
.
├── auto-tools/                 # 全部业务代码（入口都在这）
│   ├── game_client.js          # 协议/连接/存档地基（19 处引用）
│   ├── launcher.js             # 网页控制台，JOBS 数组就是任务卡片表
│   ├── daily_auto.js           # 日常总控（也被 auto_weekly.js 复用为模块）
│   ├── material_engine.js      # 材料反推引擎（采集/制作/合成树）
│   ├── auto_*.js               # 一次跑一件事的任务脚本
│   ├── run_chain.js            # 一键链编排
│   ├── _check.js               # 静态体检（语法/require/常量一致性）
│   ├── _theme/                 # 控制台主题（CSS + 本地字体）
│   ├── _scratch/               # 一次性探针/历史脚本归档（不是业务代码）
│   │   └── root-probes/        # 原仓库根目录的一次性脚本
│   └── *_data.json / *_names.json / town-view.json  # 离线数据表
├── codex/                      # 游戏图鉴/成长路线资料（game-codex.json、game-plan.md）
├── docs/                       # 使用说明、接手手册、截图
├── AGENTS.md                   # 给 AI agent 的项目硬规矩（改代码前必读）
├── .github/workflows/check.yml # CI：push/PR 自动跑 _check.js
└── .gitignore                  # 排除凭据、逆向素材、运行日志
```

## 文档

| 文档 | 内容 |
|---|---|
| [docs/使用说明.md](docs/使用说明.md) | 网页控制台按钮对照、命令行速查、每日标准流程、常见问题 |
| [docs/接手手册.md](docs/接手手册.md) | 不读代码也能管住这个项目：git 回滚、体检、给 agent 立规矩 |
| [auto-tools/README.md](auto-tools/README.md) | 协议逆向资料：命令表、存档字段、各脚本能力与踩过的坑 |
| [AGENTS.md](AGENTS.md) | AI agent 改代码的硬规矩（改前体检、副本检查、不许删文件等） |
| [codex/game-plan.md](codex/game-plan.md) | 分阶段成长路线图与图鉴索引 |

## 验证

```powershell
cd auto-tools
node _check.js            # 全量报告
node _check.js --brief    # 只看结论
```

成功：输出 `【必须处理】无。语法全过，require 全在，关键常量一致。` 且退出码为 0。
失败：列出语法错误 / 缺失 require / 常量不一致，退出码为 1。

## 凭据与素材说明

- **不进仓库**：`full_cred.json`、`guest_cred.json`、`login_full.js`、`full_capture.json`、`ws_capture.json`、`server_pid.txt`、`_logs/` 都在 `.gitignore` 中；仓库里只有示例文件 `auto-tools/full_cred.example.json`。
- **不进仓库**：游戏打包产物（`index-*.js`、`island-*.js` 等，每个 1–3 MB）是逆向素材，需要时用 `auto-tools/_scratch/root-probes/fetch_new_bundles.js` 从线上重新抓。
- **个人环境路径**：探针归档里原本写死的本机绝对路径已统一替换为 `__dirname` 相对路径，克隆到任何目录都能找到同仓文件。

## 许可

本项目仅供学习与个人本机研究使用，未附带开源许可证。
