# RSI Data 前端 · Dr.Spider 十题验收

课程首页的十题入口读取 `public/task2-cases/` 中的画布和题面。选择 `case1` 至 `case10`、`pre` 或 `post`，再从课程「运行」接口提交。页面显示最终 SQL、SQLite 返回行和评分。

使用课程提供的同级 `rsi-flow-visual` 和配套 `dist`，按课程方式启动后端。前端依赖和启动命令如下。

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

页面开发代理连接 Spring Boot 的 `30845` 端口。前端通过课程 `/api/engine/flow` 入口执行注册的后端编排。[十题验收页](http://127.0.0.1:3000/?case=case1) · [课程后端](https://github.com/piyrin/rsi-data-spring-boot) · [分析报告和复跑记录](https://github.com/piyrin/dr-spider-baseline#课程十题验收)

## 上游项目说明

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
