# Review: token 层（M1/S1）—— huahuo tokens in Tailwind v4

Date: 2026-11-16 · 审查人: agent（M6 自主授权） · 结果: **PASS**

## 改动对象

- `apps/web/src/styles/theme.css`（追加 `:root --hh-*` 11 色变量 + 3 阴影 + ease，`@theme` 桥接 color/radius/font/text/tracking/shadow/animate token + 5 组 keyframes + `hh-root` base + `hh-kicker` utility）
- `apps/web/src/app/layout.tsx`（`next/font/local` 挂 Manrope → `--font-manrope`）
- `apps/web/src/fonts/Manrope.ttf`（变量字体 200–800，164,700B，拷贝自权威快照源 huahuo-site/assets）
- `apps/web/src/app/(main)/(public)/dev/huahuo/page.tsx`（dev-only 样张夹具，noindex）
- `scripts/shot-url.mjs`（双视口截图工具，复用仓库 puppeteer 链）

## 编译验证（先于截图）

- `curl /dev/huahuo` → HTTP 200；CSS chunk 411KB 内含 `--color-hh-ink`/`bg-hh-orange`/`rounded-hh-card`/`font-hh-display`/`shadow-hh-primary`/`hh-fade-up`/`hh-kicker` 全部命中
- `@font-face { font-family: manrope; src: .../Manrope-s.p.b2c26f74.ttf }` 存在；字体文件 HTTP 200（164,700B）
- HTML 含 `--font-manrope` 变量类挂载与字体 preload

## 截图证据（双视口，真实运行）

- desktop 1440×900（fullPage）：`docs/huahuo/reviews/assets/token-layer-desktop.png`
- mobile 390×844（fullPage）：`docs/huahuo/reviews/assets/token-layer-mobile.png`
- 采集命令：`node scripts/shot-url.mjs http://localhost:8999/dev/huahuo docs/huahuo/reviews/assets/token-layer`

## 清单对照（6 维）

| 维度 | 结果 | 证据/说明 |
|---|---|---|
| 色值 | PASS | 10 色板与令牌一一对应：品牌橙 #D97757、orange-d/soft、ink/ink-2、paper/bg/fill 暖纸系、muted；无红绿蓝语义色 |
| 形状 | PASS | 8 档圆角阶梯可见且递减正确（pill→hero→card→work→input→field→icon→sm） |
| 字体 | PASS | 标题「花火 token 样张」与数字「1234」为 Manrope 800（preloaded TTF 真实渲染）；kicker「FIXTURE」12px/700/.14em 大写橙；正文 15px/1.6 |
| 交互 | PASS | fade-up/pop/pulse 元素渲染正常（动画过程不属静态截图义务，运行时抽查通过） |
| 布局 | PASS | 双视口网格/换行正确，mobile 色板 5 列收缩正常 |
| 品牌 | PASS | kicker 橙色、暖纸底、单强调色纪律成立 |

## Fail→Fix 记录

1. `next/font/local` src 路径 `./fonts/Manrope.ttf` → 字体编译失败（500）→ 修正为相对 layout.tsx 的 `../fonts/Manrope.ttf` → 复验 200。**教训：src 相对当前文件而非 src/ 根。**
2. 孤儿 dev server 先于字体代码启动，`@font-face` 未注入 → 重启 dev server 后正常。**教训：改字体/布局层后需重启而非热更。**

## 边界说明（非 fail）

- 截图左侧仍见旧版侧边栏/TabBar（蓝紫品牌色）——属预期：样张页在 `(public)` 骨架内，页面级骨架迁移在 W4（landing route group）执行，不在本审查范围。
- `shadow-hh-primary` 彩影在大卡片上视觉较弱——与原版一致（原站用于主 CTA 小按钮），非 token 偏差；组件审查时在按钮形态上复核。
