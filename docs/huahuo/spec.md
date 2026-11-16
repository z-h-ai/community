# Spec: 花火设计语言迁移——Tailwind 基座、组件契约实现与视觉审查循环

需求来源：docs/huahuo/intent.md（owner 于 2026-11-16 会话中指示推进，视为接受）
Applied skills: supa-ai · spec-from-intent · design-system-adopt(r1) · get-design-md · Status: accepted · Date: 2026-11-16

## 先读这里：两分钟评审

- **目标**：让 community 的新 UI 全部说花火语言，且 agent 每次执行时都能按需读到规范、每次产出都能被审查纠偏。
- **代表场景（3）**：① 新建一个组件 → 从 AGENTS.md 入口逐层读到组件契约 → Tailwind 实现 → 截图对照清单审查 → 不符即改；② 迁移首页 `/` → 整页替换 Neo-Swiss → 逐项视觉审查 → 证据存档；③ 规范与实现冲突 → 自行判断修正，连续 3 次同类不符则回写规范而非硬改。
- **本轮变化**（新增决策）：确立「四层渐进披露」规范消费路径（L0→L3）与「审查-修正-升级」循环；确立 workAtree 为唯一迁移工作树。
- **继承方向**（intent 已确认）：替换 Neo-Swiss（D-001）、渐进迁移（D-002）、Tailwind-first（D-003）、断点映射 lg（D-004）、单强调色（D-005）。
- **待裁决**：4 项，见 Flagged concerns，裁决后才进 Plan。

## Problem restated

仓库现行 Neo-Swiss 与目标花火语言方向相反，新 UI 缺乏可自动消费的权威与纠偏机制。
Intent 要求三形态规范入仓（已完成：AGENTS.md 内联 / design-language.md / skill 机器契约）、
渐进迁移、在专用 worktree 开发。本 Spec 把「规范怎么被消费」「产出怎么被审查」「页面按什么
顺序迁」补成可规划粒度，并暴露必须由 owner 裁决的 4 个缺口。

## Requirements

**Must**

- M1 **Tailwind 主题基座**：在 `apps/web` 注入花火 token 层——颜色 10 项（orange/orange-d/orange-soft/ink/paper/bg/surface/fill/muted/line）、字体栈（Manrope+PingFang）、圆角阶梯 8 档（999/28/24/20/16/14/12/8px）、阴影 3 项（shadow/shadow-lg/primary 彩影）、动效（ease `cubic-bezier(.2,.8,.2,1)` + fadeUp/lift/pop/shimmer/pulse 词汇）。实现方式遵循 D-003：Tailwind theme extension 或 arbitrary values，具体形态 Plan 决定。
- M2 **渐进式披露绑定**（规范消费路径，执行时逐层展开、不一次性加载）：
  - L0 `AGENTS.md`/`CLAUDE.md` UI 段：常驻加载，核心令牌内联（已就位）——保证任何会话 0 成本知道「品牌橙、墨色选中、大圆角、800 字重」；
  - L1 `docs/huahuo/design-language.md`：任何 UI 任务开工时读（AGENTS.md 已指向）——完整令牌表、组件要点、历史证据边界；
  - L2 `.agents/skills/community-design-system/references/design-system.json`：写/改组件时按需查 21 项组件契约与 9 项决议；
  - L3 `docs/huahuo/` 权威快照（style.css + 5 页 HTML）：溯源、仲裁、对照原版视觉时读。
- M3 **核心组件契约实现**：按 L2 契约在 `packages/ui`（或 Plan 指定的宿主）实现第一批组件：Button（三型+sm+disabled）、Pill/Segmented（选中=墨底白字）、Tag（四态）、Card（默认/soft/dashed）、Input/Textarea/Field（focus 橙环、error 橙染）、Modal（桌面居中+移动底部抽屉）、Toast、Progress/Rank 条、Avatar/Stack。每组件带 hover/focus/active/disabled/loading/empty/error/selected 状态。
- M4 **页面迁移**：按 owner 确认的顺序逐页整页迁移（见 Q2/Q3），迁移 = 移除该页 Neo-Swiss 类、改用花火组件与 token、适配顶栏布局与移动浮岛导航。
- M5 **视觉审查循环**（每组件/每页强制，见 Design §审查循环）：真实运行截图 + 清单对照 + 不符即改 + 证据存档 `docs/huahuo/reviews/`。
- M6 **自主纠偏授权**：审查中发现与 design-language.md 不符的实现，agent 直接修改并复核截图，无需逐项请示（升级规则除外：见 §审查循环第 5 步）。
- M7 **worktree 纪律**：全部迁移开发在 `workAtree`（分支 `workAtree`）进行；主 checkout 不落迁移改动；合并前须审查证据齐全并经 owner 确认（不擅自 merge/push）。

**Should**

- S1 Manrope 引入采用 `next/font/local`（待 Q1 许可裁决）；
- S2 `docs/huahuo/reviews/` 建索引页（每页迁移证据入口）；
- S3 组件画廊页（内部 route 或 storybook 形态）作为三层材料之 components 层（D-008 的第一块）。

**Won't（本轮明确不做）**

- 暗色主题（D-007 未定义）；一次性重写全部存量页（逐页来）；后端/数据改动；删除历史证据（STYLE_GUIDE.md、ui-design/ 保留原地）。

## Current baseline and delta

| # | 场景/对象 | 现状（证据） | 分类 | 目标 |
|---|---|---|---|---|
| 1 | 规范三形态（AGENTS.md 内联/design-language.md/skill+design-system.json） | 已就位于 workAtree，`--check` 通过 | 新增（已完成） | 维持 + 会话消费验证（AC-2） |
| 2 | Tailwind 主题层 | 无花火 token（`globals.css` 现无对应变量；依赖未安装） | 新增 | M1 |
| 3 | packages/ui 组件 | Neo-Swiss 语义（bg-black CTA、rounded-lg/12px 等，44 文件使用 bg-black） | 调整 | M3 按契约重写首批组件 |
| 4 | 布局骨架 | 桌面左侧边栏 `hidden lg:flex w-60` + 移动 TabBar/MobileCategoryNav | 调整 | 顶栏 68px 通栏 + 移动 56px 栏 + 24px 圆角浮岛 tabbar（保留 MobileCategoryNav 业务行为，仅换皮） |
| 5 | 页面（index/events/event_detail/members/organization/profile/projects/settings/tasks 等） | ui-design/ 原型为 Neo-Swiss；线上实现混合 | 调整（逐页） | 整页迁移（Q3 确认粒度） |
| 6 | STYLE_GUIDE.md、ui-design/ 原型 | 在仓且被 AGENTS.md 引用（本轮已改为历史证据定位） | 仅验证 | 不动，继续降级引用 |
| 7 | screen.html 大屏 vh/vw 排版 | 花火源特有场景 | 沿用规则 | 仅现场大屏类页面适用（prototype_guidance） |

## Design

### §规范消费与渐进披露（M2 的执行语义）

- 任何 UI 任务开工：先读 L0（已在上下文）→ 判断任务涉及 UI → 读 L1 全文 → 涉及组件实现/修改 → 查 L2 对应组件契约与决议 → 需要对照原版视觉/仲裁歧义 → 读 L3。
- 披露触发点写进迁移任务的执行清单（Plan 落地时成为任务模板的一部分）。
- 冲突消解顺序：L2 契约 > L1 摘要 > L0 内联（L0 是速记不是权威）；L3 是仲裁源。修复顺序为「改实现以符合规范」，除非触发升级规则。

### §视觉审查循环（M5/M6 核心）

每个组件与每个页面迁移完成后执行，产出进 `docs/huahuo/reviews/<对象>-<日期>.md`：

1. **真实运行**：启动 `apps/web`（`pnpm install` 后 `pnpm dev`），用仓库自有 Playwright 对目标页面/组件在两种视口（desktop 1440×900、mobile 390×844）截图；
2. **清单对照**（逐项 pass/fail，写进证据文件）：
   - 色值：品牌橙 #D97757 单强调；无红绿蓝语义色；选中胶囊墨底白字；投票激活橙底白字
   - 形状：圆角阶梯落在 999/28/24/20/16/14/12/8 之一；按钮/标签全胶囊
   - 字体：标题 800 字重 + 负字距；数字 Manrope；正文 15px/1.6
   - 交互：可点卡片 hover 抬升+shadow-lg；按压 scale(.97)；输入 focus 橙边+3px 橙环；错误态橙边+浅橙底
   - 布局：页宽/断点符合 D-004 映射；移动端浮岛导航 + safe-area
   - 品牌：spark 水印出现在应有位置；kicker 橙色大写字距 .14em
3. **不符即改**：fail 项直接修改实现，重截图复验（授权：owner 2026-11-16 会话「自行做判断」）；
4. **证据存档**：清单结果 + 前后截图路径写入 reviews/，页迁移完成以「清单全 pass + 截图存在」为 done 条件；
5. **升级规则**：同一类不符**连续 3 次**（如三次都把选中态做成橙色）→ 判定为规范歧义而非实现错误 → 停止硬改，回写 design-language.md 澄清或进 Flagged concerns 请 owner 裁决；
6. **正式验收**：整页迁移的最终 PASS 仍走仓库既有 Playwright E2E + 独立 Review（agent-v1 语义），审查循环证据作为输入。

### §worktree 维护（M7）

- 开发、提交均在 `workAtree`；每完成一个组件/页面一批次提交（Conventional Commits，类型建议 `feat(design-system)`/`migrate(ui)`）；
- 主 checkout 保持干净；`worktree-huahuo-design` 不动（保留为历史/对照）；
- 合并闸门：全部 Must 完成 + reviews/ 证据齐全 + owner 确认后，方执行合并（届时按资源政策核验后收尾 worktree）。

## Policy application

| 政策/约束 | 结论 | 依据/缺口 |
|---|---|---|
| Tailwind-first + class 顺序（AGENTS.md） | 满足 | AGENTS.md Coding Style；token 形态 Plan 细化 |
| 单代码库响应式 lg:hidden/hidden lg:block | 满足（断点映射 D-004） | AGENTS.md UI 段 + ADOPTION-DECISION D-004 |
| Manrope 再分发 | **无法评估** | D-009 → Flagged Q1 |
| AGPL-3.0-only 许可 | 满足（不动字体二进制前提下） | LICENSE；Q1 裁决前不提交字体文件 |
| Conventional Commits + PR 目标 develop | 满足 | AGENTS.md Commit 段 |
| 质量门禁 lint/type-check/test | 满足（需 pnpm install 前提） | AGENTS.md Build 段；workAtree 未装依赖 |

## Flagged concerns（已裁决，owner 2026-11-16 会话确认）

- **Q1 Manrope 字体引入时机**（D-009）：✅ **先开发后核实**——开发期以 `next/font/local` 引入（本地开发不分发），合并 main 前完成 AGPL 再分发核实；若不可再分发则换合规定制方案并记新决议。
- **Q2 首个迁移页面**：✅ **首页 `/`**（入口代表性强，单页覆盖轮播/卡片墙/FAQ/统计带多类组件契约）。
- **Q3 迁移粒度**：✅ **整页迁移**——页面一旦触达即整页换语言，避免半新半旧视觉撕裂。
- **Q4 审查证据**：✅ **证据强制**——`docs/huahuo/reviews/` 清单全 pass + 双视口截图齐全才能请求合并。

## Acceptance criteria

- AC-1 `adopt.py --check` 持续通过（已达成，持续消费）；
- AC-2 **规范消费验证**：新开 agent 会话在 workAtree 内询问「新 UI 用什么颜色/圆角」，仅凭 AGENTS.md 入口能给出正确令牌（L0 生效证据）；
- AC-3 首批组件（M3 清单）逐一在 desktop+mobile 双视口截图，审查清单全 pass，证据在 `docs/huahuo/reviews/`；
- AC-4 首个迁移页面：整页无 Neo-Swiss 残留类（grep 黑色 CTA/小圆角特征类为零）、清单全 pass、E2E 绿、独立 Review 通过；
- AC-5 升级规则演练：至少一条歧义类不符按第 5 步处理（回写规范或 flagged），证明循环闭环；
- AC-6 workAtree 提交历史符合 Conventional Commits，主 checkout 全程干净。

## Open questions

- Q1–Q4（见 Flagged concerns，需 owner 裁决）；
- packages/ui 与 apps/web 的 token 宿主边界（Plan 的技术决策，agent 自主，不阻塞 spec）；
- 首个组件批次的实现顺序建议 Button→Pill/Tag→Card→Input→Modal/Toast（Plan 细化）。
