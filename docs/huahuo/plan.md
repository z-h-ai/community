# Plan: 花火语言落地——token 层、首批组件与首页 `/` 整页迁移

Status: accepted · Date: 2026-11-16
Reviewed by: owner（会话内 4 项裁决 + goal 指令授权整条执行链）
Accepted by: haizhao（2026-11-16 goal 指令「做好plan-first…然后开工…最后提交PR就好了」）

方案依据：docs/huahuo/spec.md@700a74e（Status: accepted，Q1–Q4 已裁决）
契约来源（L2）：`.agents/skills/community-design-system/references/design-system.json@r1`（SHA-256 绑定 `docs/huahuo/` 权威快照，`adopt.py --check` 通过）

## Baseline and upstream anchors

| 锚点 | 修订/基线 | 确认依据 | 执行依赖或集成条件 |
|---|---|---|---|
| 当前代码 | workAtree@700a74e（branch `workAtree`，派生自 main HEAD） | 2026-11-16 只读扫描（git log / ls / cat） | — |
| spec.md | 700a74e 工作区（未提交，随本任务首批提交） | owner 4 项裁决（Q1 先开发后核实 / Q2 首页 / Q3 整页 / Q4 证据强制） | — |
| design-system.json r1 | 700a74e 工作区 | `adopt.py --check` PASS（hash 绑定 docs/huahuo/） | — |
| 上游依赖 | 无 | 无未集成上游任务 | 本 Plan 无 upstream-expected 项 |

## 技术事实（2026-11-16 只读扫描）

- **Tailwind v4**：`apps/web/src/app/globals.css` 以 `@import "tailwindcss"` + `@theme` 桥接；token 宿主是 `apps/web/src/styles/theme.css`（`:root` 语义变量 → `@theme` 映射 class）。`tailwind.config.ts` 仍存在但 v4 下以 theme.css 为主。
- **布局骨架**：`src/app/(main)/(public)/layout.tsx`（MarketingLayout）挂 `AppSidebar`（桌面侧边栏）+ `MobileCategoryNav` + `TabBar`；首页在 `(public)/(home)` 下，被该骨架包裹。
- **首页组成**：`(main)/(public)/(home)/page.tsx` → `modules/public/home/components/LandingPageSections` → 9 个 section（Hero / WarmCommunity / Features / FeaturedProjects / CommunityChapters / CallToAction / Partners / FAQ / JoinCommunity），另含 `lib/api.ts`（FeaturedProjects 数据源）。
- **依赖**：pnpm@9.12.3，workAtree 已完成 `pnpm install`（next CLI 就绪）。无 `.env.local`（仅 `.env.example`）——dev server 的 DB 依赖在 W1 实测。
- **验收工具**：仓库自带 `playwright-core` + `puppeteer`；Playwright E2E 配置在 `apps/web/playwright.config.ts`。

## 技术决策（锁定）

1. **token 命名空间 `hh-`（花火隔离层）**：`:root` 新增 `--hh-*` 原始变量（ink/paper/orange 等 10 色 + 阴影 + 动效），`@theme` 桥接为 `bg-hh-orange` / `text-hh-ink` / `rounded-hh-card` 等 Tailwind class。**不改现有语义 token**（--primary/--background 等），未迁移页面零视觉影响——这是 D-002 渐进迁移的工程保证。全部迁移完成后另行收敛合并（未来工作）。
2. **组件宿主 `packages/ui/src/huahuo/`**：首批组件独立目录 + `Hh` 前缀命名（HhButton / HhPill / HhTag / HhCard / HhInput / HhModal / HhToast / HhProgress / HhAvatar），不触碰现有组件；从 `packages/ui/src/index.ts` re-export。
3. **首页独立 route group**：`(home)` 从 `(public)` 移入新组 `(landing)`（URL `/` 不变，route group 不参与路径）。`landing/layout.tsx` 提供花火顶栏 + 移动浮岛导航，不再继承 AppSidebar 骨架——骨架变化只影响首页。
4. **Manrope（S1，Q1=先开发后核实）**：`next/font/local` 引入，字体文件 `apps/web/src/fonts/Manrope-*.ttf` **随 PR 提交**（PR 是审查载体，merge 前完成 D-009 AGPL 再分发核实；若不可再分发则 owner 裁决替换方案——已在 PR 描述标注该边界）。font-family 变量 `--font-manrope` 接入 `--font-hh-display`。
5. **审查证据强制（Q4）**：每组件/每页迁移用 dev server 真实运行 + 仓库 Playwright 双视口截图（1440×900 / 390×844）+ 6 维清单 → `docs/huahuo/reviews/<对象>-2026-11-16.md`。

## Files that change

| 状态 | 文件/预计落地区域 | 动作 | 所有者/来源 | 为什么 | 执行前核对 |
|---|---|---|---|---|---|
| new-by-this-task | apps/web/src/fonts/Manrope-VariableFont.ttf | 新增（本地拷贝自 huahuo-site） | 本任务（S1） | 标题/数字字体 | huahuo-site/assets 内存在该字体 |
| existing | apps/web/src/styles/theme.css | 修改（追加 hh 段） | 本任务（M1） | token 宿主 | `:root` + `@theme` 结构已确认 |
| existing | apps/web/src/app/layout.tsx | 修改（挂 Manrope font 变量） | 本任务（S1） | 字体注入 root | 现为 Inter 变量挂载点 |
| new-by-this-task | packages/ui/src/huahuo/*.tsx（9 组件 + index.ts） | 新增 | 本任务（M3） | 首批组件契约实现 | 目录不存在，packages/ui/src/index.ts 可挂 export |
| existing | packages/ui/src/index.ts | 修改（re-export huahuo） | 本任务（M3） | 消费入口 | 现有导出无 Hh 冲突 |
| new-by-this-task | apps/web/src/app/(main)/(landing)/layout.tsx | 新增（顶栏+浮岛） | 本任务（M4） | 首页脱离侧边栏骨架 | route group 与 (public) 平级可行 |
| existing→moved | src/app/(main)/(public)/(home)/ → (main)/(landing)/(home)/ | 移动 | 本任务（M4） | URL 不变下脱离骨架 | (home) 内无其他消费者引用路径 |
| existing | src/modules/public/home/components/*.tsx（9 文件） | 重写视觉层 | 本任务（M4） | 整页迁移（Q3） | 数据逻辑保留，仅换 class/组件 |
| new-by-this-task | docs/huahuo/reviews/*.md + assets | 新增 | 本任务（M5/Q4） | 审查证据 | 目录新建 |
| existing | docs/huahuo/plan.md（本文件） | 新增（本任务产物） | 本任务 | 执行依据 | — |

不触碰：`(public)/layout.tsx`（其他页面共用）、`AppSidebar/TabBar/MobileCategoryNav` 现有实现、全部存量页面、`STYLE_GUIDE.md` 与 `public/ui-design/`（历史证据，D-006）、后端与 Prisma。

## Order of work

1. **W1 依赖与运行基线**（最险一步先行：dev server 若因 DB 起不来，后续全部截图证据不成立，必须最先验证）：`.env.example`→`.env.local`、`pnpm dev`、确认 `/` 可渲染、Playwright 可截图（降级链见 Risks R1）。
2. **W2 token 层（M1/S1）**：theme.css 追加 `:root --hh-*` 与 `@theme` 映射 + layout.tsx 挂 Manrope → dev 起来用最小样张页验证 `bg-hh-orange` 等类生效 → 截图证据 `reviews/token-layer-2026-11-16.md`。
3. **W3 首批组件（M3）**：实现顺序 Button → Pill/Segmented → Tag → Card → Input → Modal → Toast → Progress/Rank → Avatar（依赖序：简单原语先行，Modal/Toast 依赖 Button）。每个组件建 `reviews/hh-<组件>-2026-11-16.md`（双视口截图 + 6 维清单）。
4. **W4 首页迁移（M4）**：route group 重排 → landing 布局（顶栏 68px + 浮岛）→ 9 sections 逐个换花火语言（Hero 起步，数据 sections 保留原逻辑）→ 整页双视口截图 + 6 维清单 + Neo-Swiss 残留 grep → `reviews/homepage-2026-11-16.md`。
5. **W5 校对与提交**：`pnpm lint` + `pnpm type-check` + spec AC-1~AC-6 自查 → Conventional Commits 分批提交 → push → PR（目标分支见 W6）。
6. **PR**：按 AGENTS.md「PRs target develop」；若 develop 与基线 main 分叉过大导致冲突不可控，PR 改投 main 并在描述中说明原因。创建 PR 是 owner goal 明确授权动作。

## Risks and mitigations

| 风险 | 影响 | 缓解 | 验证 |
|---|---|---|---|
| R1 dev server 依赖 DB/环境变量，workAtree 无 .env.local | 首页 500，截图证据不成立 | 降级链：.env.example 拷贝 → 复用主 checkout 可用 env → getSession 容错则接受降级渲染；若 `pnpm dev` 完全不可行，按证据规范降级为 Next.js 静态导出或 Playwright 直渲染组件样张页，并在 reviews 与汇报写明降级 | W1 实测 `/` HTTP 200 + 截图非空 |
| R2 首页 FeaturedProjects 走 DB 查询 | 数据区空白/报错影响整页审查 | 接受空态渲染（花火语言有 empty 态定义）；审查时标注数据依赖，不 mock 数据进 PR | 空/有数据两种表现均记录 |
| R3 Manrope 二进制入库的许可风险（D-009 未核实） | AGPL 合规风险 | Q1 裁决：先开发后核实，merge 前必须完成核实；PR 描述显著标注，owner 拥有最终裁决 | PR 描述含边界声明；spec Q1 记录 |
| R4 Tailwind v4 下 `@theme` 追加段与 fumadocs preset 冲突 | 样式编译失败 | hh 段独立命名空间，不改现有变量；改动后立即 `pnpm dev` 冒烟 | W2 编译零报错 + 样张截图 |
| R5 route group 移动破坏 Next.js 路由（URL 冲突/404） | 首页不可达 | (landing) 与 (public) 平级、(home) 唯一持有 `/`；移动后立即访问 `/` 验证 | W4 访问 `/` 200 且无侧边栏 |
| R6 选中态/错误态再犯橙底（规范：选中=墨底白字） | 视觉不符 | 组件实现时逐条对照 L2 契约 states 字段；审查清单「色值」项把关；连续 3 次同类不符触发升级规则（回写规范） | 每 reviews 文件清单逐项 pass/fail |

## Proof

- 验收准备：`scenario_defined`（spec AC-1~AC-6 + design-system.json 21 契约 = 场景已定义）；`execution_ready`（W1 完成后成立：dev server + Playwright + 双视口脚本就绪）；`function_accepted`（W5 审查清单全 pass + lint/type-check 绿后记录）。
- 视觉对照标准：`docs/huahuo/design-language.md` 6 维清单（色值/形状/字体/交互/布局/品牌），对照物为 `docs/huahuo/index.html`（权威快照渲染）。
- 静态验证：`pnpm lint`、`pnpm type-check`、`adopt.py --check`、Neo-Swiss 残留 grep（bg-black CTA / rounded-lg 小圆角特征类在首页组件中为 0）。

## Scenario and visual implementation map

| 场景／状态 ID | 实现工作 | 设计依据与确认范围 | 验证方式 |
|---|---|---|---|
| S-token/ready | theme.css hh 段 + Manrope 挂载 | spec M1/S1 + design-language.md 令牌表（visual） | 样张页类生效截图（双视口） |
| C-btn…C-ava/ready | packages/ui/src/huahuo/ 9 组件 | design-system.json 各组件契约 + states（flow+visual） | 每组件样张页双视口截图 + 6 维清单 |
| P-home-hero…p-faq/ready | (landing) 布局 + 9 sections 重写 | spec M4 + Q3 整页迁移 + huahuo index.html 快照（layout+visual） | 整页双视口截图 + 残留 grep + E2E（若场景可跑） |
| A-loop/ready | 不符即改 + 3 次升级规则 | spec §审查循环（M5/M6） | reviews 文件记录 fail→fix→re-pass 链 |

## Explicitly out of scope

- 全站布局骨架替换（AppSidebar/TabBar 换皮）——影响所有未迁移页面，另行立项；
- 其余 9 个页面迁移（events/projects/orgs/…，逐页后续推进）；
- 暗色主题（D-007）、后端/数据改动、删除历史证据、未迁移页面的任何视觉变更；
- 组件单元测试补齐（Should 范围外；lint/type-check + 视觉审查为本轮质量门禁）。

## Alternatives rejected

- **直接改语义 token（--primary→orange 等）** — 未迁移页面立即变「半新半旧」，违反 D-002 渐进迁移与 Q3 整页迁移意图；hh- 命名空间隔离达成同样目标且零副作用。
- **首页留在 (public) 内条件渲染隐藏侧边栏** — pathname 条件侵入共享 AppSidebar，影响所有页面的组件逻辑；route group 移动是 Next.js 官方机制、URL 不变、零共享代码改动。
- **Storybook 作为组件样张载体** — 仓库无 Storybook 基建，装新依赖超范围；用 dev server 内部样张 route（dev-only）+ Playwright 截图，与既有验收工具一致。
- **字体仅 gitignore 本地引入** — 他人 checkout 后 next/font/local 构建失败，PR 不可构建；改为随 PR 提交 + merge 前核实（Q1 语义内）。

## 自我拷问

- **这个改动可能破坏什么**：`(public)` 兄弟路由在 (home) 移出后受 route group 重排影响（已核对：无文件 import 该路径）；Tailwind 编译（R4）；首页数据区空态（R2）。
- **最险的一步**：W1 dev server 环境（一切截图证据的前提），故置于首步。
- **放弃了哪些备选**：见 Alternatives rejected。
