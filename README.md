# RSI Data 前端 · Dr.Spider 十题验收

课程首页提供 Dr.Spider 十道原题的验收入口。选择案例和题面后，点击「运行」提交给课程 Spring Boot 后端。页面显示生成的 SQL、SQLite 返回行和执行评分。

## 本次改动

- 首页增加 `case1` 至 `case10` 的入口，每题可切换扰动前（`pre`）和扰动后（`post`）题面。
- `public/task2-cases/` 保存十份人工调整后的 Visual 画布 JSON。
- 页面将当前画布和样本 ID 提交到 `/dataTesting-core/api/engine/flow`，由课程后端按案例流程 ID 执行。

## 启动与验收

将课程提供的 `rsi-flow-visual` 和配套 `dist` 放到前端仓库的同级目录，使 `../rsi-flow-visual/dist/index.js` 可访问。按课程后端的 README 启动 Spring Boot，开发代理默认连接 `127.0.0.1:30845`。[课程后端](https://github.com/piyrin/rsi-data-spring-boot)

在前端仓库根目录运行以下命令。

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

打开验收页，选择案例和题面后点击「运行」。结果区显示「与参考结果一致」即表示生成 SQL 的执行结果与参考 SQL 一致。本轮 Thinking `high` 实测扰动前后各通过 **10/10**。[十题验收页](http://127.0.0.1:3000/?case=case1) · [逐题运行证据](https://github.com/piyrin/dr-spider-baseline/tree/main/results/task2/submission/acceptance)
