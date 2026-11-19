# Design · refactor-huahuo-full-ui

## Context
基线 community main @ 700a74e1，110 page / 12 layout / 2 error / 2 not-found 与 manifest 零差异。三路只读审计已完成（A/D/Q，见 runs/audit/）。花火参考锁定于 docs/design-system/reference/huahuo/（与源站指纹一致）。施工在 workCtree 独立工作树，7 角色分波派工（operations/team.md）。

## Goals / Non-Goals
- Goals：全站花火视觉统一（顶栏/字体/token/组件）、110+4 页逐批签收、演示模式全场景可验证、双视口独立验收。
- Non-Goals：不改业务逻辑与权限模型、不做 schema/seed、不修既有行为缺陷（F-01 等另行立项）、不做部署。

## Decisions

### D-1 token 接入方式
在根 `globals.css` 的 `:root` 增加花火 12 变量映射（--ink/--paper/--orange/--orange-d/--orange-soft/--bg/--surface/--fill/--muted/--line 等，值出自 rules/huahuo-derived-v1.md §1），以语义别名（--color-primary/--color-cta/--color-selected/--color-surface…）供 Tailwind 类消费；约 25 项花火未 token 化的硬编码值（警示色、深底文字透明度、投影）一并登记为具名变量，不在页面里散落魔法值。深浅主题：本次只做花火浅色单主题，不引入暗黑紫晶（既有双主题变量保留不动，迁移页不消费）。
- 备选：直接复用既有 shadcn token 槽位。否——既有槽位绑定了旧视觉语义（紫晶），混用会让未迁移页面与新页面互相污染。

### D-2 断点（BREAKING，需批准）
壳层移动/桌面切换断点 = 900/901px（花火实测唯一断点，12 处 media query 全部为 max-width:900px）。Tailwind `lg` 重定义为 `901px`（`screens.lg: '901px'`），使既有 `lg:hidden`/`hidden lg:block` 写法语义随迁移逐步对齐；sm/md/xl 本次不动。影响：901–1023px 区间从「桌面布局」变为「移动布局」，与花火一致。
- 备选：保持 lg=1024 并为壳层另造 `hh:` 前缀。否——双断点体系长期不可维护。

### D-3 顶栏与导航（采纳 C-01/C-05 裁决建议）
- 桌面：sticky 毛玻璃单条（高 68px、内容宽 1120px、logo 左置、右侧 nav + 账号胶囊），导航项超出花火实测 2 项时收纳进「更多」下拉——下拉无花火参考，按 huahuo-derived-v1.md 版型推导规则实现并标注推导值。
- 移动（≤900px）：顶栏只剩 logo + 账号入口（56px），无汉堡无抽屉；导航落底部悬浮 TabBar（复用现有 TabBar 组件改造样式，保留其组织直达逻辑）。既有 MobileCategoryNav 在列表页的职责并入新 TabBar 行为，避免双导航。
- 选中态语义：`selected`（列表页签/筛选选中）用 ink 黑，`primary/cta`（主行动）用 orange——两个 token 拆开，不做 primary→orange 一把映射（C-05）。
- 唯一写者：角色 S。页面 Agent 不得各自造顶栏。

### D-4 演示数据层（新增模块，单一所有者 M）
- 新增 `apps/web/src/server/demo/`（或并列 lib 位置，S 定稿时冻结路径）：`loadScene(scene)` 从 `DEMO_JSON` 环境变量指向的 JSON 读取；未设置时全部走真实适配层，零行为差异。开关=环境变量，启动方法与重置方法写入 data/README 增补。
- SSR 首屏、generateMetadata、客户端 refetch 共用同一 reader 投影（ISOLATE 编号要求）；客户端经 `/api/demo/*` 或 server action 取数由 M 在 design 细化时定稿，禁止浏览器直读 JSON 文件。
- 身份矩阵：fixture users 增加角色字段（组织管理员/站点管理员可表达），供 GUARD 正反例（Q GAP-03）。
- 场景集：full/empty/partial/votes-hidden/submissions-disabled/read-fail（read-fail 为新增生成器场景，Q BLOCK-03）。
- 稳定 ID：三层链 ev-lab → sub-map 等既有 ID 不变；演示 reader 的 list/getById/canView 投影与真实 DTO 字段对齐（architecture/README.md 数据字典）。

### D-5 页面批次与文件所有权
- 25 批依赖关系沿用 manifest.json `batches[].depends_on`；首批 B01 = 垂直链 5 页（R1：P070+P088；R2：P081+P086+P084）。
- 共享文件唯一写者：token/字体/顶栏/layout = S；demo reader = M；页面专属文件 = R1/R2 按 batch 卡白名单；QA 预期 = Q。
- P111–P114（2 error + 2 not-found）归入 S-TOP 工单（与壳同批），验收用 Q 合同补充编号预期。
- 每批集成后主 Agent 记录 commit 或全量 diff 指纹再放行 Q；共享壳变更触发受影响签收失效（q-contract R1–R9）。

### D-6 已知缺陷的边界处理
A 审计 F-01（P081→P084 shortId 链接必 404）、F-02（showResults 两页定义不一致）等为既有行为问题：迁移保持既有行为不扩大，在对应页卡登记「迁移后仍存在」；修复另行提案。

### D-7 共享控件错误态统一橙（零红色规范的共享层推论）
背景：packages/ui 基类 `aria-invalid:*` 挂红系 destructive（#dc2626/#ef4444），违反全站零红色规范；115 个消费方逐页覆盖不可持续（FIX-R2-03/R2-04 已证明页内接线+页面侧覆盖模式，但每页重复）。裁决（IMPL-S-05）：共享基类 aria-invalid 态类统一换花火橙（边 #D97757 / 底 #FBEFE9 语义 / ring 橙 15%），非 invalid 态类零变化。影响：全站错误态（含未迁移页）统一为橙——红→橙是向批准规范靠拢的可接受渐进收敛。已签收页页面侧橙覆盖与共享层同值，无回归风险（QA-07 抽查确认）。依据：用户批准的全站花火化范围 + 零红色硬规范。

## Risks / Trade-offs
- 901–1023 区间布局反转 → 迁移页与未迁移页在中间宽度视觉不一致；缓解：按批迁移顺序尽快收敛，验收矩阵含 900/901/1023/1024 两侧。
- demo reader 与真实适配层漂移 → 以 contracts.md DTO 为对齐基准，verify.py 纳入每批 Q 检查。
- 22 条规则冲突未全部裁决 → 本 design 只锁定 C-01/C-03/C-05（影响壳与全站），其余 19 条由 S 在实现时按 d-conflicts-v1.md 建议处理，偏离时登记工单。
- openspec CLI 不可用 → 提案手工自检 + 用户侧补跑严格校验（见 proposal 校验状态）。

## Migration Plan
1. 批准后：M 接线 demo reader（解除 BLOCK-01）→ S 交付 token/字体/顶栏/壳。
2. R1/R2 按 B01→B25 循环；每批 M/S/R 完成后冻结指纹，Q 独立验收；失败退回原负责人修复后复验。
3. 全部 110+4 页签收后 REVIEW_READY；合并/部署另行授权。

## Open Questions
- 「更多」下拉的具体交互（hover 展开 vs 点击）花火无参考，S 定稿时按推导规则给出，默认点击展开（无头环境更可测）。
- read-fail 场景的触发开关形式（env vs query 参数）由 M 定稿，默认环境变量，与 DEMO_JSON 同族。
