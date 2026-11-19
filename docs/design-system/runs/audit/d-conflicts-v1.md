# 花火实测 vs 现有 rules 冲突登记 · v1（AUDIT-D-01 交付）

| 字段 | 值 |
|---|---|
| 工单 | runs/tickets/AUDIT-D-01.md（角色 D） |
| 基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe |
| 依据 | rules/huahuo-derived-v1.md（同一批测量）；现有 rules/*.md 七个文件全文 |
| 范围 | 只登记冲突与裁决建议，**不修改** rules/ 现有文件；裁决生效需协调者批准 |
| 结论 | 冲突/缺口 **22 条**（C-01…C-22）；高危 3 条（C-01/C-03/C-05），其中 8 条建议修订现有规则文本（含全部 3 条高危），其余 14 条为补充值或源站缺陷禁迁项 |

裁决优先级依据（INDEX.md:17）：产品语义、权限、真实路由以 community 为准；公共层级与响应式以批准后的迁移规则为准；target 规则（标注 community 业务需求者）优先于花火实测值。

## 高危 3 条（不裁决会直接阻塞施工）

- **C-01** 顶栏导航容量：花火实测仅 2 项，full-style.md 要求收纳全站去向。
- **C-03** 断点落地：花火 900/901 vs community Tailwind `lg`（默认 1024）。
- **C-05** 选中态语义色：花火选中态是 ink（#141413），不是品牌橙；若按「primary→orange」映射会全站走样。

---

## A. 布局与导航

### C-01 顶栏导航容量与项数
- 现有规则：rules/full-style.md:26（「顶栏容量」）要求保留 community 全部去向，活动/作品/动态/任务/排行榜为主项，组织/关于/文档入「更多」，并要求 1440/1024/901/900/390 五档布局。
- 花火实测：桌面 `nav` 只有 **2 项**（首页/活动，app.js:289），加 `sep` + 账号区（app.js:302-308）；移动底栏 **3 项**（首页/活动/我的，app.js:309-313）；无汉堡、无抽屉、无「更多」容器（huahuo-derived-v1.md §9）。
- 冲突：目标容量远超源站结构，超出部分无视觉参考。
- 裁决建议：**full-style.md（target）生效**，项数扩到全站去向；新增项完全复用 `.topbar nav a` 度量（高 36px、padding 0 14px、圆角 10px、14px/600，style.css:41）；「更多」下拉无源参考，按「推导值」用 `.card`（圆角 24px）+ 行列表（admin.html:7 `.row` 语言）实现，并在规则文本标注「无源参考·推导」。
- 影响页面类型：全部公共页与账户页。

### C-02 移动端导航结构（MobileCategoryNav 无源等价物）
- 现有规则：CLAUDE.md 要求列表页移动端出现 `MobileCategoryNav`（全局分类顶滚条），另有 `TabBar` 底栏；rules/responsive.md:4（RWD-01）要求 MobileCategoryNav/TabBar 与新顶栏互斥。
- 花火实测：移动端只有 logo + 圆头像顶栏（style.css:177-184）+ 悬浮底部 tabbar（style.css:190-193）；**没有顶部分类滚动条**；分类/筛选在内容区用 `.pills`（events.html:49）与 `.bar` 工具栏（events.html:14-19）。
- 冲突：MobileCategoryNav 在花火无对应结构，视觉语言需自造。
- 裁决建议：保留 MobileCategoryNav 的**功能与出现位置**（CLAUDE.md 业务规则生效），视觉按 `.pills` 语言推导（高 32px、圆角 999px、选中底 `var(--ink)` 字白，style.css:69,72），吸顶时用 `.tabs` 的毛玻璃底（`rgba(250,250,248,.94)` + blur 10px + `0 8px 12px -10px rgba(20,20,19,.12)`，style.css:389）；TabBar 底栏可采花火悬浮卡样式（左右 12px、圆角 24px、`--shadow-lg`、safe-area，style.css:190），但选中色差异见 C-04。
- 影响页面类型：/events /projects /orgs /tasks /posts /orgs/[slug] 移动端。

### C-03 断点数值落地（Tailwind lg vs 花火 900/901）
- 现有规则：rules/responsive.md:4（RWD-01）明确「统一以花火 900/901 作为顶栏与内容断点」，并要求调整原 `lg` 显隐；CLAUDE.md 却持续使用 `lg:hidden` / `hidden lg:block`（Tailwind 默认 lg = 1024px）。
- 花火实测：全部 10 个 CSS media query 都是 900px（仅 1 个 min-width:901px），无 1024/768/640 断点（huahuo-derived-v1.md §8）。
- 冲突：若不改 Tailwind 配置，`lg` 在 901–1023px 仍是移动布局，与花火桌面布局区间直接冲突。
- 裁决建议：**RWD-01 生效**；在 `apps/web` Tailwind 配置把 `lg` 重定义为 `901px`（或新增 `hh` screen 并全站替换壳相关类），并在规则文本写明；QA 必测 900/901 之外补 1023px。
- 影响页面类型：全部 110 页的壳层。

### C-04 选中态双语言（桌面 ink vs 移动 tabbar 橙）
- 现有规则：rules/controls.md:7（CTL-02）只要求「可切换筛选有选中语义」，未定色；full-style.md 无选中态颜色条目。
- 花火实测：桌面类控件选中为底 `var(--ink)` 字白（.pill.on style.css:72、.tabs a.on style.css:341、.seg button.on events.html:18）；移动 tabbar 选中为字/图标 `var(--orange)` + 底 `var(--orange-soft)`（style.css:192）。
- 冲突：同一「选中」语义两套色，规则未覆盖，实现者可能任选。
- 裁决建议：按源站分流——内容区控件（筛选/页内 tab/分段器）选中一律 ink 底白字；仅全局底部 TabBar 用橙/橙浅底；把这条写进 controls.md CTL-02 的补充行。
- 影响页面类型：全部筛选、tab、分段器、底部导航。

### C-05 选中态 ≠ 品牌主色（token 映射陷阱）
- 现有规则：rules/foundations.md:6（FND-01）「花火 :root 色值映射到 community 语义 token」。
- 花火实测：`--orange` 用于 CTA/眉题/进度/投票选中（style.css:24,60,95,131），但**筛选与页签选中态用 ink**（C-04）；即「主色」与「选中色」在花火是两个概念。
- 冲突：若把 community 的 `primary` 映射到 orange 并把 primary 用于所有选中态，会全站偏离。
- 裁决建议：语义 token 需拆分：`primary/cta = orange`、`selected = ink`（深底场景用白系反转，见 C-13）、`warn = #FFF4D6/#8A6400`（style.css:232）；在 foundations.md FND-01 补一句「选中态独立于 primary」。
- 影响页面类型：全部含筛选/tab/chip 的页面。

### C-06 规则文件间测试宽度不一致
- 现有规则：rules/full-style.md:26 要求「1440/1024/901/900/390」五档；rules/responsive.md:4（RWD-01）要求「390、900、901、1440px」四档。
- 冲突：两文件档位不一致（1024 有无），QA 取数会漂移。
- 裁决建议：以 responsive.md 为准补齐为五档 390 / 900 / 901 / 1023（lg 边界） / 1440；两处统一（本条不改文件，仅登记建议）。
- 影响页面类型：QA 全部。

---

## B. 组件与控件

### C-07 锚点偏移不足（源站缺陷 vs RWD-02/BRW-02 验收）
- 现有规则：rules/responsive.md:5（RWD-02）验收「锚点滚动后可读」；rules/browse.md:5（BRW-02）验收「跳到锚点后标题不被顶栏挡住」。
- 花火实测：`.cols section { scroll-margin-top:60px }`（style.css:342），桌面顶栏高 **68px**（style.css:38）、移动吸顶 tabs `top:96px`（style.css:376）——两档都小于遮挡高度，锚点标题会被盖。
- 裁决建议：**RWD-02/BRW-02（target）生效**，源值不迁移；桌面取 ≥68px（建议 80px），移动取 96px + tabs 实测高（约 136px）。
- 影响页面类型：活动详情及一切带页内锚点页。

### C-08 桌面页内 tabs 吸顶位置（top:0 被顶栏盖住）
- 现有规则：rules/browse.md:5（BRW-02）要求页内锚点 tabs 可用。
- 花火实测：`.tabs { position:sticky; top:0; z-index:5 }`（style.css:339）与 `.topbar { sticky; top:0; z-index:40 }`（style.css:37）同位不同层 → 桌面滚动后 tabs 完全藏进顶栏后面，只有毛玻璃底隐约可见；style.css:389 只改了底色未改 top。
- 裁决建议：BRW-02 生效；桌面吸顶 top 改为顶栏高度（68px 或实现变量），移动保留 96px。
- 影响页面类型：活动详情、任何带页内 tab 的详情页。

### C-09 轮播全局方向键（源站行为 vs RWD-04）
- 现有规则：rules/responsive.md:7（RWD-04）「不要沿用源码中的…整页捕捉方向键影响输入」。
- 花火实测：`addEventListener('keydown', …)` 挂在 **window** 上，无焦点判断（index.html:127），输入框内按 ←/→ 也会切帧。
- 裁决建议：RWD-04 生效；键盘处理限定在轮播获得焦点时，并保留可暂停（index.html:121-128 的 hover/touch/reduced-motion 暂停逻辑可迁移）。
- 影响页面类型：首页。

### C-10 假按钮 / `javascript:` 链接（源站习惯 vs CTL-01/RWD-04）
- 现有规则：rules/controls.md:6（CTL-01）「没有处理方式的假按钮、跳首页占位…均失败」；rules/responsive.md:7（RWD-04）「非交互标签不能假装按钮」。
- 花火实测：`<span class="btn btn-ghost" style="cursor:default">示例作品，暂无视频链接</span>`（work.html:32）；`href="javascript:openLogin()"`（app.js:292,312）、`href="javascript:openUpload()"`（app.js:299）、`href="javascript:toast(...)"`（app.js:188）。
- 裁决建议：target 规则生效——一律用 `<button type="button">` 或真实路由；未登录态的「我的」入口用可访问路由（如 /login）而非 `javascript:`。
- 影响页面类型：全部页面（登录入口、空态 CTA、footer）。

### C-11 单断点 + 分数视口空隙（vs RWD-01「无一像素区间漏导航」）
- 现有规则：rules/responsive.md:4（RWD-01）验收「无一像素宽度区间漏导航或叠两套」。
- 花火实测：`max-width:900px` 与 `min-width:901px` 成对使用（style.css:176,283），900.5px 之类分数视口两查询皆不命中（实际只影响 `.tl .ev .poster` 宽高比）。
- 裁决建议：community 实现用**单一** `max-width:900px`（移动块）+ 默认桌面值，避免成对 min/max；不要复制成对写法。
- 影响页面类型：全部。

### C-12 按钮过渡丢失 opacity（源站级联缺陷 vs CTL-01 状态可见性）
- 现有规则：rules/controls.md:6（CTL-01）要求控件「包含 loading/disabled」状态可感知。
- 花火实测：`.btn` 初定义 `transition: transform .15s, box-shadow .15s, opacity .15s`（style.css:58）被 style.css:293 `.card,.btn,.badge,.mcard { transition: box-shadow .25s var(--ease), transform .25s var(--ease), background .2s }` 同特异性后置覆盖 → **最终无 opacity 过渡**，disabled opacity .4（style.css:67）瞬跳。
- 裁决建议：迁移时显式写全 `transition: box-shadow .25s var(--ease), transform .25s var(--ease), background .2s, opacity .15s`；在 full-style.md 按钮行加一句「后置覆盖需合并，不得丢 opacity」。
- 影响页面类型：全部含按钮页面。

### C-13 深底场景的 muted 不是 `--muted`（token 映射缺口）
- 现有规则：rules/foundations.md:6（FND-01）与 rules/responsive.md:6（RWD-03，暗色派生）。
- 花火实测：深底（.evhead style.css:330,334、.slide.s-ink/.s-orange style.css:303-304、.mbar style.css:379）的说明文字用 `rgba(255,255,255,.62)/.5/.8`，浅底说明字才是 `--muted #71706B`。
- 冲突：单一 `muted` 语义 token 无法同时覆盖明暗两种底。
- 裁决建议：拆 `muted`（浅底 #71706B）与 `muted-on-dark`（rgba(255,255,255,.62)）两个语义 token；暗色模式按 RWD-03 从同一角色再派生，并在规则中登记为迁移扩展（FND-05）。
- 影响页面类型：活动详情头、首页轮播、移动报名条、暗色全站。

### C-14 select 存在两套形态（token 版 vs 工具栏版）
- 现有规则：rules/full-style.md:16 只记录 token 版 `.select`（高 44px、圆角 14px、边 1px、底 `var(--bg)`，style.css:141）。
- 花火实测：列表工具栏的 `select` 被页面内联 `.bar select` 覆盖为高 **34px**、圆角 999px、无边框、`--shadow`、底 `var(--surface)`、13px（events.html:19，内联块晚于 link 且特异性更高）。
- 冲突：规则只给一套值，实现者可能把 44px 带边版用在工具栏。
- 裁决建议：两套并存并分场景——弹窗/表单内用 token 版；列表工具栏用胶囊版（34px 圆角 999 无边）；补进 controls.md CTL-02 行。
- 影响页面类型：/events 等列表工具栏、全部表单。

### C-15 `.btn-light` / `.btn-line` 未入规则（且源定义作用域受限）
- 现有规则：rules/controls.md:6（CTL-01）只列 `.btn/.btn-primary/.btn-ghost/.btn-sm`。
- 花火实测：`.btn-light`（底 #fff 字 ink）与 `.btn-line`（inset 0 0 0 1.5px currentColor）只在 `.slide` 选择器下定义（style.css:316-317），全站不可复用。
- 冲突/缺口：首页轮播深底帧需要它们，规则无依据。
- 裁决建议：提升为全局变体（改名建议 `btn-white`/`btn-outline`）写入 controls.md 新增行；`.btn-line` 需在非轮播底色下验证对比度。
- 影响页面类型：首页轮播、深底营销位。

### C-16 大号 CTA 46px 未入规则
- 现有规则：rules/controls.md:6（CTL-01）「CTA 参考40px、紧凑32px」。
- 花火实测：报名主操作与报名弹窗提交按钮为 **46px**、宽 100%（元素内联，event.js:51、171）。
- 冲突：规格缺档。
- 裁决建议：补 `.btn-lg`（高 46px，其余同 .btn）到 controls.md；用于弹窗主操作与侧栏主 CTA。
- 影响页面类型：报名/登录/上传弹窗、详情侧栏。

### C-17 投票控件 `.vote` 无规则行
- 现有规则：rules/controls.md:7（CTL-02）覆盖 pill/tag/progress，未覆盖投票 pill。
- 花火实测：`.vote` 高 32px（`.big` 48px）、底 `var(--fill)`、13px/**800**/`var(--en)`、hover 橙浅底、`.on` 橙底白字、`.static` 不可点、点击 `pop .35s` 缩放动画（style.css:129-134,233）；业务门槛仅 vote 阶段/每人 3 票/不投自己（app.js:384-403）。
- 冲突/缺口：作为核心交互控件无契约。
- 裁决建议：新增 CTL 行（投票 pill）：视觉按上述值；权限与阶段门槛沿用 community 服务判定；`.static` 态必须有 `cursor:default` 与不可点语义。
- 影响页面类型：作品墙、作品/活动详情、现场大屏。

### C-18 表格组件与分页无源参考（缺口登记）
- 现有规则：rules/special.md:7（SPC-02）要求「表或面板」「390px 表可独立滚动」；rules/browse.md:4（BRW-01）要求「项目、任务、组织、动态按原实体保留各自字段、**分页**和原有筛选」。
- 花火实测：admin.html **无 `<table>`**，只有 `.row` 行列表（admin.html:7-9）；全站无分页控件（列表一次渲染全部，events.html:98-113、works.html:25）。
- 冲突/缺口：SPC-02/BRW-01 的验收对象在源站无测量值。
- 裁决建议：按 huahuo-derived-v1.md §11.1（表格推导：表头 12px/600 muted、行 padding 12px 14px、外包 `.card` 圆角 24 去内距）与 §10.8（分页用 `.pill` 语言）执行，均标「推导值」；在 controls.md 新增 table/pagination 两行。
- 影响页面类型：管理后台、/projects /tasks /orgs /posts 列表。

---

## C. 页面级覆盖与文案结构

### C-19 首页轮播标题字号被内联放大（HOME-01 未记录）
- 现有规则：rules/full-style.md:8 记录 `.hero-title` = clamp(32px,4.2vw,48px)；rules/home.md:6（HOME-01）逐帧检查但未记字号差异。
- 花火实测：首页第 1 帧英文标题内联 `clamp(40px,5.4vw,68px)`（index.html:84），第 2 行中文 `clamp(24px,3vw,36px)`（index.html:85）——仅此一帧。
- 冲突：QA 若按 full-style.md 取值会判 fail。
- 裁决建议：按 full-style.md:22 自订的「内联覆盖优先」原则，登记为首页第 1 帧专属值；QA 期望值改为内联 clamp。
- 影响页面类型：仅首页首帧。

### C-20 首页统计条内联覆盖卡内距与双边框
- 现有规则：rules/full-style.md:12 记录 `.card` padding 24px；rules/home.md:7（HOME-02）含统计区。
- 花火实测：`#stats` 元素内联 `border-top:1px solid var(--line); padding:22px 28px; margin-bottom:16px`（index.html:29）→ 在已有 1px 边框的卡上再加一条顶边（视觉双线），内距从 24px 变 22px 28px。
- 裁决建议：登记为 HOME-02 统计条专属期望值（22px 28px + 顶边线）；实现按源值复刻，QA 按此判 pass。
- 影响页面类型：仅首页统计条。

### C-21 弹层缺焦点陷阱 / Esc / 滚动锁（源站缺失 vs CTL-04/RWD-04）
- 现有规则：rules/controls.md:9（CTL-04）「关闭后焦点回到触发器；键盘不进入背景」；rules/responsive.md:7（RWD-04）「Escape 关闭弹层」。
- 花火实测：`.modal` 只有 `.show` 切换（style.css:168-169）与 `openModal/closeModal`（app.js:341-342），无焦点陷阱、无 Esc、无滚动锁、无 `aria-*`（仅轮播有 aria-roledescription/aria-label）。
- 裁决建议：target 规则生效，弹层交互按 CTL-04/RWD-04 补齐，视觉仍按源（遮罩 `rgba(20,20,19,.35)`+blur4、box max 440px、圆角 24px、padding 30px、移动 sheet `24px 24px 0 0`/92vh/`26px 20px 32px`）。
- 影响页面类型：登录、报名、上传、编辑资料等全部弹层。

### C-22 上传「仅电脑」业务行为（花火产品规则 ≠ community 单码响应式）
- 现有规则：INDEX.md:17「产品语义、权限、真实路由以 community 为准」；CLAUDE.md 无 PC-only 功能约定。
- 花火实测：移动端 `openUpload()` 直接 toast 拒绝（app.js:408-410 `isMobile()` 判定），所有上传按钮带 `.only-desktop`（style.css:185），移动端无上传入口。
- 冲突：花火把「上传只在电脑」做成交互约束；community 是否沿用属产品决策，rules 未定。
- 裁决建议：**社区产品语义优先**——若 community 允许移动上传，则去掉 `.only-desktop` 隐藏与 toast 拒绝，仅保留样式 token；若保留 PC-only，需在规则文本明确登记该业务约束（当前 rules 未写）。此条需协调者裁决。
- 影响页面类型：作品上传全链路。

---

## D. 已核对一致项（无需处理，避免重复劳动）

| 项 | 规则位置 | 实测结论 |
|---|---|---|
| 标准卡 24px / 作品卡 20px / grid gap 16 | foundations.md:7 FND-02 | 与 style.css:82,104,96 一致 |
| 按钮 40/32px、pill 32px、tag 24px、头像 26/36/72px | full-style.md:14-15、controls.md CTL-01 | 与 style.css:58,66,69,74,77-79 一致 |
| 输入 44px/圆角 14/焦点橙环 | full-style.md:16、controls.md CTL-04 | 与 style.css:141-144 一致 |
| 弹层居中 + 窄屏底部浮层 | controls.md CTL-04 | 与 style.css:168-170,201-202 一致 |
| 顶栏 68px/1120px/32px，移动 56px/16px | full-style.md:10 | 与 style.css:37-39,177-179 一致（但项数见 C-01） |
| 详情副栏 320px、间距 20px、≤900 单列 | browse.md BRW-02/BRW-03 | 与 style.css:336,352,374 一致 |
| 推荐海报 220px/110px | browse.md BRW-01 | 与 events.html:8,33 一致 |
| 首页 wall 1.3:1:1 / 16px / ≤900 两列首卡跨行 | home.md HOME-03 | 与 index.html:15-18 一致 |
| hover lift 按组件区分 | full-style.md:19 | card -2px、work -3px、badge -2px（style.css:86,105,294） |
| 轮播移动 min-height 后置覆盖 470px | full-style.md:20 | 与 style.css:367,394 一致 |
| members.html/member.html 为跳转页 | browse.md BRW-04 已声明 | 参考站确实只做 `location.replace`（members.html:6、member.html:6-9），不代表 community 取消成员页 |
| 管理页沿用全局顶栏 | foundations.md FND-03 | admin.html:18 `shell('admin')` 与公共页同壳 |
| 空态 `.card.dashed` | controls.md CTL-05 语义一致 | style.css:84，全站空态统一容器（可补入规则文本，非冲突） |
| 禁迁移演示逻辑「任意验证码」 | special.md SPC-01 | app.js:322 确为演示占位，禁迁 |
| reduced-motion 暂停轮播 | responsive.md RWD-04 | index.html:128 已实现（但方向键问题见 C-09） |

## E. 登记方式建议

- 每条裁决由协调者在 design 变更记录写「一条决定 + 作用范围 + 影响页号」（INDEX.md:17 约定），本文件不代为生效。
- C-01/C-02/C-03 需在导航/壳 Agent 的工单里引用；C-07/C-08/C-09/C-10/C-21 需写进相关页卡验收期望；C-14…C-18 属 controls.md 扩充候选，随下一版规则修订合并。
