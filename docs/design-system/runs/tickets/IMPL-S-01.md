# 工单 IMPL-S-01 · 角色 S：token/字体/顶栏/TabBar（已批准提案 tasks §2.3–2.4）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳/组件，视觉基座唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui，HEAD 700a74e1 + 已批准未提交文件，直接在此之上工作） |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 批准上下文
用户已批准 4 项裁决，本单直接执行：**C-03 lg=901px**、**C-05 selected(ink)/primary(orange) token 拆分**、**C-01 顶栏超容收「更多」下拉（点击展开）**。

## 必读（按序）
1. openspec/changes/refactor-huahuo-full-ui/design.md（D-1/D-2/D-3）、specs/huahuo-ui-shell/spec.md（前 3 条 requirement）
2. docs/design-system/rules/huahuo-derived-v1.md（**本单唯一视觉真值来源**，所有值带来源锚点）
3. docs/design-system/rules/foundations.md、controls.md、responsive.md
4. runs/audit/d-conflicts-v1.md（22 条冲突：C-01/03/05 已裁决，其余按建议执行、偏离时在交付文档登记）
5. 现有代码：apps/web/src/app/globals.css、apps/web/tailwind.config.ts、apps/web/src/modules/public/shared/components/{TabBar,MobileCategoryNav,AppSidebar}.tsx 及其调用方（rg 搜索）

## 任务（分两步提交，先 token 后导航）
**第一步 token/字体/断点**
1. globals.css `:root` 落地花火 12 变量 + 语义别名（--color-primary/--color-cta 与 --color-selected 分离；25 项硬编码值登记具名变量），命名与 huahuo-derived-v1.md §1 一致；不激活深色主题，既有双主题变量保留不删。
2. Manrope 字体：从 docs/design-system/reference/huahuo/assets/Manrope.ttf 复制到 apps/web/public/fonts/（如文件含多 weight 则按实际；单文件则 @font-face 200–800 range 或按 CSS 现状），中文栈 PingFang SC 等 per 值表；正文 15px/1.6 在壳层基线类落地。
3. tailwind.config.ts：`screens.lg: '901px'`（BREAKING 已批准）；token 色板扩展映射语义变量（primary/cta/selected/surface/fill/line/muted/ink/paper/orange 系），供后续页面用语义类。

**第二步导航组件**
4. 新增 `TopBar.tsx`（桌面 >900px）：sticky 毛玻璃（rgba(250,250,248,.88)+blur14）、高 68px、内容宽 1120px、logo 左置、右侧 nav + 22px 分隔线 + 账号胶囊；全站栏目去向超出花火实测 2 项时收纳「更多」下拉（点击展开，键盘可达，点击外部关闭）；≤900px 顶栏收敛 56px 仅 logo+账号入口。组件放 apps/web/src/modules/public/shared/components/（与 TabBar 同目录）。品牌名用 community 现有品牌（读现有 AppSidebar/layout 取 logo 与品牌名，不新造）。
5. `TabBar.tsx` 花火化：底部悬浮（fixed 左右 12px、safe-area+12px、圆角 24px、选中橙/橙浅底 per 值表），保留既有组织直达逻辑（偏好组织/发现回退）与移动导航职责（含 MobileCategoryNav 的栏目入口并入，栏目集合=community 真实栏目）；桌面不渲染。
6. 组件级自测：`pnpm type-check` + `pnpm lint` 通过；如可运行 dev server 则真实渲染冒烟截图，否则静态断言类名与值表一致并声明「未运行」。

## 文件白名单（唯一写者=本单）
新增：`apps/web/src/modules/public/shared/components/TopBar.tsx`（及本单内聚子组件文件）、`apps/web/public/fonts/**`
可改：`apps/web/src/app/globals.css`、`apps/web/tailwind.config.ts`、`apps/web/src/modules/public/shared/components/TabBar.tsx`、`MobileCategoryNav.tsx`、`AppSidebar.tsx`（仅组件内部，调用方移除留给 S-02/layout 单）
禁改：12 个 layout.tsx 与页面 page.tsx（S-02 处理）、apps/web/src/server/**（M 所有）、prisma、qa/

## 交付与验收证据
- 代码 + 值表对照清单（每个落地值引用 huahuo-derived-v1.md 锚点）
- type-check/lint 输出结论；运行状态声明（跑了/没跑及原因）
- 最终返回：交付文件清单、token 别名表、断点改动确认、TopBar 结构一句话、遗留依赖

## 下一步
S-02（12 layout 适配 + P111–P114）依赖本单 token/组件接口；主 Agent 集成后 Q 按 specs/huahuo-ui-shell 复验。
