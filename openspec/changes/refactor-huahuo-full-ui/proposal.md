# Change: 全站前端按花火设计系统重构（refactor-huahuo-full-ui）

## Why
community 全站 110 个页面入口 + 12 layout + 2 error + 2 not-found（基线已复核，与 manifest 零差异）需要统一迁移到花火设计系统：花火提供视觉与布局规则，community 保留品牌、业务、路由、数据模型、身份与权限。目标不是新增功能，而是把既有页面职责用花火的设计语言重新呈现，并让全部页面在多场景、多身份、双视口下可验证。

## What Changes
- **共享壳**：新增花火式全局顶栏（桌面 sticky 毛玻璃单条，≤900px 落底部 TabBar，无汉堡无抽屉）；迁移完整字体体系（Manrope + PingFang 栈）与语义 token（拆 `primary/cta` 与 `selected` 两个概念，见 design.md D-3）；适配全部 12 个 layout 与 4 个 error/not-found 文件（补充编号 P111–P114）。
- **响应式基线**：移动/桌面切换断点定为 900/901px；Tailwind `lg` 语义重定义为 901px（C-03 裁决，**BREAKING** 对壳层 class 语义，见 design.md D-2）。
- **页面迁移**：110 页按 manifest.json 已有 25 批次分批迁移（首批 B01 垂直链 P070→P088→P081→P086→P084），每批 2–6 页，逐批独立验收。顶栏容量超出花火实测 2 项的部分按 C-01 裁决以「更多」承载。
- **演示数据层（新增能力）**：接线 `DEMO_JSON` 显式本地演示模式——当前该环境变量无任何应用代码消费（Q 审计 BLOCK-01），新增 demo reader 使 SSR 首屏、generateMetadata、客户端 refetch 三者读同一场景数据；场景至少覆盖 full/empty/partial/votes-hidden/submissions-disabled/read-fail 与多身份；生产路径不透传演示数据。
- **验收合同**：按 Q 审计 q-contract-v1.md 补齐 oracle 11 条缺口（场景/身份/检查面维度、P111–P114 预期、签收失效规则），实施期以 Playwright/Chromium 双视口真实点击验收。
- **不在范围**：Prisma schema 变更、数据库 seed、真实认证伪造、外部服务调用、与 A 审计登记的既有缺陷修复（F-01 shortId 链路等作为行为问题另行立项，迁移中不引入新缺陷但也不顺手扩 scope）。

## Impact
- Affected specs: 新增 huahuo-ui-shell、huahuo-ui-pages、huahuo-demo-data、huahuo-acceptance 四个 capability；既有 specs（ui-refactor*.md 等）不再作为本次视觉来源，在其头部登记被取代说明（不删除）。
- Affected code: `apps/web/src/app/**/layout.tsx`（12 个）、4 个 error/not-found、根 `globals.css`（token）、`tailwind.config`（断点）、`packages/ui`（共享控件）、新增顶栏与 demo reader 模块、110 个 page 对应模块文件。
- 证据基线：A 审计 `docs/design-system/runs/audit/a-mapping-v1.md`（8 发现/12 探针/8 依赖登记）、D 值表 `docs/design-system/rules/huahuo-derived-v1.md` 与冲突裁决 `runs/audit/d-conflicts-v1.md`（22 条）、Q 合同 `runs/audit/q-contract-v1.md`（11 缺口/6 阻塞）。
- 施工路径：/Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui，基线 700a74e1）。

## 校验状态
`openspec` CLI 在本机与仓库均不可用（不在 PATH、不在 package.json、npx 无法执行），`openspec validate refactor-huahuo-full-ui --strict` **受阻未运行**；本提案按 openspec/AGENTS.md 格式规范手工自检（delta 操作前缀、每 requirement 至少一个 `#### Scenario:`、SHALL 措辞）。批准前请在可运行 CLI 的环境补跑严格校验，或批准按手工自检继续。
