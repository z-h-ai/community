# 工单 IMPL-S-02 · 角色 S：12 layout 壳适配 + P111–P114 状态页（提案 tasks §2.5）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 前置依赖 | IMPL-S-01 已交付：globals.css token/@theme、TopBar.tsx、TabBar.tsx 花火化、MobileCategoryNav className prop（其边界第 4/5 条移交本单：top-14 接线、文档 TOC 1023→901 收敛） |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. IMPL-S-01 交付物：globals.css（@theme 块）、TopBar.tsx、TabBar.tsx、MobileCategoryNav.tsx——先读源码理解接口
2. openspec/changes/refactor-huahuo-full-ui/design.md（D-3）、specs/huahuo-ui-shell/spec.md（全部 4 条 requirement）
3. docs/design-system/rules/huahuo-derived-v1.md §9（顶栏规范）、§8（断点）
4. docs/design-system/operations/shared-files.md（逐 layout 责任清单）
5. runs/audit/a-mapping-v1.md 的 layout 章节（每壳挂载的 provider、session 取法、导航组件）
6. runs/audit/q-contract-v1.md 的 P111–P114 预期

## 任务
1. **(main)/layout.tsx**：保留 getSession + 组织列表预取与水合逻辑（业务权限零删减）；壳层输出改造。
2. **(main)/(public)/layout.tsx**：以 TopBar 替换 AppSidebar/SidebarProvider 桌面导航，TabBar 保留为移动导航；MobileCategoryNav 若在此挂载则按新职责处理（并入 TabBar 后如不再需要可移除调用，组件文件保留）；接入 `<TopBar />`；页脚（ConditionalFooter）行为保持。
3. **其余 10 个 layout**（(app)、auth、(account)、admin、settings、submissions、orgs×2、docs）：按 shared-files.md 逐个处理——壳结构/权限上下文/原 sidebar 占位/导航重复检查；逐一报告改动或职责适配依据；docs 的 @media 1023px TOC 块收敛到 901px；admin/settings 等管理壳用同一 token 语言但可保留其业务侧导航（按 huahuo-derived-v1.md §管理版型推导规则）。
4. **P111–P114 状态页**（2 error.tsx + 2 not-found.tsx）：统一状态组件（按 q-contract 预期：错误反馈/重试或返回、键盘焦点）；`bg-slate-50` 等硬编码换语义 token；中英文口径登记统一选择；边界语义不变（P112 罩活动子树、错 eventId 走 P113）。
5. **导航重复检查**：改造后全站任一路径桌面不得同时出现 TopBar 与残留侧栏，移动不得同时出现 TabBar 与 MobileCategoryNav 双导航（或按设计保留的组合明确登记）。
6. **自测**：`pnpm type-check`、`pnpm lint` 真实运行（依赖已由主 Agent 安装）；如 dev server 可启动则对 /、/events、/admin 任一页冒烟截图，否则声明未运行及原因。

## 文件白名单（唯一写者=本单）
- 12 个 `apps/web/src/app/**/layout.tsx`（shared-files.md 全清单）
- `apps/web/src/app/(main)/(public)/error.tsx`、`(main)/(public)/events/[eventId]/error.tsx`、`(main)/(public)/not-found.tsx`、`(main)/(public)/u/[username]/not-found.tsx`
- 可新增：本单内聚的共享状态组件文件（放 modules/public/shared/components/）
- 可改：`MobileCategoryNav.tsx`/`AppSidebar.tsx` 调用方移除涉及的仅限上述 layout；globals.css 仅限文档 TOC @media 收敛一处
- 禁改：页面 page.tsx（R 批次）、server/**（M 所有）、qa/、token 定义块

## 交付与验收证据
- 逐 layout 一行改动说明（改了什么/为何/依据锚点）
- P111–P114 四页改动说明与 q-contract 预期对照
- type-check/lint 实际输出结论；导航重复检查的自查结果
- 最终返回：文件清单、每 layout 一句话、状态页一句话、type-check/lint 结果、遗留问题

## 下一步
主 Agent 集成 → Q-01 波次一验收（specs/huahuo-ui-shell 全部 scenario）。
