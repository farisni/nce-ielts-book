<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# 项目设计风格

Flat UI / Minimalist SaaS — 扁平无渐变，靠间距层级区分内容。

参考审美：
- **Stripe / Vercel aesthetic** — 大量留白、微妙 border 分隔、低饱和度主题色
- **Linear / Notion style** — 极简企业级工具风

具体原则：
- 不用渐变、不用大阴影（卡片无 shadow 或极淡）
- 分隔靠 border（dashed / subtle solid）而不是色块
- 颜色使用 zinc/slate 中性色系，主题色低饱和度
- 字体：中文 霞鹜文楷（weikai），英文保持系统默认
- 列表条目保持呼吸感和留白：`space-y-3`、`leading-relaxed` 起步，避免拥挤

## 草图评估模式
- 「去掉虚线」/「去掉草图」：移除所有虚线边框（`border-dashed` + `border-border`），看无边框效果
- 「还原虚线」/「还原草图」：`git checkout bb685c5 -- <files>` 恢复 15 个文件的虚线边框
## 技术栈
- **框架**: Next.js 16.2.9 (App Router) + Turbopack
- **样式**: Tailwind CSS + shadcn/ui
- **端口**: 3006（强制 -p 3006，绝不碰 3000）

## 依赖安装
- 必须用 `npm ci --legacy-peer-deps`（lock 里 peer 依赖有冲突，裸 `npm install` 会 ERESOLVE 报错）
- 项目里遗留了 `.pnpm-store`，但实际用的是 npm，不要混用 pnpm
- 出现过 `node_modules` 被装残的情况（`jiti` 缺 `dist/`、`lightningcss-darwin-arm64` 缺 `.node` 二进制），表现为启动后 CSS 编译报 `Cannot find module '../dist/jiti.cjs'`。修法就是重装依赖 + `rm -rf .next`

## 局域网访问（手机/其它设备调试）
- Next 16 默认拦截跨源 dev 资源（chunk / HMR / 字体），所以用 `http://<局域网IP>:3006` 打开会白屏但导航栏正常、控制台报 `Blocked cross-origin request to Next.js dev resource`
- 已在 `next.config.ts` 用 `allowedDevOrigins` 自动放行本机所有非回环 IPv4；需要额外域名时用 `ALLOWED_DEV_ORIGINS="a.com,b.com" npm run dev`
- 若白屏：先看 chunk 是否 403 → `curl -o /dev/null -w "%{http_code}" -H "Origin: http://<IP>:3006" http://localhost:3006/_next/static/chunks/main-app.js`，200 才正常

## Turbopack 编译死循环处理
- **现象**：`next-server` CPU 持续 300%+ 不回落，修改 `globals.css` 后触发
- **原因**：`.next` 缓存损坏导致增量编译陷入循环
- **解决**：`rm -rf .next && npm run dev` 清除缓存重启

## 项目 Skill

本项目包含项目级 skill，Codex 应在处理相关任务时主动读取对应的 SKILL.md：

- `.github/skills/nce-scraper/SKILL.md` — NCE 课文抓取与安全合并。触发：爬取 ncego.com、更新课文注释、合并 paragraphs 数据。工作流：`scrape_ncego.py` → `merge_paragraphs.py`，自动保留已有译文。
