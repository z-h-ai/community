# 独立验收合同 v1 · 冻结预期（角色 Q）

| 字段 | 值 |
|---|---|
| 工单 | AUDIT-Q-01（角色 Q，独立验收） |
| 合同版本 | v1（本文）。修订须由主 Agent 批准并升 v2，旧验收结果按第 8 节规则判定过期 |
| 工作区 | /Users/haizhao/project/haizhao/workCtree @ feature/huahuo-full-ui |
| 基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe |
| 冻结日期 | 2026-11-17 |
| 规则版本 | 执行包 v7（DESIGN_MIGRATION.md v7 入口 + rules/full-style.md）；引用规则 ID：FND-01/02/03、RWD-01/02/03/04、HOME-01/02/03、BRW-01/02/03、CTL-01/02/03/04/05、SPC-05 |
| oracle 指纹 | `docs/design-system/qa/oracle.json` revision `browse-v1`，SHA256 `8f94f9e88beb9e22ccbc87186734229e0d206aea47d57ac51fff0bd2fa74bed7` |
| 本合同冻结的预期 | P070、P088、P081、P086、P084（垂直链）+ P111–P114（补充编号）+ 共享壳 |
| 明确不含 | 运行验证（实施阶段）；P105（/projects/proj-map）独立签收（本合同仅作为链路途经点断言 URL）；其余 101 页按各自批页卡 |

验收对象（9 项）：

| 编号 | 路由 | 入口文件 |
|---|---|---|
| P070 | `/` | `apps/web/src/app/(main)/(public)/(home)/page.tsx` |
| P088 | `/events` | `apps/web/src/app/(main)/(public)/events/page.tsx` |
| P081 | `/events/[eventId]` | `apps/web/src/app/(main)/(public)/events/[eventId]/page.tsx` |
| P086 | `/events/[eventId]/submissions` | `apps/web/src/app/(main)/(public)/events/[eventId]/submissions/page.tsx` |
| P084 | `/events/[eventId]/submissions/[submissionId]` | `apps/web/src/app/(main)/(public)/events/[eventId]/submissions/[submissionId]/page.tsx` |
| P111（补充编号） | `(main)/(public)` 段错误边界 | `apps/web/src/app/(main)/(public)/error.tsx` |
| P112（补充编号） | `/events/[eventId]` 子树错误边界 | `apps/web/src/app/(main)/(public)/events/[eventId]/error.tsx` |
| P113（补充编号） | `(main)/(public)` 段未找到边界 | `apps/web/src/app/(main)/(public)/not-found.tsx` |
| P114（补充编号） | `/u/[username]` 段未找到边界 | `apps/web/src/app/(main)/(public)/u/[username]/not-found.tsx` |

P111–P114 为**补充编号**：manifest.json 只覆盖 P001–P110（110 个唯一页号，`route_count: 110`），这 4 个文件不在其中。全仓 `find apps/web/src/app -name 'error.tsx' -o -name 'not-found.tsx' -o -name 'global-error.tsx'` 恰好命中这 4 个文件，无根级 `app/error.tsx`、`app/global-error.tsx`、`app/not-found.tsx`。编号占用 P111–P114（manifest 未占用，已核对无冲突）；正式入册（manifest 增补）由主 Agent 决策，本合同先行冻结预期。

---

## 1. oracle.json 现状校对

### 1.1 现有覆盖（一句话）

`browse-v1` + `browse.spec.cjs` 只覆盖「full 场景 × 匿名游客 × 4 个视口项目（1440/390/900/901）」下的首页作品墙几何与五条 ID、游客三次真实点击的垂直链（跳过 900/901）、以及一个错配负例；其余全部为空。

断言清单（现状 → 归属）：

| 断言（browse.spec.cjs） | 归属页 | 场景 | 身份 | 视口 |
|---|---|---|---|---|
| HH_REF `#wall` 5 卡几何（>900 三列 1.3:1:1 跨行；≤900 纵向堆叠） | P070（对照参考帧） | full | 游客 | 1440/390/900/901 全跑 |
| `community-featured-submissions` 5 个直接子卡 `data-submission-id` 顺序 == `o.wall` | P070 | full | 游客 | 同上 |
| 首页 `scrollWidth ≤ innerWidth+1` | P070 | full | 游客 | 同上 |
| 截图 reference-home / community-home | P070 | full | 游客 | 同上 |
| 点击 `community-recent-event` → URL `/events/ev-lab` → 标题「城市开源共创日」 | P070→P081 | full | 游客 | 仅 1440/390（900/901 skip） |
| 点击 `community-event-submissions` → URL 列表页 → 6 条 ID 集合 == `o.gallery` | P081→P086 | full | 游客 | 仅 1440/390 |
| 点击投稿标题链接 → URL 详情页 → reload → 标题「无障碍地图」+ 林川/何雨 | P086→P084 | full | 游客 | 仅 1440/390 |
| `community-origin-project` href `/projects/proj-map` → 点击 → goBack → `community-origin-event` → 活动页 | P084 | full | 游客 | 仅 1440/390 |
| `/events/ev-next/submissions/sub-map` → `community-not-found` 可见且无投稿标题 | P084（负例） | full | 游客 | 1440/390/900/901 全跑 |

`verify-fixture.cjs` 与 `verify.py` 属数据校验（不进浏览器）：`verify-fixture.cjs` 只能验证 full 样本（gallery 集合/精选顺序断言会拒绝其他场景文件），含 3 个 mutation 负控（串场 eventId、demoScore=-1、memberIds 清空）；`verify.py` 同样只适用 full（cardinality `[6,1,3,7,6]`、gallery 6 条、精选顺序、canonical path、proj-library 独立性）。

### 1.2 与 FLOW 要求链路的一致性结论

FLOW（operations/spec.md）要求：真实点击 `/ → /events/ev-lab → /events/ev-lab/submissions → /events/ev-lab/submissions/sub-map`，返回/刷新保持关联，错配 ID 被拒绝。

- **顺序一致**：NAV 测试确实按此顺序真实点击，且 `inspectPath` 校验 pathname、reload 后重验标题、goBack 后重验 URL。
- **条件覆盖不足**：(1) 未经过 P088（`/events`），工单垂直链含 P088 但 FLOW/script 均无；(2) 仅 1440/390，无断点两侧；(3) 仅 full + 游客，无其他场景/身份；(4) 「错配 ID 被拒绝」只有 1 个组合（错 eventId × 对 submissionId）；(5) 刷新只在投稿详情做一次，活动页/列表页刷新后关联无断言。

结论：**链路骨架一致，维度覆盖不达标；不能以现脚本通过抵消本合同的必测格。**

### 1.3 oracle 缺口清单

每条注明：缺哪条断言、哪个场景、哪个视口。优先级 P1（主链/权限，不得被通过比例覆盖）、P2（必测）、P3（应测）。

| # | 优先级 | 缺口（断言 + 场景 + 视口） | 建议的 oracle/fixture 扩展 |
|---|---|---|---|
| GAP-01 | P1 | **P088 完全无断言**：缺「从 `/events` 真实点击进入 `/events/ev-lab`」断言（full × 游客 × 1440+390）；缺「近期/往期 Tab 切换后结果集变化、清除筛选恢复」（BRW-01，full × 游客 × 1440+390）；缺「无匹配筛空态」（场景：无匹配筛选，视口 1440+390） | 新增 `discoveryEvent: "ev-lab"`、`pastEvent: "ev-past"` 字段与 P088 断言组 |
| GAP-02 | P1 | **场景维度整体缺失**（现有 3 个测试全部只跑 full）：① P070 empty：缺「依赖缺失实体的帧收起、不把 undefined 送入详情路由」（HOME-01，empty × 游客 × 1440+390）；② P070 partial：缺「墙计数仍 5、不补假卡、ev-next 缺封面回退与长标题不撑宽」（HOME-03/CTL-03，partial × 游客 × 1440+390）；③ P086：缺「ev-next 零条空态」（manifest fixture_case 明列，empty/partial × 游客 × 1440+390）；④ P081/P086：缺「`submissionsEnabled=false` 时本场作品入口隐藏或禁用语义」（BRW-02，submissions-disabled × 游客 × 1440+390）；⑤ P084/P086：缺「`showVotesOnGallery=false` 时 HTML 不含票数/排名泄漏 + true 时准确票数」（GUARD，votes-hidden 与 full 各一，× 游客+登录用户 × 1440+390）；⑥ 全部页：缺 read-fail「失败给重试、不把错误当空」（CTL-05，read-fail × 游客 × 1440+390） | oracle 增 `scene` 标记、`emptyEvent: "ev-next"`、票数预期字段（见 GAP-10） |
| GAP-03 | P1 | **身份维度缺失**：所有断言仅匿名游客；缺登录用户/组织管理员/站点管理员的正反例（GUARD）。且 `community-demo.json` 的 users 只有 `id/username/name`，organizations 无 owner/admin 字段，memberships 无角色——**组织管理员与站点管理员身份在当前 fixture 中不可表达** | fixture 增身份字段（如 `organizations.adminIds`、`users.userRoleString`），oracle 增 `identities` 定义与各身份可见性期望 |
| GAP-04 | P1 | **登录回跳无断言**：缺「未登录点受限入口 → 登录 → 回跳原页」（GUARD；P081/P086/P084 的受限动作各一，full × 游客 × 1440+390） | 依赖 BLOCK-02 身份注入；oracle 增回跳参数期望 |
| GAP-05 | P2 | **视口/断点缺口**：`playwright.config.cjs` projects 只有 1440×900、390×844、900×900、901×900；缺 1023/1024（community 现状 `lg` 断点两侧：AppSidebar `hidden lg:flex`、TabBar/MobileCategoryNav `lg:hidden`），缺 RWD-01 要求的「lg 前后截图」；且 NAV 链路断言 `test.skip` 掉 900/901，几何断言只覆盖首页墙 | 建议增 1023/1024 projects（只写入本合同，改配置须升 oracle revision）；链路断言解除 skip 或补 900/901 链路 |
| GAP-06 | P2 | **检查面缺口**：① 横向溢出只在首页断言，P081/P086/P084/P088/P111–P114 均无（各视口）；② 固定遮挡无断言：TabBar/底栏遮挡最后一行与锚点标题（RWD-02 `elementFromPoint`、BRW-02「跳到锚点后标题不被顶栏挡」，full × 游客 × 390）；③ 弹层无断言：P086 `ShareSubmissionsDialog`、`ConfirmationAlertProvider` 确认弹层（CTL-04 关闭后焦点回触发器、键盘不进背景，full × 游客+登录用户 × 1440+390）；④ 页尾无断言：`ConditionalFooter` 仅 `pathname==="/"` 且游客渲染——P070 游客应有页尾、P070 登录后应无页尾、P113/P114 因 pathname 非 `/` 无页尾（均未断言）；⑤ 顶栏/侧栏内容与入口无断言；⑥ 键盘/焦点无断言（RWD-04 仅键盘完成「近期活动→本场作品→投稿→来自活动」，1440+390） | 扩断言组，无需新 oracle 字段（顶栏入口清单除外） |
| GAP-07 | P2 | **负例不全**：NEG 只有 `/events/{otherEvent}/submissions/{submission}`。缺：① 对 eventId × 不存在 submissionId（`/events/ev-lab/submissions/<不存在>`，full × 游客 × 1440+390）；② 错 eventId 单独访问 P081（`page.tsx:101` `notFound()` → 预期落 P113 而非 P112，full × 游客 × 1440+390，须有区分断言）；③ `/u/<保留用户名>` 与 `/u/<不存在>`（P114，× 游客 × 1440+390）；④ 未知顶层路径 `/xyz`（P071 catch-all `notFound()` → P113，× 游客 × 1440+390；P071 页卡明列「不存在地址」） | oracle 增 `unknownSubmission`、`unknownPath`、`reservedUsername` 字段 |
| GAP-08 | P3 | 刷新/返回关联只做一次（P084 reload + project→goBack）：缺活动页、列表页刷新后关联保持与筛选保持断言（full × 游客 × 1440+390） | — |
| GAP-09 | P2 | **ISOLATE 证据无脚本支撑**：缺请求记录断言（fixture 仅显式本地模式使用、SSR 与客户端不混用 demo/live、CSR refetch、metadata、关闭 demo 的分流证据）。`browse.spec.cjs` 无任何 request 拦截/记录 | 实施批加 request log 收集与断言；oracle 增 demo/live 分流期望 |
| GAP-10 | P2 | **oracle 字段强度不足**：无场景标记、无票数期望（`scenes.py` 把 `voteCount` 投影为 `demoScore`，README 明示 demoScore 不能直接变公开票数——投影口径未登记，属 Mock Agent 待裁决项）、无身份字段、无错配/保留字样本、无详情 DTO 独立期望（`scenes.py --sample-detail-dto` 仅支持 full，投影字段与页面实际 DTO 的一致性无独立期望） | oracle revision 升 `browse-v2` 时一并补齐 |
| GAP-11 | P3 | **场景文件无独立校验器**：`verify-fixture.cjs`/`verify.py` 只能验证 full；empty/partial/votes-hidden/submissions-disabled 文件生成后无校验（empty 必被 cardinality 拒绝）。场景 JSON 只能依赖 scenes.py 转换的确定性 | Mock Agent 提供场景级校验或在数据契约登记「由已验证基线确定性派生」 |

**最重要 3 条**：GAP-02（场景维度，含 GUARD 票数泄漏）、GAP-03（身份维度 + fixture 不可表达）、GAP-06（检查面：溢出/遮挡/弹层/页尾/键盘）。

---

## 2. P111–P114 冻结预期（补充编号）

### 2.0 共同口径

- **边界语义（Next.js App Router）**：`error.tsx` 覆盖本段及其下方无更近边界的子树；`not-found.tsx` 接收本段及下方冒泡的 `notFound()`。因此：
  - P112 覆盖 `/events/[eventId]` 整个子树（P081–P087、P077–P080）的错误；P111 覆盖其余全部公开段（P070、P072–P076、P088–P091、members/orgs/projects/posts/tasks/tools/leaderboard/roles/insights/u、blog 等）。
  - P113 接收：P071 catch-all 的 `notFound()`、P081 `page.tsx:101` 的 `notFound()`、(public) 段内其他 `notFound()`；P114 只接收 `/u/[username]` 段的 `notFound()`。
  - `(main)/layout.tsx`、`app/layout.tsx` 抛出的错误**不在** P111/P112 覆盖内（无 global-error.tsx）——实测若出现 Next 默认错误页，记 BLOCKED 并单列缺口，不计 P111 FAIL。
- **共享壳**：4 个边界文件都渲染于 `(main)/(public)/layout.tsx` 之内，故 `AppSidebar`（`hidden lg:flex`，≥1024 可见）、`MobileCategoryNav`（`lg:hidden`）、`TabBar`（`lg:hidden`）、`ConditionalFooter`（仅 `pathname === "/" || ""` 且游客）围绕其渲染。迁移后若壳改为花火顶部导航（FND-03），本节壳预期按当批登记的实际壳形态执行，并触发第 8 节失效规则。
- **测试标识**：`community-not-found` testid 合同（qa/README）语义为「错配或缺失时面向用户的未找到状态」。冻结预期：P113/P114 的 404 终态须可被同一 testid 定位（或按 qa/README 约定落在真实可见区域上，不新建专供测试的替身）；若不挂 testid，则实施批须为 NEG 类断言提供等价的 role+name 定位并在 oracle 登记。二选一，须登记。
- **语言口径（待裁决→须登记）**：现状 P113/P114 为英文（"Page not found"/"Profile Not Found"），P111/P112 为中文。社区 locale 为 zh-CN（playwright `locale:'zh-CN'`）。冻结规则：迁移后 4 页语言必须一致且登记决策（全中文或全英文），验收按登记值断言；未登记即出现中英混用记 FAIL。
- **视觉基线（FND/RWD/CTL/SPC-05）**：语义 token（现状 P111/P112 硬编码 `bg-slate-50` 须替换为语义背景，否则暗色（RWD-03）记 FAIL）；卡片圆角/内距/标题间距按 FND-02；按钮为链接语义或真实动作（CTL-01：名称含动作、含禁用/加载态）；404/错误页沿用原控制流（SPC-05）；每页 min-h-screen 且无横向溢出；390 宽度下无布局塌陷。
- **HTTP 状态**：P113/P114 应返回 404；P111/P112 生产模式返回 5xx。按 qa/README 规定**不得单以 HTTP 状态判定**（Next 流式响应），必须同时断言页面组件与「无目标标题」。
- **必测视口**：1440 与 390；断点两侧 1023/1024 与 900/901 至少各一张整页截图。

### 2.1 P111 · `(main)/(public)/error.tsx`

| 项 | 冻结预期 |
|---|---|
| 触发方式 | 由演示读取层提供确定性故障开关（对某公开路由读取抛错）；**不得为触发而改源码或临时改服务端查询**（qa/README）。触发路由须含 `/`（首页）与一个非首页公开路由各一 |
| 文案/结构 | 现状基线：标题「服务端错误」+ 说明「服务器暂时不可用…」+「重试」「刷新」两钮；迁移后允许改文案，但须登记且语义不变；digest 不出现在用户界面（console.error 允许） |
| 交互 | 「重试」触发 `reset()`：故障解除后回到原路由内容（URL 保持，不得跳首页）；故障未解除保持错误态不白屏。「刷新」触发 `location.reload()` |
| 共享壳 | ≥1024：侧栏/迁移后顶栏可见；<1024：TabBar + MobileCategoryNav 可见；页尾：**在 `/` 触发且游客时页尾应出现**（ConditionalFooter 条件），非 `/` 路径触发时不应出现 |
| 反例 | 错误页自身无横向溢出；390 下按钮可点（无遮挡）；无旧双壳叠加 |
| 视口/检查面 | 1440、390、1023、1024、900、901；顶栏/主体/页尾/横向溢出/固定遮挡 |

### 2.2 P112 · `events/[eventId]/error.tsx`

| 项 | 冻结预期 |
|---|---|
| 覆盖 | `/events/[eventId]` 子树（P081、P084、P086 等）无更近边界的错误；现状标题「页面加载失败」+「重试」「刷新」 |
| 区分断言 | 错 eventId（P081 `notFound()`）必须落 **P113**，不得落 P112（P112 只接收抛错，不接收 notFound）——须有一条显式断言 |
| 交互/壳/视觉 | 同 P111；错误态下仍保留返回活动列表/首页的壳导航可达 |
| 触发方式 | 故障开关作用于活动子树某路由（建议 P086 客户端查询失败与 P084 服务端读取失败各一，分别验证服务端与客户端错误都落 P112） |
| 视口/检查面 | 同 P111 |

### 2.3 P113 · `(main)/(public)/not-found.tsx`

| 项 | 冻结预期 |
|---|---|
| 触发方式 | ① 未知顶层路径（P071 catch-all）；② P081 错 eventId；③ 投稿错配（NEG 现有组合）；每个来源各测一次 |
| 内容 | 404 终态组件（现状 `NotFound`：`404` + "Page not found" + 「Go to homepage」→ `/`）；HTTP 404；页面中不出现被错配投稿/不存在活动的标题 |
| 交互 | 恢复入口可点且目标 `/`；到达 `/` 后首页正常渲染 |
| 共享壳 | 同 P111；页尾**不应**出现（pathname 非 `/`） |
| 语言/视觉 | 与 P114 同一语言口径（登记后断言）；SPC-05 + FND token |
| 视口/检查面 | 1440、390、1023/1024、900/901 各一张整页截图；顶栏/主体/横向溢出 |

### 2.4 P114 · `u/[username]/not-found.tsx`

| 项 | 冻结预期 |
|---|---|
| 触发方式 | ① `/u/admin`（RESERVED_USERNAMES，大小写不敏感，`packages/lib-shared/src/utils.ts:20`）；② `/u/<不存在用户名>`；③ `/u/<存在但 profilePublic=false>`。正例（`profilePublic=true` 的公开资料正常渲染）属 P096 段页面职责，但须有一条「正例可用」前置确认，否则 P114 只能验反例（见 BLOCK-05） |
| 内容 | 现状 Card + UserXIcon + "Profile Not Found" + 3 条原因列表 + "Back to Home" → `/`；HTTP 404 |
| 区分断言 | 其他段的 404 不得渲染本组件（P113/P114 各自只在自身段生效）；`/u/...` 段 404 不得渲染 P113 组件 |
| 缓存 | `u/[username]/page.tsx` 声明 `revalidate = 3600`、`dynamicParams = true`：切换正反例场景必须**重启应用进程**，禁止依赖同进程内热切换；渲染后再等待 1 次后台刷新验证无过期缓存 |
| 共享壳/视觉/视口 | 同 P113；390 下 Card 不撑宽 |

---

## 3. 验收矩阵（冻结）

### 3.1 维度定义

| 维度 | 取值 | 说明 |
|---|---|---|
| V 视口 | 1440×900（桌面）、390×844（手机）、1024 与 1023（community `lg` 现状两侧）、901 与 900（v5 花火断点两侧，RWD-01） | 1440/390 全检查面必测；断点两侧至少整页截图 + 壳互斥检查 |
| I 身份 | GUEST 游客、USER 登录普通用户、ORG_ADMIN org-1 管理员、SITE_ADMIN 站点管理员 | ORG_ADMIN/SITE_ADMIN 当前 fixture 不可表达（GAP-03/BLOCK-02），交付前相应格记 BLOCKED |
| S 场景 | full、empty、partial、votes-hidden、submissions-disabled、read-fail | 由 `scenes.py` 生成前 5 种；read-fail 需演示读取层故障开关（BLOCK-03） |
| F 检查面 | F1 顶栏（桌面侧栏/迁移后顶栏 + 手机 MobileCategoryNav）、F2 主体、F3 页尾（ConditionalFooter 条件）、F4 弹层（对话框/确认/分享）、F5 横向溢出（`scrollWidth ≤ innerWidth+1`）、F6 固定遮挡（TabBar/底栏/锚点，RWD-02 `elementFromPoint`） | 每 F 各自留证据，不得合并表述 |

### 3.2 页 × 场景 × 身份 × 视口 必测格

图例：**M**=必测（缺格不得签收该页）；C=条件必测（其依赖前置可用后升 M）；—=不适用；○=抽测（至少 1 个视口）。

| 页 | full×GUEST | full×USER | full×ORG_ADMIN | full×SITE_ADMIN | empty×GUEST | partial×GUEST | votes-hidden | submissions-disabled | read-fail |
|---|---|---|---|---|---|---|---|---|---|
| P070 `/` | M@1440/390/断点4 | C@1440/390（页尾消失、登录态顶栏） | — | — | M@1440/390（HOME-01 帧收起） | M@1440/390（HOME-03） | — | — | M@1440/390（CTL-05 重试） |
| P088 `/events` | M@1440/390/断点4 | C@1440/390（我的活动 Tab） | C@1440/390 | — | C@1440/390（列表空） | M@1440/390（封面回退+长标题） | — | — | M@1440/390 |
| P081 `/events/[eventId]` | M@1440/390/断点4（ev-lab 正例 + 错 ID→P113） | C@1440/390 | C@1440/390（活动管理入口权限） | C@1440/390 | C@1440/390 | C@1440/390（ev-next 变体） | — | M@1440/390（入口隐藏/禁用） | M@1440/390（→P112） |
| P086 `/events/[eventId]/submissions` | M@1440/390/断点4（6 条集合） | C@1440/390（投稿/分享按钮权限） | C@1440/390 | — | M@1440/390（ev-next 零条空态） | M@1440/390 | M@1440/390（GUEST+USER 各一） | M@1440/390（入口/开关） | M@1440/390 |
| P084 `/events/[eventId]/submissions/[submissionId]` | M@1440/390/断点4（成员/项目/来源活动） | C@1440/390（投票入口权限） | — | — | — | C@1440/390 | M@1440/390（GUEST+USER 各一，含泄漏检查） | C@1440/390 | M@1440/390（→P112） |
| P111 error | M@1440/390（`/` 与非 `/` 各一） | — | — | — | — | — | — | — | M@1440/390（即触发器） |
| P112 error | M@1440/390（P086 客户端 + P084 服务端各一） | — | — | — | — | — | — | — | M@1440/390 |
| P113 not-found | M@1440/390（3 种触发来源各一 + 断点4 截图） | — | — | — | — | — | — | — | — |
| P114 not-found | M@1440/390（3 种触发来源 + 断点4 截图） | — | — | — | — | — | — | — | — |

补充规则：
1. **断点两侧（1023/1024、900/901）**：对每个 M 格至少做「整页截图 + 壳互斥检查（顶栏与 TabBar/MobileCategoryNav 不同时可见、无一像素宽度区间漏导航或叠两套，RWD-01）」；P070 另须墙几何断言（现脚本已在 900/901 跑，1023/1024 需补 projects）。
2. **身份格的正反例**（GUARD）：USER/ORG_ADMIN/SITE_ADMIN 各身份除正例（可见）外，至少 1 个反例（不可见/被拒），在 P081/P086/P084 上执行。
3. **FLOW 链路格**：`/ → /events（P088）→ /events/ev-lab → /events/ev-lab/submissions → /events/ev-lab/submissions/sub-map → 来自活动/来自项目双向返回 → 刷新保持`，full × GUEST × 1440 与 390 全链真实点击；错配负例按 GAP-07 的 4 个组合。**该链路任一格 FAIL 即主链失败，不得被通过比例覆盖（operations/spec.md 末条）。**
4. **一页一条结论**：每页每场景给独立结论，禁止凭抽样给整域记 PASS；只跑 smoke 的页面记「部分验证」，不得记 PASS（qa/README 第 6 条）。

### 3.3 页 × 检查面 必测格

| 页 | F1 顶栏 | F2 主体 | F3 页尾 | F4 弹层 | F5 横向溢出 | F6 固定遮挡 |
|---|---|---|---|---|---|---|
| P070 | M（1440 侧栏/顶栏 + 390 MobileCategoryNav + 断点4） | M | M（游客出现、USER 不出现） | ○（如有弹层） | M（全部 6 视口） | M（390 滚到末尾 elementFromPoint） |
| P088 | M | M | —（pathname 非 `/` 不出现，验证 1 次即可） | ○ | M（1440+390） | M（390） |
| P081 | M | M（锚点跳转后标题不被固定栏挡，BRW-02） | — | C（如有确认弹层） | M（1440+390） | M（390 + 锚点） |
| P086 | M | M（六卡集合/空态） | — | M（ShareSubmissionsDialog：开/关、焦点回触发器、Esc，CTL-04） | M（1440+390） | M（390） |
| P084 | M | M（成员/项目/来源活动/票数区） | — | ○ | M（1440+390） | M（390） |
| P111 | M（`/` 触发时含页尾联动） | M | M（仅 `/` 触发 + 游客） | — | M（1440+390+断点4） | M（390） |
| P112 | M | M | — | — | M（1440+390） | M（390） |
| P113 | M | M | —（不应出现） | — | M（1440+390+断点4） | M（390） |
| P114 | M | M | —（不应出现） | — | M（1440+390+断点4） | — |

键盘/焦点（RWD-04）为横向要求：在 P070→P081→P086→P084 链路上做一次「仅键盘完成链路」+ Escape 关弹层 + 输入时方向键不切轮播（若首页有轮播）。

### 3.4 汇总口径

- 必测格计数以 3.2/3.3 的 M/C 升格后为准，报告按「唯一 Page ID」与「必需场景」分别汇总通过率（qa/README 报告样式）。
- 允许的适配差异必须逐条登记「设计依据」（operations/spec.md UI 条款）；无花火对等页（P111–P114 错误/404 帧无 HH_REF 对应）按 SPC-05 适配，不得虚构参考帧。

---

## 4. 运行前置条件清单（基于 qa/ 真实能力）

### 4.1 Playwright / Chromium 可用性检查（本阶段只列出，不要求执行）

```bash
cd apps/web
pnpm list @playwright/test --depth 0          # 确认 @playwright/test 由 C 的项目依赖解析
pnpm exec playwright --version                # 记录版本（查看 trace 须用同版本）
pnpm exec playwright install chromium         # 安装本机 Chromium
npx playwright install-deps chromium          # 缺系统依赖时；无图形桌面按 qa/README 降级到 CI runner 并记录缺失
pnpm exec playwright test --config "$qa_run/playwright.config.cjs" --list   # 工具检查，不计页面通过
```

### 4.2 启动命令与端口

1. HH_REF（含 `index.html`，先核对）：`python3 -m http.server 4173 --bind 127.0.0.1 --directory "$HH_REF"`。
2. community 本地站：qa/README 明示「**本包没有可自动启动目标演示模式的约定**」——必须使用该批交接的真实启动命令与**全新端口**（避免读到 A/B 服务），启动前核对 origin。实施批须把实际命令写进批次交接与 QA 报告头部。
3. 环境变量：`REFERENCE_URL`、`COMMUNITY_URL`、`QA_OUT`（新的绝对目录）；临时 runner 把 `*.cjs + oracle.json` 拷到 `apps/web/.migration-qa.XXXXXX`，运行后整体拷出证据、不提交 runner。
4. demo 样本：`export DEMO_JSON="$C_ROOT/docs/design-system/data/community-demo.json"` 后先跑 `node "$qa_run/verify-fixture.cjs" "$DEMO_JSON"`（3 个负控全拒才继续）。

### 4.3 场景注入（真实能力与缺口）

- 生成：`python3 docs/design-system/data/scenes.py {full|empty|partial|votes-hidden|submissions-disabled} > /tmp/scene-<name>.json`；`--sample-detail-dto` 仅 full（否则 argparse 报错）。
- 校验：`python3 docs/design-system/data/verify.py <full.json> --negative-control` 与 `node verify-fixture.cjs <full.json>` **只能验证 full**（GAP-11）；其他场景文件的合法性依赖 scenes.py 的确定性派生（其内部先 `verify(基线)` 再变异）。
- 注入：场景切换必须**重启应用进程**或使用「真实的本地场景开关」（qa/README 每批清单第 2 条）；禁止浏览器手删 DOM 冒充空态；渲染后等待 1 次后台刷新再断言无过期缓存/跨身份数据。
- **关键缺口（BLOCK-01）**：全仓检索 `DEMO_JSON` 仅命中 `docs/design-system/qa/README.md`，**应用代码没有任何消费方**；P081 走 Prisma（`packages/lib-server/src/database/prisma/queries/events.ts:712 getEventPublicById`）、P084 走服务端 `fetch`（`page.tsx:24`）、P086/P088 走 Hono routes + React Query hooks。在 Mock Agent 交付「显式本地模式的演示读取层」之前，除 HH_REF 静态站外的全部场景运行均为 BLOCKED。

### 4.4 时钟 / 视口 / 字体 / 动画固定

- 时钟：`page.clock.setFixedTime(new Date(o.clock))`（browse.spec `beforeEach`），oracle 与 community-demo.json 的 clock 一致（`2026-11-17T12:00:00+08:00`）；`timezoneId:'Asia/Shanghai'` 由 config 固定。SSR 先于 `page.clock` 渲染的内容（倒计时/阶段文案）须另行断言与固定时钟一致，必要时在导航前设钟；记录每页时钟固定方式。
- 视口：config projects 1440×900、390×844、900×900、901×900，`deviceScaleFactor:1`、`locale:'zh-CN'`、`reducedMotion:'reduce'`、`headless` chromium。1023/1024 需增补 projects（GAP-05；改动须升 oracle revision 并登记）。
- 字体：同一本机 Chromium + 中文字体；截图前 `document.fonts.ready` + 图片 eager/decode（`capture()` 已实现）；FND-01 要求记录实际生效字体与资源加载，无法解码的资源单独记录并检查海报回退。
- 动画：截图统一 `animations:'disabled'` + `reducedMotion:'reduce'`。

### 4.5 轮播帧固定

- HH_REF：`index.html` 首屏轮播 `#car/#track/#cnav`，6 秒自动切；`matchMedia('(prefers-reduced-motion: reduce)')` 命中即 `car.classList.add('paused')`——config 的 `reducedMotion:'reduce'` 已能停自动轮播。指定帧：点击 `.dot2` 圆点（`go(i)`）、hover `.carousel`（mouseenter 即暂停）、或键盘 ←/→；逐帧截图用圆点定位并在证据里登记帧序号。
- community：当前 `apps/web/src/modules/public/home/components/` 无轮播实现；`packages/ui/src/ui/carousel.tsx`（embla）存在但未被首页/活动模块引用。若迁移引入轮播，必须提供等价暂停与定位手段并满足 HOME-01「减少动画时停止自动轮播」、RWD-04「输入时方向键不切轮播」，否则记 FAIL。

### 4.6 身份注入

- 现状无任何机制：`community-demo.json` users 仅 `id/username/name`，organizations 无管理员字段。需要演示读取层提供 GUEST/USER/ORG_ADMIN/SITE_ADMIN 四种 session fixture 与登录回跳参数期望（GAP-03/GAP-04/BLOCK-02）。
- 允许的替代：受控 session 注入 + 真实登录页回跳断言；禁止在浏览器手改 localStorage/sessionStorage 冒充身份。

### 4.7 潜在阻塞汇总

| # | 阻塞 | 影响 |
|---|---|---|
| BLOCK-01 | 演示读取层未接线（DEMO_JSON 无消费方；页面读 Prisma/Hono/fetch） | 所有场景类必测格 BLOCKED，仅 HH_REF 对照与静态推导可做 |
| BLOCK-02 | 身份 fixture 不可表达 ORG_ADMIN/SITE_ADMIN | 身份列全部 C 格 BLOCKED；GUARD 正反例无法签发 |
| BLOCK-03 | read-fail 无生成器（scenes.py choices 限定 5 种） | read-fail 列 M 格 BLOCKED；P111/P112 触发器同样依赖故障开关（错误页验收无法进行） |
| BLOCK-04 | playwright projects 缺 1023/1024 | 断点两侧格无法运行（改配置须升 oracle revision） |
| BLOCK-05 | 无 `profilePublic=true` 样本（fixture users 无该字段） | P114 只能验反例；`/u/<user>` 正例路径无法确认 |
| BLOCK-06 | 本机 Chromium/中文字体未核验（本阶段只列命令未执行） | 若缺失按 qa/README 降级 CI runner 并记录，不静默 |

---

## 5. 失败证据标准（对照 qa/report-template.md）

### 5.1 报告头部必填字段（模板第 2 行逐项）

批次、QA 会话、工作区 C 路径/commit、未提交 diff 哈希、HH_REF 哈希、设计规则版、数据场景与样本哈希、oracle 哈希（本合同基线 `8f94f9e88beb9e22ccbc87186734229e0d206aea47d57ac51fff0bd2fa74bed7`）、Chromium/系统/字体、locale/timezone、端口、运行日期、证据目录。另加：本合同版本号 + 第 8 节指纹表比对结果。

### 5.2 每页记录字段（模板表格列）

`Page ID / 状态`、`来源页→点击控件→目标 URL`、`身份/场景/视口`、`断言和预期来源`、`实测（含负例）`、`证据相对路径`、`所属角色/复验结果`。状态限 PASS / FAIL / BLOCKED / 部分验证；预期必须引用具体来源（oracle 字段、规则 ID 如 BRW-03、页卡条款），不接受「看起来通过」。

### 5.3 截图命名

- 规则：`<页号或P1xx>-<场景>-<身份>-<viewport>[-<检查面F#>][-<步骤n>].png`；例：`P086-full-GUEST-390-F4-dialog.png`、`P113-full-GUEST-1024-fullpage.png`。
- 参考站截图：`<区块>-ref-<viewport>.png`（如 `wall-ref-1440.png`）；与 community 截图成对，同视口、同状态、同数据。
- 现脚本 attachment 名（`reference-home`/`community-home`/`community-event`/`community-gallery`/`community-submission`）保留为 smoke 基名；扩展场景一律追加后缀，禁止同名覆盖。
- 截图一律 `fullPage` + 字体/图片就绪 + `animations:'disabled'`（沿用 `capture()`）；断点两侧另加整页截图各一张。

### 5.4 trace 与复验

- `trace:'retain-on-failure'`（config）：FAIL 必须保留 trace 并在失败记录中给出 `QA_OUT/results/<test>/` 路径；PASS 可不留；BLOCKED 保留启动/前置日志。`screenshot:'only-on-failure'` 的自动截图不替代必测格的主动截图。
- 失败记录四要素：预期（含来源）、实测、定位（文件::符号 或 证据路径）、负责角色（渲染/数据/壳/协调者）。
- 修复后重跑：失败编号本身 + 被共享文件波及的页面（第 8 节规则）；不得以重新生成基线或换样本消除失败。
- 无图形桌面：下载 `html/` 与 `results/`，用相同 Playwright 版本查看 HTML 报告与失败 trace。

### 5.5 签发限制

- 渲染 Agent 可运行检查但不能签发独立验收；QA 不编辑实现/演示读取层/花火原型（qa/README 第 1 段）。
- 一人兼任多角色时另起独立上下文读取本合同签发，并注明「会话隔离而非权限隔离」。
- `--list`/语法检查属工具检查，不计页面通过；不以五页 smoke 通过抵消其他页未完成（DESIGN_MIGRATION.md）。

---

## 6. 判定定义

| 状态 | 定义 |
|---|---|
| PASS | 该页在 3.2/3.3 全部 M 格（含升格后的 C 格）均有证据且无未解释差异 |
| FAIL | 任一 M 格不符 → 该页该场景记 FAIL；**权限或主链失败不得被通过比例覆盖**（operations/spec.md 末条） |
| BLOCKED | 前置条件缺失（对应 BLOCK-xx）；须列出缺失项与所需角色 |
| 部分验证 | 只运行了 smoke/部分场景；不得记 PASS，须列出未跑格 |

---

## 7. 共享壳变更失效规则

### 7.1 壳与资产指纹（基线 700a74e1，SHA256 前 16 位）

| 文件 | 指纹 | 文件 | 指纹 |
|---|---|---|---|
| `apps/web/src/app/layout.tsx` | `c2c89352a79c8f6a` | `apps/web/src/modules/public/shared/components/AppSidebar.tsx` | `1339cd3b61d08ab1` |
| `apps/web/src/app/(main)/layout.tsx` | `a3143c9c2dfa9912` | `…/components/TabBar.tsx` | `c03e6a5672c82d56` |
| `apps/web/src/app/(main)/(public)/layout.tsx` | `f5887a2a126d9df2` | `…/components/MobileCategoryNav.tsx` | `bf36e0971a54de04` |
| `apps/web/src/app/(main)/(public)/error.tsx`（P111） | `e035377e1c626d6a` | `…/components/ConditionalFooter.tsx` | `4cc5b8addb328531` |
| `…/events/[eventId]/error.tsx`（P112） | `773e8f0fd4de49a0` | `…/components/NotFound.tsx`（P113 内容件） | `79f02a01cad3e8d1` |
| `…/(public)/not-found.tsx`（P113） | `cc60e872394dee4a` | `…/u/[username]/not-found.tsx`（P114） | `084b3f5f58a3877e` |

qa 资产：oracle.json `8f94f9e88beb9e22…`、browse.spec.cjs `fed9416821d684fc`、playwright.config.cjs `3f4da4351ede4016`、verify-fixture.cjs `17b7499e221d2c22`、scenes.py `7d6ef56754594228`、verify.py `7ff9681d8c4b2d88`、community-demo.json `a5e2c608c1645895`。

### 7.2 失效判定规则

| # | 触发（验收时指纹比对不匹配即成立） | 失效范围 | 重验要求 |
|---|---|---|---|
| R1 | 7.1 中任一**壳组件**（AppSidebar/TabBar/MobileCategoryNav/ConditionalFooter/NotFound）变化 | 本合同 9 对象已签收结果中的壳条款（F1/F3/F5/F6、断点两侧、壳互斥）全部失效 | 按矩阵重跑：full × GUEST × 6 视口的壳条款；另抽主链 1 页确认无业务回归 |
| R2 | 任一 **layout**（app / (main) / (public)）变化 | 全部已签收页的壳条款失效（含 110 页范围内已签收页） | 本合同 9 对象全量重验壳条款 + 主链 5 页全量；其余按矩阵抽样子集 |
| R3 | P111–P114 对应 4 个边界文件任一变化 | P111–P114 签收全部失效；P071/P081 的 404 终态断言失效 | 重跑 3.2 中 P111–P114 全部 M 格 + GAP-07 负例组 |
| R4 | `oracle.json` 变化 | revision 未递增 → 一律视为非法变更；递增后旧报告（oracle 哈希不匹配）全部过期，主链/权限结果不得沿用 | 按 v2 合同重跑受影响断言；报告必须记录新 SHA256 |
| R5 | qa 脚本任一变化 | 被改断言子集失效；只增不断时仅需跑新增断言 + 主链抽查；删除/修改既有断言须说明并重跑对应格 | — |
| R6 | 断点生效值变化（community `lg` 1024 ↔ v5 目标 900/901，RWD-01） | 全部断点两侧条款失效 | 在新断点两侧（前后各 1px）重跑壳互斥与整页截图 |
| R7 | `rules/*.md` 或 `full-style.md` 版本变化 | 按规则目录要求「列出受影响页编号并回归」；截图基线与规则变更分别记录 | 受影响页的视觉条款重验 |
| R8 | `scenes.py` / `verify.py` / `community-demo.json` 任一变化 | 全部场景级证据过期（样本哈希不匹配） | 重新生成并校验场景文件后重跑场景格 |
| R9 | `qa/README` testid 合同表（6 个 data-testid）任一变化 | 依赖该 testid 的全部断言失效（browse.spec 整体） | 重跑 NAV/NEG/墙几何全部断言 |

### 7.3 执行方式

- 每次验收报告头部记录：commit、未提交 diff 哈希、7.1 指纹表比对结果；复验先比对，再决定扩围。
- 需求/规则变更由主 Agent 编号决策并说明受影响工单，变更 OpenSpec 与规则版本后使旧 QA 结果过期（operations/spec.md 末段）。
