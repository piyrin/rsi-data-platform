# RSI Data 前端 · Dr.Spider 自底向上原子编排工作台（路线 A）

课程前端工作台提供 **路线 A（自底向上原子与演化复合流）** 的可视化交互、在线 JSON 编排同步与实时调试能力，并保留任务 2 固定流程作为历史参照。所有主线 Skill 均在课程 Spring Boot 后端的真实 `FlowEngine` 中以 `addFlow` 动态注册与执行，不向模型注入人工画布先验。

## 本次改动（Task 3 主线对齐）

- **默认路线 A 工作台**：默认进入 `路线 A · 原子与演化复合流` 模式（`fixed_ref` 仅作历史参照）。
- **5 套对齐演化预设（`public/route-a-flows/`）**：
  - `g4-semantic-loop`：`G4 · 13 原子双轮取证+语义对齐流`（`72.92%`）
  - `g3-evolved`：`G3 · 扩大演化最优复合流`（`AUTO_FLOW_G3_P2`）
  - `g1-grounded`：`G1 · 先导演化分支流`（`AUTO_FLOW_G1_P1`）
  - `g0-minimal`：`G0 · 最小原子基线流`（`AUTO_FLOW_G0`）
  - `g2-verified-loop`：`G2 · Schema Linking + 自检修复循环`
- **真实目录拉取与任意样本调试**：支持通过 `AUTO_RETRIEVE` 实时拉取引擎注册的 `@course/ATOM_*` 与 `@course/AUTO_SUB_*` 目录；支持在 10 个代表题目（`pre`/`post`）与 Dr.Spider 全量 **30,538** 侧样本 ID 中任意加载运行。
- **在线 JSON 编辑器与画布双向同步**：支持展开查看、修改 `sub_flows` / `flow` JSON，点击「应用 JSON 并同步画布」后实时渲染节点与条件路由，再通过后端 `addFlow` 注册执行。
- **支持 `127.0.0.1` 与 `localhost` 双域热更新**：`next.config.ts` 已配置 `allowedDevOrigins: ['127.0.0.1', 'localhost']` 与 `proxyTimeout: 600000`。

## 启动与使用

1. 将课程提供的 `rsi-flow-visual` 放到前端仓库同级目录，使 `../rsi-flow-visual/dist/index.js` 可访问。
2. 按后端仓库 [README.md](https://github.com/piyrin/rsi-data-spring-boot/tree/task3) 启动 `task3` 分支后端（默认监听 `127.0.0.1:30845`）。
3. 在本仓库根目录运行：

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

打开 [http://127.0.0.1:3000/?case=case3](http://127.0.0.1:3000/?case=case3)（或 `localhost:3000/?case=case3`），即可拉取原子目录、切换 `G0`–`G4` 预设、编辑 JSON 并运行观察执行路径与查询结果。

- [任务 3 路线 A 正式实验报告](https://github.com/piyrin/dr-spider-baseline/blob/main/reports/%E4%BB%BB%E5%8A%A13%E8%B7%AF%E7%BA%BF%E8%87%AA%E5%BA%95%E5%90%91%E4%B8%8A%E6%BC%94%E5%8C%96%E7%BC%96%E6%8E%92%E5%AE%9E%E9%AA%8C%E6%8A%A5%E5%91%8A.md) · [路线 A 端到端联调截图](https://github.com/piyrin/dr-spider-baseline/blob/main/results/route-a/browser-e2e/route-a-127-json-editor.png) · [课程后端 `task3`](https://github.com/piyrin/rsi-data-spring-boot/tree/task3)
