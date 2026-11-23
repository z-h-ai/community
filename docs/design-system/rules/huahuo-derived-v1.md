# 花火设计抽象 · 版本化值表 v1（AUDIT-D-01 交付）

| 字段 | 值 |
|---|---|
| 工单 | runs/tickets/AUDIT-D-01.md（角色 D） |
| 基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe（分支 feature/huahuo-full-ui） |
| 参考目录 | docs/design-system/reference/huahuo/（已 diff 校验：style.css、index.html 与 /Users/haizhao/project/haizhao/huahuo-site 逐字节一致） |
| 版本 | v1 · 2026-11-17 · 与现有 rules 的分歧只在 runs/audit/d-conflicts-v1.md 登记 |
| 说明 | 本文件是测量记录，不含裁决；不改 rules/ 现有文件。 |

## 0. 取值与级联规则（读本表前必读）

1. 所有值为**级联后最终生效值**，来源标注 `文件:行 选择器`。未写前缀的文件均在 `docs/design-system/reference/huahuo/` 下。
2. 同一属性多处定义时「多定义」列全部列出；CSS 同 specificity 后定义胜出，**且与是否在 media query 内无关**（例：`style.css:390 .evhead .spark-bg` 位于顶层，后置覆盖 `style.css:335` 的初值，且压过任何更早的移动端声明）。
3. HTML `<style>` 块位于 `<link rel="stylesheet">` 之后（如 `events.html:5-6`），同 specificity 时内联块胜出；元素 `style=""` 属性优先级最高；JS 注入的内联样式等同元素内联。
4. 花火只有**一个内容断点 900/901px**；`prefers-reduced-motion` 仅由 JS 处理（`index.html:128`），CSS 无对应查询。
5. 花火**没有暗色规范**（FND-05 已声明浅色为直接基准）；§1.2 硬编码色即暗色派生需重推的全部清单。
6. 标注「推导值」的条目为花火无参考、由既有 token 推导，禁止当源测量值引用。

---

## 1. 颜色 token

### 1.1 `:root` 语义变量（style.css:3-11 `:root`）

| token | 值 | 实测用途 |
|---|---|---|
| `--ink` | `#141413` | 正文/标题（body style.css:14）、深色底：.btn-ink style.css:63、.cover.c0 style.css:122、.carousel style.css:297、.evhead style.css:329、.toast style.css:172、.mbar style.css:377、.pill.on style.css:72、.tabs a.on style.css:341、.seg button.on events.html:18、.stagebar .st.done style.css:243、.cover.c2 .shape style.css:124 |
| `--ink-2` | `#2A2926` | 仅 `.btn-ink:hover` 背景（style.css:64） |
| `--paper` | `#F0EEE6` | 米纸底：.cover.c2 style.css:124、.slide.s-paper style.css:302、screen.html:8 body |
| `--orange` | `#D97757` | 主橙：.kicker style.css:24、.btn-primary style.css:60、.cover.c1 style.css:123、.avatar style.css:77、进度/排行条 style.css:95、257、.ibox style.css:90、.field label em style.css:139、.badge i style.css:213、.chips 选中 style.css:149、.input:focus 边 style.css:143、.vote.on style.css:131、.banner .dot style.css:250、.dots button.on events.html:12 |
| `--orange-d` | `#B95E40` | 橙底上的深橙字：.tag.hot style.css:75、.notice style.css:156、.cover.c3 style.css:125、.podium .pd.p1 .rk style.css:262、.next-steps hover style.css:348、.vote:hover style.css:130、.stagebar .st.on b style.css:246 |
| `--orange-soft` | `#FBEFE9` | 橙浅底：.ibox style.css:90、.badge i style.css:213、.notice style.css:156、.input.err style.css:144、.vote:hover style.css:130、.banner style.css:248、.poster.ph style.css:236、.podium .pd.p1 style.css:261、.tag.hot style.css:75、.tabbar a.on style.css:192、.next-steps hover style.css:348、.agenda li.now event.html:10 |
| `--bg` | `#FAFAF8` | 页面底（body style.css:14）、输入框底 style.css:141、.drop style.css:152、.tabs 初值 style.css:339 |
| `--surface` | `#FFFFFF` | 卡面 style.css:82、.btn-ghost style.css:62、.pill style.css:69、.tabbar style.css:190、.search style.css:154、.seg events.html:16、screen.html .panel style.css:15（写死 #fff） |
| `--fill` | `#F4F3EF` | 次级底：.topbar nav a:hover/.on style.css:42-43、.topbar .me style.css:46、.tag style.css:74、.card.soft style.css:83、.progress style.css:94、.chips span style.css:148、.ppl>div:hover style.css:358、.vote style.css:129、.podium .pd style.css:260、.sp-item style.css:267、.stagebar style.css:242、.rank .bar style.css:256、.teamrow .f .avatar style.css:364、index.html:19 .faces .avatar |
| `--muted` | `#71706B` | 说明文字/未选中：.topbar nav a style.css:41、.page-head p style.css:30、footer style.css:50、.meta dt style.css:92、.badge small style.css:215、.work .body p style.css:109、.tabbar a style.css:191 |
| `--line` | `rgba(20,20,19,.08)` | 1px 边框与分隔线（§5 全量清单） |
| `--ease` | `cubic-bezier(.2,.8,.2,1)` | 全站缓动（§7） |

### 1.2 未 token 化硬编码色（暗色派生与语义映射必查清单）

| 值 | 来源 | 用途 |
|---|---|---|
| `#fff` | style.css:60,63,72,76,122-123,131,172,303-304 等 | 橙/墨底上的文字与纯白面 |
| `#E89878` | style.css:123 `.cover.c1 .shape` | 橙底封面装饰形 |
| `#FFF4D6` / `#8A6400` | style.css:232 `.tag.warn` | 警示标签底/字（唯一「警告」色，花火无 error/success token） |
| `rgba(20,20,19,.2)` | style.css:152 `.drop` | 拖拽区虚线边 |
| `rgba(20,20,19,.35)` | style.css:168 `.modal` | 遮罩 |
| `rgba(20,20,19,.04)/.05/.07` | style.css:7-8 `--shadow/--shadow-lg` | 阴影 |
| `rgba(217,119,87,.28)/(.38)` | style.css:60-61 `.btn-primary(:hover)` | 主按钮投影 |
| `rgba(217,119,87,.15)` | style.css:143 `:focus` | 焦点环 |
| `rgba(217,119,87,.6)` | style.css:270 `.sp-item.sp-open` | 虚线橙边 |
| `rgba(250,250,248,.88)` | style.css:37 `.topbar` | 顶栏玻璃底（配 blur 14px） |
| `rgba(250,250,248,.94)` | style.css:389 `.tabs` | 页内吸顶 tabs 底（配 blur 10px，覆盖 style.css:339 `var(--bg)`） |
| `rgba(255,255,255,.62)` | style.css:303 `.slide.s-ink .muted`、style.css:330 `.evhead .muted` | 深底说明字 |
| `rgba(255,255,255,.8)` | style.css:304 `.slide.s-orange .muted` | 橙底说明字 |
| `rgba(255,255,255,.5)` | style.css:334 `.evhead .meta dt` | 深底标签字 |
| `rgba(255,255,255,.85)` / `.1` | style.css:331 `.evhead .tag` | 深底标签字/底 |
| `rgba(255,255,255,.12)` | style.css:89 index 内联、style.css:92 progress 内联 | 深底标签底/进度槽 |
| `rgba(255,255,255,.9)` | style.css:325 `.carrows button` | 轮播箭头底 |
| `rgba(0,0,0,.18)/.25/.4/.5` | style.css:172,377,307,333 | toast/mbar/海报投影 |
| `rgba(0,0,0,.14)/.16` | events.html:9 `.feat .poster`、style.css:389 `.tabs` | 海报投影/tabs 下投影 |
| `rgba(128,128,128,.35)` | style.css:319 `.cnav .dot2` | 轮播进度条槽 |

### 1.3 状态色（hover / active / 选中 / 禁用 / 错误）

| 状态 | 生效值 | 来源（多定义→生效者） |
|---|---|---|
| 顶栏项 hover / 当前 | 背景 `var(--fill)`、字 `var(--ink)` | style.css:42-43 `.topbar nav a:hover/.on`（同值）、style.css:46 `.topbar .me:hover,.me.on` |
| 主按钮 hover | 阴影加深 `0 8px 22px rgba(217,119,87,.38)`（底色不变） | style.css:61 `.btn-primary:hover` |
| 主按钮 active | `transform: scale(.97)` | style.css:59 `.btn:active` |
| 次按钮 hover | 阴影升 `var(--shadow-lg)`（底色不变） | style.css:65 `.btn-ghost:hover` |
| 墨按钮 hover | 背景 `var(--ink-2)` | style.css:64 `.btn-ink:hover` |
| 禁用 | `opacity:.4; cursor:not-allowed; box-shadow:none`（底色不变） | style.css:67 `.btn[disabled]`；用例 event.js:18 报名截止、admin.html:62 |
| pill 选中 | 背景 `var(--ink)`、字 `#fff`（**不是橙**） | style.css:72 `.pill.on` |
| pill hover | 背景 `var(--fill)` | style.css:71 |
| seg/页内 tab 选中 | 背景 `var(--ink)`、字 `#fff` | events.html:18 `.seg button.on`、style.css:341 `.tabs a.on` |
| 移动 tab 选中 | 字/图标 `var(--orange)`、底 `var(--orange-soft)` | style.css:192 `.tabbar a.on`（与桌面选中语言不同，见 §9） |
| tag.warn | 底 `#FFF4D6`、字 `#8A6400` | style.css:232 |
| 输入 focus | 边 `var(--orange)` + 环 `0 0 0 3px rgba(217,119,87,.15)` + 底 `#fff` | style.css:143 |
| 输入错误 `.err` | 边 `var(--orange)` + 底 `var(--orange-soft)`（与 focus 同边色，仅靠底色区分） | style.css:144；用例仅类名定义，源站无提交失败示例 |
| 只读输入 | 底 `var(--fill)`（元素内联，覆盖 style.css:141 `var(--bg)`） | event.js:169 |
| 投票已投 `.vote.on` | 底 `var(--orange)`、字 `#fff` | style.css:131；交互 app.js:381-401 |
| 深底 hover | `.ppl>div:hover` 底 `var(--fill)` | style.css:358 |
| 徽章锁定 `.badge.lock` | `opacity:.55`，图标底 `var(--fill)` 字 `var(--muted)` | style.css:216-217 |

---

## 2. 字体与排版

### 2.1 字体族与字重

| 项 | 生效值 | 来源 |
|---|---|---|
| 英文/数字族 `--en` | `"Manrope","PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif` | style.css:9 `:root`；本地 `@font-face Manrope` style.css:2（`font-weight:200 800` 可变区间，truetype，`font-display:swap`） |
| 中文族 `--cn` | `"PingFang SC","Noto Sans SC","Source Han Sans SC","Microsoft YaHei",sans-serif` | style.css:10 |
| 正文族 | `var(--cn)` | style.css:14 `body` |
| 英文切换类 | `.en { font-family: var(--en) }` | style.css:18；用例：占位海报编号 app.js:154、议程时间 event.js:97（配 event.html:9 `.agenda li b.en` 橙色）、票数/名次经 `.vote`/`.rank` 自带 `var(--en)`（style.css:129,254） |
| 实际用到的字重 | 400（正文）、500（.sp-item small style.css:269）、600（导航/按钮/pill/tag/tabs/faq summary style.css:41,58,69,74,161）、700（kicker/.h3/字段 label/头像/.cv-top/队名 style.css:24,27,138,77,119,361）、800（.h1/.h2/.sec-title h3/.hero-title/.num/.cv-title/票数/名次 style.css:25,26,28,32,100,120,254,258） | Manrope 200 与 300 在源站无任何引用（迁移时可不打包该区间） |

### 2.2 字号 / 行高 / 字距层级（全量）

| 层级 | 生效值 | 来源 |
|---|---|---|
| 正文 | 15px / 1.6 / 400，`-webkit-font-smoothing:antialiased` | style.css:14 `body` |
| `.h1` | 30px / 800 / 1.2 / `-.01em` | style.css:25 |
| `.h2` | 22px / 800 / 1.3 | style.css:26；内联覆盖 20px：index.html:136、18px：events.html:34（移动 `.feat .h2`）、19px：event.js:40（报名状态标题） |
| `.h3` | 16px / 700 / 1.4 | style.css:27 |
| `.hero-title` | `clamp(32px,4.2vw,48px)` / 800 / 1.15 / `-.02em` | style.css:28；内联覆盖：index.html:84 `clamp(40px,5.4vw,68px)`（首帧英文）、index.html:85 `clamp(24px,3vw,36px)`（首帧中文）、event.js:26 保持默认 |
| `.kicker`（眉题） | 12px / 700 / `.14em` / uppercase / `var(--en)` / `var(--orange)` / 下距 8px | style.css:24；内联改白：index.html:97 `color:#fff;opacity:.8`、event.js:60 `margin:0` |
| `.sec-title h3`（区块标题） | 20px / 800 / `-.01em` / nowrap，容器 `margin:52px 0 18px`、`gap:16px`，线 `1px var(--line)`，右侧操作 `gap:8px` | style.css:31-34 `.sec-title`；移动上距 36px（style.css:200）；注入函数 app.js:337 `secTitle()` |
| `.page-head` | 标题 `.h1`，副文 14px / 上 6px / `var(--muted)`，容器下距 24px | style.css:29-30；用例 events.html:39、works.html:7、admin.html:13 |
| `.num`（大数字） | 30px / 800 / 1.1 / `var(--en)` | style.css:100；内联覆盖 48px：work.html:40 |
| 页脚 | 13px / `var(--muted)`，`margin-top:72px`、`padding:24px 0 40px`、上边框；`.proto-line` 12px / `opacity:.7`；links `gap:16px`、左距 16px | style.css:50-53；移动 `margin-top:48px; padding-bottom:120px`（style.css:188）、links 左距 12px（style.css:189）；注入 app.js:298-300 |
| 面包屑 `.crumb` | 13px / `var(--muted)` / `gap:8px` / 下距 14px，链接 hover `var(--ink)` | style.css:354-355；用例 work.html:22 |
| 卡内说明 | `.work .body p` 13px 两行截断 `-webkit-line-clamp:2`；`.muted` 内联 13px（index.html:49-52、me.html:32）、14px（index.html:31-33、work.html:30 16px 正文）、12px（app.js:221,224） | style.css:109 |
| 表格式说明行 | `.meta dt` 12px `var(--muted)`；`.meta dd` `var(--en)` 16px / 700；容器 `grid repeat(4,auto)`、`gap:14px 36px` | style.css:91-93；内联覆盖 dd：event.js:29 `font-family:var(--cn);font-size:14px;max-width:260px`；移动 `gap:12px 28px`（style.css:197） |
| 字距汇总 | `-.01em`（.h1、.sec-title h3）、`-.02em`（.hero-title、.cv-title style.css:120、screen .big screen.html:18）、`.14em`（.kicker）、`.12em`（.cover.auto .cv-top style.css:119）、`.02em`（.tag.ink style.css:76） | — |

---

## 3. 间距体系

花火无 spacing token 变量，全部为字面量。实测出现集合（px）：

| 类别 | 出现值 | 来源示例 |
|---|---|---|
| 组件内距 | 4、6、8、10、12、14、16、18、20、22、24、26、28、30、32、40、48 | .btn 0 18（style.css:58）、.card 24（style.css:82）、.hero 48（style.css:87，移动 28px 22px style.css:198）、.modal .box 30（style.css:170，移动 26px 20px 32px style.css:202）、.slide 48（style.css:300，移动 28px 22px 70px style.css:367）、.evhead 40（style.css:329，移动 26px 22px style.css:373）、.badge 12px 14px（style.css:212）、.banner 18px 22px（style.css:248）、.drop 24（style.css:152）、.notice 12px 16px（style.css:156）、.podium .pd 18（.p1 28px 18px style.css:260-261）、.trail 16px 20px（style.css:222） |
| 容器 | `.main` padding `36px 32px 0`、`.page` max-width 1040px 居中 | style.css:48-49；移动 `.main` `0 16px`、`.page` padding-top 12px（style.css:186-187） |
| 栅格间距 | `.grid` gap 16px（style.css:96）；`.cols`/`.wd` gap 20px（style.css:336,352）；`.rail` gap 14px（style.css:337）；`.form` gap 18px（style.css:137）；`.chips`/`.pills` gap 8px（style.css:145,68）；`.badges` gap 10px（style.css:211）；`.stagebar` gap 6px（style.css:240）；`.meta` `14px 36px`→移动 `12px 28px`；`.pstats` gap 40px→移动 24px（style.css:221,226）；`.stack` 叠头像 `margin-left:-8px` + 2px 白边（style.css:207） |
| 垂直节奏 | `.sec-title` 上 52px 下 18px（移动上 36px，style.css:200）；`.divider` `20px 0`（style.css:101）；`.cols section` 下距 36px（style.css:342）；`.page-head` 下 24px；卡片内块距 6/10/12/14/16px 内联为主（index.html:31、event.js:96-99） |
| 固定层间距 | `.tabbar` 左右 12px、下 `calc(12px + env(safe-area-inset-bottom))`、内距 `8px 6px`（style.css:190）；`.mbar` 同左右、下 `calc(86px + env(safe-area-inset-bottom))`、内距 `10px 10px 10px 18px`（style.css:377）；toast 桌面 bottom 40px、移动 168px（style.css:172,194） |

推导值（无源参考，按既有尺度取）：4px 基准栅格，但源站实际混用 2px 步进（6/10/14/18/22）。迁移到 Tailwind 时建议以「源值优先、就近 Tailwind 档」为准（如 14→3.5、18→4.5），不要为了凑 4px 网格改视觉密度。

---

## 4. 圆角

| 值 | 用途 | 来源 |
|---|---|---|
| `999px`（胶囊） | .btn、.pill、.tag、.vote、.toast、.topbar .me、.tabs a、.seg、.bar select、.avatar 50% 例外 | style.css:58,69,74,129,172,45,340；events.html:17,19 |
| `28px` | .carousel（style.css:297）、.evhead（style.css:329） | 特大容器 |
| `24px` | .card（style.css:82）、.modal .box（style.css:170）、.work .wd .cover（style.css:353）、.tabbar（style.css:190）；移动 sheet 顶 `24px 24px 0 0`（style.css:202） | 标准容器 |
| `20px` | .work（style.css:104）、.banner（style.css:248）、.mbar（style.css:377）、.podium .pd（style.css:260） | 媒体/列表容器 |
| `18px` | .badge（style.css:212） | — |
| `16px` | .search（style.css:154）、.drop（style.css:152）、.poster（style.css:234）、.slide .mini .cover（style.css:310）、.tabbar a（style.css:191） | — |
| `14px` | .input/.select/.textarea（style.css:141）、.notice（style.css:156）、.sp-item（style.css:267）、.next-steps a/button（style.css:347）、.ppl>div（style.css:357）、.agenda li.now（event.html:10）、.next .poster（index.html:10） | 表单族 |
| `12px` | .ibox（style.css:90）、.qr-mini .qr（style.css:345）、.tl .poster（events.html:26）、.next-steps i（style.css:349）、上传预览 8px 内联 app.js:444 | — |
| `10px` | .topbar nav a（style.css:41）、.poster.sm-poster（style.css:284，特异性 (0,2,0) 覆盖 16px） | 导航项 |
| `8px` | .next-steps i（style.css:349）、.sp-item img（style.css:268） | 小件 |
| `6px` | .progress 与 .rank .bar（style.css:94,256）、.stagebar .st::before（style.css:242） | 进度条 |
| `50%` | .avatar（style.css:77）、.carrows button（style.css:325）、.banner .dot、移动 .topbar .me（style.css:180） | — |
| 其他 | .cnav .dot2 `4px`（22×4px 进度条 style.css:319）、.dots button `8px`（events.html:11）、.cover.c1 .shape `30%`、.cover.c3 .shape `0 0 0 100%`（style.css:123,125） | — |

---

## 5. 边框

| 规则 | 值 | 来源 |
|---|---|---|
| 标准 1px 线 | `1px solid var(--line)`：.card、.work、.badge、.topbar 下边、footer 上边、.faq details 下边、.rank li 下边、.join li 下边（index.html:12）、.agenda li 下边（event.html:7）、.row 下边（admin.html:7）、.teamrow 下边（style.css:359）、.pstats 上边（style.css:221）、分隔线 `.divider`/`.sec-title i`/`.pills .sep`/`.topbar .sep` 为背景色实现（style.css:101,33,73,44） | — |
| 无边框 + 阴影代替 | .btn-ghost、.pill、.search、.seg、.bar select（`border:0`，style.css:62,69,154、events.html:16,19） | 花火「浅控件无边框」语言 |
| 表单边框 | `1px solid var(--line)`，focus 换橙（style.css:141,143） | — |
| 虚线 | .drop `1.5px dashed rgba(20,20,19,.2)` hover 换橙（style.css:152-153）；.card.dashed 继承 .card 边框仅改 `border-style:dashed`（style.css:84）；.sp-item.sp-open `1px dashed rgba(217,119,87,.6)`（style.css:270） | 空态/招募态 |
| 描边按钮 | .btn `border:1px solid transparent`（style.css:58）；.btn-line `box-shadow: inset 0 0 0 1.5px currentColor`（style.css:317，仅 .slide 作用域内定义） | — |
| 叠放描边 | .stack .avatar `border:2px solid var(--surface)` + `margin-left:-8px`（style.css:207） | — |

---

## 6. 阴影与遮罩

| token/值 | 生效值 | 来源 |
|---|---|---|
| `--shadow` | `0 1px 2px rgba(20,20,19,.04), 0 0 0 1px rgba(20,20,19,.05)`（含 1px 描边环） | style.css:7 |
| `--shadow-lg` | `0 12px 40px rgba(20,20,19,.07), 0 0 0 1px rgba(20,20,19,.05)` | style.css:8 |
| 主按钮投影 | 静止 `0 6px 16px rgba(217,119,87,.28)`，hover `0 8px 22px rgba(217,119,87,.38)` | style.css:60-61 |
| toast | `0 8px 30px rgba(0,0,0,.18)` | style.css:172 |
| mbar | `0 12px 30px rgba(0,0,0,.25)` | style.css:377 |
| 海报（深底/轮播） | `0 24px 50px rgba(0,0,0,.4)`（.slide .poster style.css:307）、`0 20px 44px rgba(0,0,0,.5)`（.evhead .poster style.css:333）、`0 14px 32px rgba(20,20,19,.16)`（events.html:9 .feat .poster）、`0 14px 30px rgba(0,0,0,.18)`（.slide .mini .cover style.css:386） | — |
| 吸顶 tabs | `0 8px 12px -10px rgba(20,20,19,.12)` | style.css:389 |
| 遮罩 | .modal `rgba(20,20,19,.35)` + `backdrop-filter: blur(4px)`；.topbar `rgba(250,250,248,.88)` + `blur(14px)`；.tabs `rgba(250,250,248,.94)` + `blur(10px)` | style.css:168,37,389 |

---

## 7. 透明度 / 动效 / z-index

| 项 | 值 | 来源 |
|---|---|---|
| 缓动 | `--ease: cubic-bezier(.2,.8,.2,1)`；未用 ease 的地方写 `linear`（shimmer） | style.css:6,292 |
| 过渡时长 | `.15s`（btn/input/card 链接）、`.18s`（顶栏）、`.2s`（pill/tag/vote/badge 底色）、`.25s var(--ease)`（card/work/badge 位移+阴影）、`.35s var(--ease)`（mbar/fade）、`.5s/.6s var(--ease)`（封面图/装饰形）、`.6s`（排行条宽） | style.css:58,41,70,293,377,288,117,118,257 |
| **级联覆盖（必读）** | `.btn` 初定义 `transition: transform .15s, box-shadow .15s, opacity .15s`（style.css:58）被 style.css:293 `.card,.btn,.badge,.mcard { transition: box-shadow .25s var(--ease), transform .25s var(--ease), background .2s }` 同 specificity 后置覆盖：**最终 .btn 无 opacity 过渡**，disabled 的 opacity 变化为瞬跳 | style.css:58 vs 293 |
| 动画 | `fadeUp .35s`（列表重绘，style.css:288-289；触发 app.js:171）、`pop .35s`（投票，style.css:133-134）、`shimmer 1.4s linear`（骨架，style.css:290-292）、`prog 6s linear`（轮播进度，style.css:321-323）、`pulse 1.6s infinite`（现场状态点，style.css:250-251） | — |
| 不透明度 | 禁用 `.4`（style.css:67）、徽章锁定 `.55`（style.css:216）、页脚小字 `.7`（style.css:53）、封面眉题 `.7`（style.css:119）、封面队名 `.7`（style.css:121）、spark 水印 `.25/.3/.45/.9/.18/.12/.5`（style.css:88,199,218,306,390,224、index 内联）、轮播箭头底 `.9`（style.css:325）、大屏全屏按钮 `.4→1`（screen.html:29） | — |
| reduced-motion | 仅 JS：`matchMedia('(prefers-reduced-motion: reduce)')` 给轮播加 `.paused`（index.html:128）；CSS 无查询 | — |
| z-index | .topbar 40（style.css:37）、.mbar 45（style.css:377）、.tabbar 50（style.css:190）、.modal 100（style.css:168）、.toast 200（style.css:172）、.tabs 5（style.css:339）、.work .stretch 1 / .above,.vote 2（style.css:106-107）、.slide .z 1、.cnav/.carrows 3（style.css:301,318,324）、.cover.auto 文字 1（style.css:384）、大屏 .fs fixed（screen.html:29） | — |

---

## 8. 断点表（全部 media query，无遗漏）

| # | 查询 | 位置 | 关键变化 |
|---|---|---|---|
| 1 | `max-width: 900px` | style.css:176（主壳块） | 顶栏 68→56px、padding 32→16px；logo 22→20px；`nav`/`.sep` 隐藏；`.me` 收成 34×34 圆头像（登录态保留胶囊）；`.only-desktop` 隐藏；`.main` padding `0 16px`、`.page` 上 12px；footer 下留 120px；**`.tabbar` 显示**（fixed 悬浮 3 列）；`.toast` bottom 40→168px；`.g2/.g3/.g4`→1 列，`.keep2`→2 列；`.meta` 4 列→2 列；`.hero` 48→28px 22px、水印 440→220px + opacity .3；`.sec-title` 上 52→36px；modal 变底部 sheet（§10.6） |
| 2 | `max-width: 900px` | style.css:223（社交块） | profile 水印 360→200px、`.phead .acts` 占满行、`.pstats` gap 40→24px、`.badges` auto-fill→2 列、`.badge` 内距 12px 14px→10px、图标 40→32px |
| 3 | `max-width: 900px` | style.css:272（海报/阶段块） | `.stagebar` gap 6→4px、字 13→11px、small 隐藏；`.podium` 三列→单列、`.p1` `order:-1` 置顶 |
| 4 | `min-width: 901px` | style.css:283 | `.tl .ev .poster` 宽高比 1/1→3/4（移动用 1/1，style.css:281） |
| 5 | `max-width: 900px` | style.css:285 | `.next .poster` max-width 74px |
| 6 | `max-width: 900px` | style.css:366（详情/轮播块） | `.slide` 单列、padding `28px 22px 70px`、min-height 440→**520px**、poster 150px 置顶、mini/faces2 置顶改排、`.evhead` 单列、`.cols`/`.wd` 单列、`.rail` 取消 sticky、`.tabs` 吸顶改 `top:96px` + 横向滚动、**`.mbar` 显示**（底部报名条）、`.work.big .cover` min-height 260→200px |
| 7 | `max-width: 900px` | style.css:391（末尾覆盖块） | `.mbar` transform 改为 `translateY(calc(100% + 140px))` + `visibility:hidden`（覆盖 style.css:377 的 `translateY(160%)`）；`.slide` min-height 520→**470px**（覆盖第 6 条）；`.slide.s-paper .spark-bg` 缩小 |
| 8 | `max-width: 900px` | index.html:18（页面内联） | `.wall` 三列 1.3:1:1→两列，`.work.big` 跨整行、副卡标题 24→17px |
| 9 | `max-width: 900px` | index.html:20（页面内联） | `.next` 三列→两列、末项跨整行；`.stats` gap 40→28px |
| 10 | `max-width: 900px` | events.html:32（页面内联） | `.feat` 220px→110px 海报列、gap 32→16px、padding 28→18px、`.feat .h2` 22→18px、`.hide-m` 隐藏、时间线行 84px→64px 海报列、CTA 换行占满 |
| 11 | JS `matchMedia('(max-width: 900px)')` | app.js:285 `isMobile()`、app.js:167 `share()` | 手机端 `openUpload()` 直接 toast 拒绝（app.js:410）；分享走 `navigator.share` |
| 12 | JS `matchMedia('(prefers-reduced-motion: reduce)')` | index.html:128 | 轮播自动播放暂停（仅 JS，无 CSS 查询） |

补充事实：
- **无 1024/768/640/1440 等其他断点**；花火是单一 900/901 双查询结构，`max-width:900` 与 `min-width:901` 之间理论上存在 900.5px 之类的分数视口空隙（仅影响第 4 条的海报宽高比，风险低，迁移建议用单一 `max-width` + 默认桌面值，见 d-conflicts-v1.md C-11）。
- `.tabbar` 桌面 `display:none`（style.css:54）、`.mtop { display:none }`（style.css:55）为**死规则**，HTML/JS 无 `.mtop` 元素，不得迁移。

---

## 9. 顶栏规范（HTML + CSS + JS 三方交叉验证）

### 9.1 DOM 结构（唯一注入点：app.js:302-308 `shell()`）

```
header.topbar
  └ div.in                       ← 唯一子节点，宽容器
     ├ a.brand > img(logo-light.svg)
     ├ nav > a×N                 ← 仅 2 项：首页(index.html/home)、活动(events.html/events)（app.js:289）
     ├ span.sep
     └ span#topMe > a.me         ← 登录态：avatar.sm + .nm；未登录：a.me.login = icon(me) + .nm「登录」（app.js:291-292）
```
- 页面内容由 `shell()` 把 body 既有子节点搬进 `main.main > div.page`（app.js:294-296），并给 body 加 `pg-<key>` 类（app.js:297）。
- 底部 `nav.tabbar` 3 项：首页 / 活动 / 我的（未登录指向 `javascript:openLogin()`，登录后 `paintUser()` 改 href 为 me.html，app.js:309-313、333）。
- `paintUser()`（app.js:329-334）登录/报名后**只重绘顶栏右侧 `#topMe` 与 tabbar 我的项，不刷新页面**。
- 交叉验证结论：**桌面无汉堡、无抽屉；移动无顶栏菜单、无底栏以外的导航层**。CSS（`nav` 在 ≤900px `display:none`，style.css:179）+ JS（`isMobile()` 只用于上传/分享判定，不改顶栏结构，app.js:285）+ HTML（`shell()` 只注入一个 `nav`，无 `button`/checkbox hack）三方一致。

### 9.2 桌面（>900px）

| 项 | 生效值 | 来源 |
|---|---|---|
| 容器 | `position:sticky; top:0; z-index:40`；底 `rgba(250,250,248,.88)` + `backdrop-filter:blur(14px)`；下边 `1px var(--line)` | style.css:37 `.topbar` |
| 内条 | max-width **1120px** 居中、高 **68px**、padding `0 32px`、flex 居中对齐、gap 4px | style.css:38 `.topbar .in`（注意与内容列 1040px 不同宽，内容列比顶栏内内容窄 16px/侧） |
| Logo | 图片高 **22px**、宽自适应 | style.css:39 |
| 菜单项 | `margin-left:auto`、项间 gap 4px；单项高 **36px**、padding `0 14px`、圆角 **10px**、字号 14px/600、色 `var(--muted)`；过渡 `background .18s, color .18s` | style.css:40-41 |
| 菜单 hover/当前 | 底 `var(--fill)`、字 `var(--ink)` | style.css:42-43 |
| 分隔线 | 1×22px、底 `var(--line)`、左右 10px | style.css:44 `.topbar .sep` |
| 账号区 `.me` | 高 36px、padding `0 12px 0 6px`、圆角 999px、gap 8px、14px/600、`var(--muted)`；内含 `.avatar.sm`（26px，style.css:78）+ `.nm`（max-width 120px 省略号，style.css:47）；hover/当前同菜单项 | style.css:45-46 |
| 未登录 `.me.login` | 类名带 `login`，但 `.login` 专属规则全部写在 ≤900px 块内（style.css:183-184），桌面生效值与已登录相同（高 36px、padding `0 12px 0 6px`、圆角 999px），内容为 icon + 「登录」 | app.js:292 |

### 9.3 移动（≤900px）

| 项 | 生效值 | 来源 |
|---|---|---|
| 内条 | 高 **56px**、padding `0 16px` | style.css:177 |
| Logo | 高 **20px** | style.css:178 |
| 菜单/分隔线 | `display:none`（`.topbar nav, .topbar .sep`） | style.css:179 |
| 账号区（已登录） | `margin-left:auto`、padding 0、34×34、圆角 50%、内容居中；`.nm`/`.ic` 隐藏；内层 avatar 30×30、字号 13px → **顶栏只剩 logo + 圆头像** | style.css:180-182 |
| 账号区（未登录 `.me.login`） | `width:auto; height:32px; padding:0 14px; border-radius:999px; box-shadow:var(--shadow); font-size:13px; color:var(--ink)`，`.nm` 恢复 `display:inline` → 显示「登录」胶囊 | style.css:183-184 |
| 底部 Tab `.tabbar` | fixed、左右 12px、下 `calc(12px + env(safe-area-inset-bottom))`、z-index 50、底 `var(--surface)`、圆角 24px、`--shadow-lg`、padding `8px 6px`、`grid-template-columns: repeat(3,1fr)`、`align-items:end` | style.css:190 |
| Tab 单项 | 纵向 flex、gap 2px、字 11px/600、`var(--muted)`、padding `4px 0`、圆角 16px；图标 `b` 24px 高网格居中（图标本体 20px，style.css:21）；**选中：字/图标 `var(--orange)` + 底 `var(--orange-soft)`**（与桌面 ink 选中语言不同） | style.css:191-193 |

### 9.4 sticky 与层级行为

| 层 | 行为 | 来源 |
|---|---|---|
| 顶栏 | sticky top 0，z 40，毛玻璃 | style.css:37 |
| 页内锚点 tabs（event.html） | 桌面 `sticky; top:0; z-index:5` → 被 z 40 的顶栏盖住，等效「滚走」；移动改 `top:96px`（56px 顶栏 + 40px 空隙）并横向滚动 | style.css:339、376；底/投影后置覆盖 style.css:389（`rgba(250,250,248,.94)`+blur10 替换 `var(--bg)`） |
| 锚点偏移 | `.cols section { scroll-margin-top:60px }` — **小于桌面顶栏 68px**，移动下也小于 96px tabs 顶 | style.css:342（源站缺陷，见 d-conflicts-v1.md C-07） |
| 右侧操作栏 `.rail` | 桌面 `sticky; top:20px`，gap 14px；移动 `position:static` | style.css:337-338、375 |
| 底部报名条 `.mbar` | fixed、下 `calc(86px + env(safe-area-inset-bottom))`、z 45、底 `var(--ink)`、字白、圆角 20px、padding `10px 10px 10px 18px`、`shadow 0 12px 30px rgba(0,0,0,.25)`；初始位移由 style.css:392 后置覆盖为 `translateY(calc(100% + 140px)) + visibility:hidden`，`.show` 时 `visibility:visible`；出现条件 `isMobile() && mbar.innerHTML`（event.js:141 spy） | style.css:377-380、392-393、event.js:64-67,136-143 |
| toast | 桌面 bottom 40px；移动 168px（避让 tabbar+mbar）；显示 2600ms 后隐藏（app.js:340） | style.css:172-173,194 |

---

## 10. 组件规范

### 10.1 按钮

| 变体 | 生效值 | 来源 |
|---|---|---|
| 基类 `.btn` | inline-flex 居中、gap 6px、高 **40px**、padding `0 18px`、圆角 999px、字 14px/600、边框 1px transparent、`white-space:nowrap`、cursor pointer；transition 被 style.css:293 后置覆盖（§7） | style.css:58 |
| `.btn-primary` | 底 `var(--orange)`、字 `#fff`、投影 `0 6px 16px rgba(217,119,87,.28)`；hover 投影 `.38`（底色不变） | style.css:60-61 |
| `.btn-ghost` | 底 `var(--surface)`、字 `var(--ink)`、`--shadow`；hover 升 `--shadow-lg` | style.css:62,65 |
| `.btn-ink` | 底 `var(--ink)`、字 `#fff`；hover 底 `var(--ink-2)` | style.css:63-64 |
| `.btn-light` | 底 `#fff`、字 `var(--ink)` — **仅 `.slide` 作用域定义**（style.css:316），迁移需提升为全局变体 | — |
| `.btn-line` | 透明底 + `inset 0 0 0 1.5px currentColor`，字继承 — 同样仅 `.slide` 作用域（style.css:317） | — |
| `.btn-sm` | 高 **32px**、padding `0 14px`、字号 13px | style.css:66 |
| 大号 CTA（无类） | 高 **46px**、宽 100%，元素内联实现：event.js:51（报名）、event.js:171（报名弹窗提交） | 推导值：可命名 `.btn-lg` |
| `:active` | `scale(.97)` | style.css:59 |
| `[disabled]` | opacity .4、cursor not-allowed、去投影 | style.css:67；用例 event.js:18、admin.html:62 |
| 伪按钮（禁迁） | `<span class="btn btn-ghost" style="cursor:default">`（work.html:32）为非交互元素伪装按钮，违反 RWD-04，迁移必须换成真实禁用按钮或纯文本 | — |

### 10.2 卡片

| 变体 | 生效值 | 来源 |
|---|---|---|
| `.card` | 底 `var(--surface)`、边 1px `var(--line)`、圆角 24px、padding 24px | style.css:82 |
| 通用过渡 | style.css:293 给 `.card` 加 `box-shadow .25s / transform .25s / background .2s` | — |
| `.card.soft` | 底 `var(--fill)`、边透明 | style.css:83 |
| `.card.dashed` | 边框改虚线、文字居中、padding `40px 24px` — **空态标准容器** | style.css:84；用例 events.html:96、works.html:26、me.html:20,34、app.js:258,263,267,269 |
| `a.card`（可点卡） | hover `--shadow-lg` + `translateY(-2px)` | style.css:85-86 |
| `.card.hero` / `.hero` | padding 48px（覆盖 .card 的 24px）、`overflow:hidden`、装饰 spark 水印 440px 右上 | style.css:87-88；移动 padding `28px 22px`、水印 220px/opacity .3（style.css:198-199） |
| 作品卡 `.work` | 圆角 20px、边 1px、纵向 flex、`overflow:hidden`；hover `--shadow-lg` + `translateY(-3px)`；`.stretch` 绝对覆盖整卡为唯一主链接（z 1），`.above`/`.vote` z 2 浮上；`.body` padding `14px 16px 16px`、gap 6px、说明 13px 两行截断；`.foot` 上 8px、两端对齐 | style.css:104-110；结构 app.js:361-375 `workCard()` |
| `.work.big` | cover 高度改 `flex:1; min-height:260px`（移动 200px，style.css:381）、`.body { flex:none }`（style.css:385）；**`.work.big .cv-title { font-size:34px }`（style.css:114）为死规则**：被 style.css:126 `.cover.big .cv-title { clamp(30px,4vw,52px) }` 同特异性后置覆盖 | — |
| 成员卡 `.mcard` | 纵向 flex，`b` 15px，底部统计 `margin-top:auto`（app.js:217-225 内联布局） | style.css:209-210 |
| 徽章卡 `.badge` | 边 1px、圆角 18px、padding `12px 14px`、图标圆 40px 橙浅底；hover 上移 2px + `--shadow-lg`；`.lock` opacity .55 | style.css:212-217、294 |
| 活动卡 `.gcard`（events.html:29-31） | padding 0、`overflow:hidden`、海报 4:3 圆角 0、`.body` padding `16px 18px 18px` gap 8px | 页面级变体 |
| 行卡 `.trail`（style.css:222）、`.row`（admin.html:7） | 见 §10.7 | — |

### 10.3 输入框与表单

| 项 | 生效值 | 来源 |
|---|---|---|
| `.input` / `.select` / `.textarea` | 宽 100%、高 **44px**、padding `0 14px`、圆角 **14px**、边 1px `var(--line)`、底 `var(--bg)`、字色 `var(--ink)`、outline none；transition `border-color .15s, box-shadow .15s` | style.css:141 |
| `.textarea` | 高 **96px**、padding `12px 14px`、`resize:vertical` | style.css:142 |
| `:focus` | 边 `var(--orange)`、环 `0 0 0 3px rgba(217,119,87,.15)`、底 `#fff` | style.css:143 |
| `.input.err` | 边 `var(--orange)`、底 `var(--orange-soft)`（与 focus 共用边色） | style.css:144 |
| 字段容器 `.field` | label 13px/700、下距 8px；必填 `em` 橙色、左距 4px；`small` 12px、上距 6px、`var(--muted)` | style.css:138-140 |
| `.form` | grid、gap 18px | style.css:137 |
| 多选 chip `.chips` | 隐藏原生 input（style.css:147），`span` 高 36px、padding `0 14px`、圆角 999px、底 `var(--fill)`、13px/600；`:checked + span` 底 `var(--orange)` 字白 | style.css:145-149；用例 me.html:38 |
| 复选 `.check` | 13px、gap 10px、input 16px、`accent-color: var(--orange)`、上偏 3px | style.css:150-151 |
| 拖拽上传 `.drop` | `1.5px dashed rgba(20,20,19,.2)`、圆角 16px、padding 24px、居中、底 `var(--bg)`；hover 边橙 | style.css:152-153；用例 app.js:428 |
| 搜索框 `.search` | 高 44px、padding `0 16px`、圆角 **16px**、底 `var(--surface)`、`--shadow`、无边框、图标 + input（无边框无底、字 14px） | style.css:154-155 |
| 提示条 `.notice` | padding `12px 16px`、圆角 14px、字 13px、`var(--orange-d)` 底 `var(--orange-soft)` | style.css:156；用例 works.html:10、event.js:109 |
| 只读输入 | 元素内联 `background:var(--fill)` 覆盖 `var(--bg)` | event.js:169 |
| 侧栏窄按钮 | `width:100%; margin-top:8px/12px` 内联 | event.js:58,62 |

### 10.4 筛选与下拉（三种并存，勿混用）

| 控件 | 生效值 | 来源 |
|---|---|---|
| 筛选 pill `.pills`/`.pill` | 容器 flex wrap gap 8px；单项高 **32px**、padding `0 14px`、圆角 999px、13px/600、底 `var(--surface)`、`--shadow`、无边框；hover 底 `var(--fill)`；**选中 `.on` 底 `var(--ink)` 字 `#fff`**；过渡 `background .2s var(--ease), color .2s`（style.css:70 后置补充）；组内分隔 `.pills .sep` 1×18px | style.css:68-73；用例 events.html:87、works.html:22、admin.html:30,38-39 |
| 分段器 `.seg` | 容器 inline-flex、底 `var(--surface)`、`--shadow`、圆角 999px、padding 3px；按钮高 **28px**、padding `0 12px`、无边框、圆角 999px、13px/600、`var(--muted)`；`.on` 底 `var(--ink)` 字白 | events.html:16-18（页面内联块，晚于 style.css） |
| 原生 `select`（工具栏内） | **`.bar select` 覆盖 token 版**：高 **34px**、圆角 999px、`border:0`、`--shadow`、padding `0 12px`、13px、底 `var(--surface)`（token 版 `.select` 为 44px/圆角 14/带边/底 `var(--bg)`，仅用于弹窗表单） | events.html:19 vs style.css:141 |
| 搜索 + 筛选工具栏 `.bar` | flex wrap gap 10px、下距 8px；`.search` 占 `flex:1; min-width:200px` | events.html:14-15 |
| 筛选区位置 | `.page-head` → 推荐位 → `.bar`（搜索/类型/排序/视图切换）→ `.pills`（状态筛选，上距 12px 下 8px）→ 列表 | events.html:39-50 |

### 10.5 标签、头像、徽章

| 控件 | 生效值 | 来源 |
|---|---|---|
| `.tag` | 高 **24px**、padding `0 10px`、圆角 999px、12px/600、底 `var(--fill)` 字 `var(--muted)`；只读状态，不可点击 | style.css:74 |
| `.tag.hot` | 底 `var(--orange-soft)` 字 `var(--orange-d)`（高亮/进行中） | style.css:75 |
| `.tag.ink` | 底 `var(--ink)` 字白、`var(--en)`、`.02em`（场次编号） | style.css:76 |
| `.tag.warn` | 底 `#FFF4D6` 字 `#8A6400` | style.css:232 |
| 深底标签覆盖 | `.evhead .tag { background:rgba(255,255,255,.1); color:rgba(255,255,255,.85) }`、`.evhead .tag.hot { background:var(--orange); color:#fff }` | style.css:331-332 |
| 内联覆盖 | index.html:89 `background:var(--orange)`/`rgba(255,255,255,.12)`（轮播深底） | — |
| `.avatar` | 36px 圆、底 `var(--orange)` 字白、字 15px/700；`.sm` 26px/12px；`.lg` 72px/28px | style.css:77-79 |
| 头像色轮换 | `.slide .faces2 .avatar:nth-child(3n+1)` ink / `3n+2` orange / `3n` paper 字 ink | style.css:315 |
| `.stack` 叠放 | 左移 -8px + 2px 白边，首元素归零 | style.css:206-208 |
| 徽章 `.badge` | 见 §10.2；图标格 40px 圆、18px/800 | style.css:212-213 |

### 10.6 弹层、toast、移动报名条

| 项 | 生效值 | 来源 |
|---|---|---|
| 遮罩 `.modal` | fixed 全屏、z 100、底 `rgba(20,20,19,.35)`、`blur(4px)`、居中、padding 20px；`.show { display:flex }` | style.css:168-169 |
| 内容盒 `.box` | 宽 100%、max-width **440px**、max-height 90vh、overflow auto、底 `var(--surface)`、圆角 24px、padding **30px**、`--shadow-lg` | style.css:170 |
| 关闭钮 `.x` | 绝对定位 `right:18px; top:14px`、24px、无边框、`var(--muted)` | style.css:171 |
| 弹窗文案结构 | `.kicker`（眉题）→ `.h2`（标题，下距 6px）→ `.muted` 13px（说明，下距 20-22px）→ `.form` → `.btn-primary`（主操作在最后） | app.js:315-326、event.js:163-174、me.html:9-15 |
| 移动 sheet | `align-items:flex-end; padding:0`；`.box` 圆角 `24px 24px 0 0`、max-height **92vh**、padding `26px 20px 32px` | style.css:201-202 |
| toast | fixed 水平居中、bottom 40px（移动 168px）、底 `var(--ink)` 字白、padding `10px 20px`、圆角 999px、14px/600、z 200、投影；2600ms 自动关（app.js:340） | style.css:172-173、194 |
| `.mbar`（移动底部报名条） | 见 §9.4；内容 `small` 11px `rgba(255,255,255,.6)` + `b` 14px + 右侧 `.btn-sm` | style.css:377-380、event.js:66-67 |
| 焦点/滚动锁 | 源站无焦点陷阱、无 Esc 关闭、无滚动锁 — 迁移按 CTL-04/RWD-04 补齐（不迁移源行为） | style.css 全文无相关规则 |

### 10.7 列表行与「表格」（花火无 `<table>`，admin 即行列表）

| 项 | 生效值 | 来源 |
|---|---|---|
| 行容器 `.row` | flex、wrap、gap 12px、居中对齐、padding **14px 0**、下边 1px `var(--line)`、末行去边 | admin.html:7-8 |
| `.who` | `flex:1; min-width:200px`（姓名 15px 加粗 + 13px muted 说明 + 12px muted 元信息） | admin.html:9、admin.html:45-46 |
| 行内状态 | `.tag`（approved→hot、pending→warn、其余默认）+ 行尾 `.btn-ghost .btn-sm`/`.btn-primary .btn-sm` 操作 | admin.html:47-50,55-57 |
| 分组标题 | `secTitle('报名名单 · N 人', 操作按钮)`（app.js:337）— **计数进标题、操作在右侧** | admin.html:41,52 |
| 汇总行 | `.muted` 13px 一段文字列举各状态计数 | admin.html:42 |
| 阶段条 `.stagebar` | grid 5 列、gap 6px、单项 `padding-top:18px`、字 13px；顶部 6px 圆角条：未到 `var(--fill)`、已完成 `var(--ink)`、当前 `var(--orange)`；`small` 12px `var(--en)` muted；移动字 11px、small 隐藏、gap 4px | style.css:240-247、273-274 |
| 排行 `.rank` | `li` grid `34px 1fr 70px`、gap 12px、padding `10px 0`、下边线；`.no`/`.n` `var(--en)` 18px/800、前三名 `.no` 橙；`.bar` 高 6px 圆角 6px 底 `var(--fill)`、填充橙、`transition: width .6s` | style.css:252-258 |
| 紧凑排行（侧栏） | 元素内联覆盖：`grid-template-columns:24px 1fr 40px`、`.no`/`.n` 15px、`b` 13px | event.js:57 |
| 领奖台 `.podium` | grid `1fr 1.15fr 1fr`、gap 12px、底对齐；`.pd` 底 `var(--fill)` 圆角 20px padding 18px；`.p1` 底 `var(--orange-soft)` padding `28px 18px`；`.rk` 13px/800 `var(--en)` 橙深 | style.css:259-263 |
| 赞助位 `.sp-item` | inline-flex gap 8px、padding `8px 12px`、圆角 14px、底 `var(--fill)`、13px/700、`small` 11px/500 muted；`.sp-open` 透明底 + 橙虚线 + 橙深字 | style.css:267-270 |

### 10.8 轮播、指示器与分页推导

| 项 | 生效值 | 来源 |
|---|---|---|
| 首页轮播 `.carousel` | 圆角 28px、底 `var(--ink)`、`overflow:hidden`；`.track` flex 横向 scroll、`scroll-snap-type:x mandatory`、隐藏滚动条 | style.css:297-299 |
| `.slide` | `flex:0 0 100%`、`scroll-snap-align:start`、min-height **440px**（移动先 520px 被 style.css:394 后置覆盖为 **470px**）、padding 48px（移动 `28px 22px 70px`）、grid `1fr auto`、gap 40px；四种底：s-paper/s-ink/s-orange/s-white | style.css:300-305、367、394 |
| 深底文字 | `.slide.s-ink .muted { color:rgba(255,255,255,.62) }`、`.s-orange .muted { rgba(255,255,255,.8) }` | style.css:303-304 |
| 指示器 `.cnav .dot2` | 22×**4px** 圆角条、底 `rgba(128,128,128,.35)`、内部 `i` 用 `prog 6s linear` 从 0 宽涨满表示进度；`.on` 重置动画（`void offsetWidth` 重排技巧 app.js:118）；指示器颜色随帧用 JS 设 `#cnav` 的 `style.color`（index.html:119） | style.css:318-323 |
| 箭头 `.carrows button` | 40×40 圆、底 `rgba(255,255,255,.9)`、`--shadow`、字 18px；hover 底 `#fff` + `scale(1.06)`；移动 36×36 | style.css:324-326、372 |
| 自动播放 | 6s（index.html:121），hover/touch 暂停（index.html:123-126），`prefers-reduced-motion` 暂停（index.html:128），支持键盘左右键（**全局 window 监听，源站缺陷**，index.html:127） | — |
| 活动页海报轮播 `.feat` | 卡片 grid `220px 1fr`、gap 32px、padding 28px、海报 `0 14px 32px rgba(20,20,19,.16)`；移动 110px/16px/18px；指示器 `.dots`：8px 圆点，`.on` 变宽 24px 橙色胶囊、`transition: width .2s`；自动 5s（events.html:80） | events.html:8-12、33-35 |
| **分页（无参考）** | 花火全部列表无分页控件（活动/作品一次渲染全部）。推导值：数字分页用 `.pill` 语言（高 32px、圆角 999px、当前态底 `var(--ink)` 字白、hover 底 `var(--fill)`），「上一页/下一页」用 `.btn-ghost .btn-sm`，页码间 gap 8px，容器 `.pills`；大列表建议「加载更多」用 `.btn-ghost` 宽 100% | 推导值 |

### 10.9 投票与进度

| 项 | 生效值 | 来源 |
|---|---|---|
| `.vote` | inline-flex gap 4px、高 **32px**、padding `0 14px`、圆角 999px、无边框、底 `var(--fill)`、13px/**800**/`var(--en)`；hover 底 `var(--orange-soft)` 字 `var(--orange-d)`；`.on` 底 `var(--orange)` 字白；`.big` 高 48px padding `0 24px` 字 16px；`.static` 不可点（底 fill、字 muted）；点击加 `.pop`（`pop .35s`，40% 时 `scale(1.18)`） | style.css:129-134、233 |
| 投票业务规则 | 仅 vote 阶段可点、每人 3 票、不投自己（app.js:384-403），票数用 `▲ N` | — |
| `.progress` | 高 **6px**、圆角 6px、底 `var(--fill)`、`overflow:hidden`；`i` 100% 高、底 `var(--orange)`、圆角 6px | style.css:94-95 |
| 进度可读文本 | 深底内联 `background:rgba(255,255,255,.15)`；配文「已有 N 人报名 · 还剩 M 个名额」 | index.html:92-93、event.js:50 |
| 报名/审核状态映射 | pending 待确认（tag.warn）、approved 已确认（tag.hot）、rejected 未通过（默认 tag）、waitlist 候补中（REG_TEXT app.js:119） | admin.html:47 |

---

## 11. 版型推导规则（花火无对应页型，标注「推导值」）

以下为 community 独有页型在同一视觉语言下的版型推导。所有值标注「推导值」，验收时不得当源测量值引用。

### 11.1 管理表格（对应 community 后台/审核/数据工具；SPC-02）

- 花火 admin.html **没有 `<table>`**，只有 `.row` 行列表（admin.html:7-9）。列数 ≤4 且行内可操作时优先沿用行列表版型（`.row`：padding 14px 0、gap 12px、下边线、`.who flex:1 min-width:200px`）。
- 列数 >4 的真表格（推导值）：表头用 12px/600 `var(--muted)`、`padding:10px 14px`、下边 1px `var(--line)`；表体行 14px、`padding:12px 14px`、下边 1px `var(--line)`、hover 底 `var(--fill)`；数值列用 `var(--en)`；容器外包 `.card`（圆角 24px、padding 0、`overflow:hidden`，参考 `.gcard` events.html:29 的「去内距 + 圆角裁切」做法）；窄屏整表横向滚动、卡片壳不撑宽（与 SPC-02 验收一致）。
- 行内操作统一 `.btn-ghost .btn-sm` / `.btn-primary .btn-sm`，危险操作用 `.tag.warn` 标注状态而非红底按钮（花火无红色系）。
- 顶部统一 `.page-head` + `.pills` 范围切换（admin.html:14 的事件选择器即此版型）。

### 11.2 编辑器 / 长文创作（无参考）

- 版心沿用 `.page` max-width 1040px（style.css:49）；正文书写区（推导值）：内容列再收窄到 **720px** 居中（按 `.hero-title` 可读行长与 `.pstats gap 40px` 推导，花火最长的文本行 `max-width:560px` 见 app.js:246，可作宽松上限参考）。
- 工具条（推导值）：吸顶用 `.tabs` 语言（高 36px 项、圆角 999px、选中 ink），工具按钮用 `.pill`（32px）；分隔用 `.divider`（style.css:101）。
- 编辑区输入面（推导值）：底 `var(--surface)`、边 1px `var(--line)`、圆角 24px、内距 24px、focus 边橙 + `0 0 0 3px rgba(217,119,87,.15)`（继承 §10.3 focus 语言）。

### 11.3 长表单 / 多步流程（认证、创建、申请；SPC-01）

- 步骤指示（推导值）：直接复用 `.stagebar`（style.css:240-247）5 段语言，少于 5 步时保持 `grid-template-columns:repeat(n,1fr)`，已完成 `var(--ink)`、当前 `var(--orange)`、未到 `var(--fill)`。
- 分步容器（推导值）：每步一张 `.card`（圆角 24px、padding 24px），步骤间 `.form` gap 18px；字段组标题用 `.field label`（13px/700）；辅助说明 `.field small`（12px muted）。
- 主操作统一 46px 宽 100%（推导值，源自 event.js:51/171 的内联用法）；次操作 `.btn-ghost`。
- 校验错误：字段级 `.input.err` + `.field small` 说明（橙系），**不引入红色**；整页错误用 `.notice`（style.css:156）。

### 11.4 设置页（账号/组织/通知偏好；SPC-01/02 混合）

- 区块结构（推导值）：`secTitle(区块名)`（style.css:31-34）→ `.card` → 内部 `.row` 行列表（admin.html:7 语言：每行 label + 当前值 + 右侧 `.btn-ghost .btn-sm`「修改」）。
- 危险区（推导值）：单独 `.card`，行内动作文字用 `var(--orange-d)`（花火唯一的「警示」语义色对 `#FFF4D6/#8A6400` 留给状态标签，不用作按钮底色）。
- 开关/选项（推导值）：布尔项用 `.check`（style.css:150-151，`accent-color: var(--orange)`）；多选项用 `.chips`（style.css:145-149，选中橙底白字）。

---

## 12. 迁移注意事项（源站缺陷与死规则，禁止照搬）

| 项 | 事实 | 处理建议 |
|---|---|---|
| `.btn` opacity 过渡丢失 | style.css:293 后置覆盖 style.css:58 的 transition 列表，disabled opacity 瞬跳 | community 实现显式包含 `opacity .15s` |
| `.work.big .cv-title` 死规则 | style.css:114 被 style.css:126 同特异性后置覆盖 | 不迁移 34px，取 `clamp(30px,4vw,52px)` |
| `.mtop` 死规则 | style.css:55 定义但无元素使用 | 不迁移 |
| `scroll-margin-top:60px` 不足 | 桌面顶栏 68px、移动 tabs 吸顶 96px，锚点标题会被遮挡（style.css:342） | 按 RWD-02 验收要求取 `max(68px, 96px + tabs 高)`，登记于 d-conflicts-v1.md C-07 |
| 轮播全局方向键 | index.html:127 在 window 上监听 ArrowLeft/Right，输入框内也会切帧 | 按 RWD-04 限定作用域，禁止整页捕获 |
| 非交互元素伪装按钮 | work.html:32 `<span class="btn btn-ghost" style="cursor:default">` | 换真实 disabled 按钮 |
| `any 4 位验证码` 演示逻辑 | app.js:322、event.js 无校验 | 禁止迁移（SPC-01 已明令） |
| `.evhead .spark-bg` 顶层覆盖 | style.css:390 覆盖 style.css:335 与移动块，最终 `width:300px; right:230px; top:-150px; opacity:.18` 全端生效 | 取最终值 |
| 大屏页 `!important` | screen.html:22,26 `.rank .muted`/`.podium .pd p` 用 `!important` 压制 | 投影页单独样式域，勿混入全局 |
| 单断点的分数视口空隙 | `max-width:900` + `min-width:901` 在 900.5px 之类视口两者皆不命中（仅 style.css:283 海报比例） | community 用单一 max-width + 默认桌面值 |

