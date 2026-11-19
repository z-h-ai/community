# a-mapping-v1 · 角色 A 架构/数据流/交互审计（垂直链 P070→P088→P081→P086→P084 + 共享壳）

| 字段 | 值 |
|---|---|
| 工单 | AUDIT-A-01 |
| 基线 SHA | `700a74e1e8957305dcc7ea1c592e484b4581fcbe`（branch `feature/huahuo-full-ui`，已核对 `git rev-parse HEAD` 一致） |
| 证据等级 | **全部为静态推导（读源码）**；无运行证据。运行验证项统一进 §5 待探针 |
| 工具 | 人工沿代码追踪为主；`trace-page.py '/events/[eventId]'` 用于交叉核对 P081 数据端点与 NAV 候选（结论一致，并补充了 Hero/Sidebar/MobileCTA 的 NAV 边） |
| 路径约定 | SRC = `apps/web/src`；所有行号以基线 SHA 为准 |

---

## 0. 对象归属基线（以 community 真实模型为准）

先读模型再下结论。以下为静态读取结果，是全文归属判定的依据。

### 0.1 Prisma 实体（packages/lib-server/src/database/prisma/schema.prisma）

- **EventProjectSubmission**（schema.prisma:2140-2176）：`id` cuid 主键；外键 `eventId`→Event(cascade)、`projectId`→Project(cascade)、`userId`→User(cascade)（提交者，非队长）；自身字段 `title`/`description`/`demoUrl`/`sourceCode`/`presentationUrl`、`status: SubmissionStatus(SUBMITTED|UNDER_REVIEW|APPROVED|REJECTED|AWARDED)`（:2188-2196）、评分 `judgeScore/audienceScore/finalScore`、**`projectSnapshot Json`（提交时快照，:2170）**、`awards ProjectAward[]`；**`@@unique([eventId, projectId])`（:2174）同一活动同一作品只能提交一次**；`@@map("event_project_submission")`。**数据库没有名为 `submissionId` 的列**。
- **Event**（:761-885）：`organizerId`→User、`organizationId`→Organization?（可空）、`shortId`（nanoid 8，unique，:763）、`type EventType`、`status EventStatus`、开关 `registrationOpen/submissionsOpen/votingOpen`（均 default true，:811-813）、**`showVotesOnGallery Boolean default true`（:820）**、**`submissionsEnabled Boolean?`（:805，null=按旧默认 HACKATHON+requireProjectSubmission）**、`requireProjectSubmission`、`hackathonConfig Json`、`submissionFormConfig Json`。
- **Project**（:487-563）：`userId`→User（作品所有者=队长来源）、`members ProjectMember[]`、`communityUseAuth Boolean default false`（:526）、`customFields Json?`、`screenshots String[]`、`shortId`。**Project 是活的实体，ETS.projectSnapshot 才是快照**。
- **ProjectMember**（:567-579）：`role: 'LEADER'|'MEMBER'` 字符串，`@@unique([projectId, userId])`。
- **Organization**（:313-357）：`slug unique`、`isPublic Boolean default true`；与 Event 是 `organizationId` 可空外键。
- **User**（:21-…）：`username unique`、`role String?`、`banned`；提交者/队长/报名者都是 User。
- **ProjectVote**（:599）：投票落在 Project 上（带 eventId），票数不是 ETS 的列。
- **EventRegistration**（:1094）：报名状态机（APPROVED/PENDING/WAITLISTED/REJECTED/CANCELLED，见 MyEventsListContent.tsx:60）。

### 0.2 DTO `EventSubmission`（apps/web/src/features/event-submissions/types.ts:68-95）与 Prisma 行的映射（serializeSubmission，apps/web/src/server/routes/event-projects.ts:1302-1460）

| DTO 字段 | 实际来源 | 锚点 |
|---|---|---|
| `id` 与 `submissionId` | **同值，均为 EventProjectSubmission 的 cuid 主键**（`submissionId: submission.id`） | event-projects.ts:1381-1382 |
| `name` | **活 Project.title**，非快照、非 ETS.title | :1383 |
| `tagline/description/demoUrl` | 活 Project.tagline/description/url | :1384-1386 |
| `communityUseAuthorization` | Project.communityUseAuth | :1387 |
| `status` | ETS.status 原样 | :1388 |
| `voteCount/baseVoteCount/manualVoteAdjustment` | `project._count.votes + project.customFields.manualVoteAdjustment`，clamp ≥0（getVoteStats） | :1187-1195 |
| `rank` | 仅列表接口按 voteCount 排序时计算传入 | :254-260 |
| `coverImage` | Project.attachments 首图 → Project.screenshots[0] 回退 | :1336-1340 |
| `attachments` | **Project.attachments（活实体）**，URL 经 storage public 前缀补全 | :1326-1334 |
| `teamLeader` | **Project.user（作品所有者）**，role 固定 'LEADER' | :1399-1417 |
| `teamMembers` | Project.members 去掉 leader（ProjectMember），teamSize=1+N | :1306-1310、:1418-1435 |
| `submitter` | ETS.user（报名并提交的那个 User） | :1436-1449 |
| `event` | ETS.event 摘要（id/title/startTime/endTime） | :1450-1455 |
| `awards` | ETS.awards→ProjectAward→Award | :1456- |
| `customFieldAnswers/customFields` | **Project.customFields**（活实体），按 submissionFormConfig 过滤 publicVisible；私有字段仅事件管理员可见 | :1341-1371 |

**结论（对 mock Agent 的硬约束）**：fixture 的 `submissionId` 必须等于 `id`；`name/teamLeader/attachments/voteCount` 都要从**活 Project 侧**给出并自洽；`projectSnapshot` 存在于 Prisma 但**当前序列化器完全不读它**——快照与活数据并存，fixture 需两者都备（快照是否应被消费＝待探针 P-08）。

### 0.3 投稿公共可见性三重门槛（服务端，静态确认）

1. 列表 `GET /api/events/:eventId/submissions`（event-projects.ts:161-267）：`status ∈ {SUBMITTED,UNDER_REVIEW,APPROVED,AWARDED}`（:18-23 PUBLIC_SUBMISSION_STATUSES，REJECTED 不出）∧ `project.communityUseAuth = true`（:200-202）∧ 提交者在本活动有有效报名（:203-211）。
2. 详情 `GET /api/submissions/:submissionId`（event-projects.ts:281-296）：`project.communityUseAuth || canManageSubmission`，否则 404；`fetchSubmissionByIdOrThrow`（:1150-1161）还要 `isEventSubmissionsEnabled(submission.event)`，否则 404。
3. `isEventSubmissionsEnabled`（apps/web/src/features/event-submissions/utils/is-event-submissions-enabled.ts）：`submissionsEnabled` 非 null 时按布尔；否则 `type==='HACKATHON' || requireProjectSubmission`。

---

## 1. 五页垂直链 mapping

### 1.1 P070 首页 `/`

| 项 | 结论（静态推导） |
|---|---|
| entry | SRC/app/(main)/(public)/(home)/page.tsx:3-5，5 行，直接渲染 `<LandingPageSections />`，**无 metadata、无 session、无数据读取** |
| layout_chain | root(app/layout.tsx) → (main) → (public)（无 (home) 层 layout，(home)/ 目录只有 page.tsx + __tests__） |
| metadata 来源 | 仅根 `app/layout.tsx:28-34`：`title.absolute/default = config.appName`，template `%s | appName`；本页无 title → 显示 `config.appName` |
| 数据提供方 | **无任何服务端/客户端查询**。九个 section 全部为 i18n 文案（next-intl `hero/warmCommunity/features/featuredProjects/communityChapters/callToActionV2/partners/faq/joinCommunity`）+ 写死数组 + 静态图片 |
| 写死数据 | `Hero.tsx:7-11` COMMUNITY_METRICS 3 条；`FeaturedProjects.tsx:27-67` 3 个项目（ShipAny/映壳/Mighty AI）含写死 founder；`CommunityChapters.tsx:14-36` 深圳/杭州/北京 3 城市统计；`JoinCommunity.tsx:5-9` totalProjects 100 / totalEvents 200 / totalMembers 6000 |
| 身份信号 | 无（未用 useSession）；登录态只影响共享壳（AppSidebar/TabBar） |

出边六分类（全部浏览/外部/无操作，**无状态边、无写边、无守卫边**）：

| 动作 | 分类 | 起始 → 目标 | 锚点 |
|---|---|---|---|
| Hero 主 CTA | 浏览 | `/` → `/auth/login` | Hero.tsx:55 |
| Hero 次 CTA | 浏览 | `/` → `/docs` | Hero.tsx:66 |
| WarmCommunity CTA | 浏览 | `/` → `/events` | WarmCommunity.tsx:71 |
| Features 三卡 | 浏览(带参) | `/` → `/events?type=demo-inn|hackathon|cowork` | Features.tsx:15,25,35,106；**`type` 参数 P088 不消费（见 F-08）** |
| Features CTA | 浏览 | `/` → `/events` | Features.tsx:125 |
| FeaturedProjects CTA | 浏览 | `/` → `/projects` | FeaturedProjects.tsx:217 |
| CommunityChapters CTA | 浏览 | `/` → `/orgs` | CommunityChapters.tsx:172-178 |
| CallToAction 三卡 | 浏览 | `/` → `/events`,`/orgs`,`/projects` | CallToAction.tsx:10-28,88-94 |
| FAQ「查看指南」 | 浏览 | `/` → `/docs/hackathon-guide` | FAQ.tsx:27-32 |
| FAQ 加入活动 | 浏览 | `/` → `/events` | FAQ.tsx:131-137 |
| FAQ 邮件咨询 | 外部 | mailto:contact@z-h-ai.com | FAQ.tsx:138-143 |
| JoinCommunity 二维码 | 无操作 | 仅静态图片 `/images/wechat_official_qr.jpg` | JoinCommunity.tsx:85-105 |
| 轮播圆点（FeaturedProjects/CommunityChapters） | 状态 | 本地 useState 滚动，不改 URL | FeaturedProjects.tsx:203-212、CommunityChapters.tsx:153-162 |

权限分支：无页面级权限；空态五类全部不适用（静态内容页）。

组件区域四分类：
- a) 复用：九个 section 组件本身、glass-panel 视觉体系、Accordion(UI)。
- b) 有组件缺数据：**无真实数据区块**——FeaturedProjects/CommunityChapters/JoinCommunity 都是写死数组，若迁移要求「full 社区样本」需 mock 侧提供真实投影后改接（当前代码路径不读库）。
- c) 需补充：**「近期活动」区块不存在**。页卡验收「点击近期活动到 ev-lab」现状无对应 UI；「作品墙使用投稿 ID」现状无作品墙。需新增两个数据区块（数据来源见 §4 合同 A-01/A-02），或把 WarmCommunity CTA 目标改造为具体活动。
- d) 待验证：各 section 在 390/1440 的断点表现、轮播 snap 行为。

### 1.2 P088 活动发现 `/events`

| 项 | 结论（静态推导） |
|---|---|
| entry | SRC/app/(main)/(public)/events/page.tsx:18-26。`export const dynamic="force-dynamic"; revalidate=0`（:7-8） |
| layout_chain | root → (main) → (public) |
| metadata | page.tsx:10-16 `generateMetadata` → `t("tab_nav.events")` → 实际标题「{活动发现} \| {config.appName}」 |
| 服务端读取 | `getSession()`（page.tsx:19，来自 `@shared/auth/lib/server`），仅用于 `isAuthenticated = !!session?.user`（:23）下传 |
| 客户端数据 | EventsTabs → EventListWithFilters → `useEventsListQuery`（packages/lib-client/src/api/api-hooks.ts:389-417）→ `fetchEventsList`（packages/lib-shared/src/api/api-fetchers.ts:142-174）→ **`GET /api/events?status=&showExpired=&hostType=`**（React Query，key=`queryKeys.events.list(params)`，`cacheConfig.realtime` + `refetchOnWindowFocus/Reconnect`，api-hooks.ts:407-409）。服务端路由 apps/web/src/server/routes/events.ts:1181-1217 → `getEvents`（prisma/queries/events.ts:780-） |
| 我的/管理 tab | `useUserRegistrationsQuery` → `GET /api/user/registrations`（api-hooks.ts:220-233）；`useUserEventsQuery` → `GET /api/user/events`（api-hooks.ts:235-248） |

URL 状态机：`?tab=my|manage`（EventsTabs.tsx:30-54，router.push）；`?status=|hostType=`（EventListWithFilters.tsx:34-65,109-118）。默认 status=`active`→后端 `status=PUBLISHED`，`completed`→`status=COMPLETED&showExpired=true`，`all`→`status=undefined&showExpired=true`（EventListWithFilters.tsx:131-148）。**不消费 `type`**。

出边分类：

| 动作 | 分类 | 起始 → 目标 | 权限/条件 | 锚点 |
|---|---|---|---|---|
| tab 切换 | 状态 | `/events` ↔ `/events?tab=my|manage` | 未登录无 tab UI（仅列表+横幅） | EventsTabs.tsx:40-54 |
| status/hostType 筛选 | 状态 | 改写 `?status=&hostType=` | 无 | EventListWithFilters.tsx:120-129,260-262 |
| 未登录横幅「登录」 | 浏览(守卫意图) | `/events` → `/auth/login?redirectTo=<当前>` | `!isAuthenticated`；**横幅 `lg:hidden` 仅移动端**（VisitorLoginBanner.tsx:14） | EventsTabs.tsx:60-79 |
| 创建活动 | 浏览 | `/events` → `/events/create`（(account) 区，事件卡同款后台守卫） | 按钮容器 `hidden lg:flex`（EventsTabs.tsx:88），**移动端无此入口** | EventsTabs.tsx:93-103 |
| 活动卡 → 详情 | 浏览 | `/events` → `/events/{shortId\|\|id}` | 无 | EventCard.tsx:119-121、EventCardCompact.tsx:43-44 |
| manage 条（我的活动 tab） | 浏览 | → `/events/{shortId\|\|id}/manage`（(account)） | 仅 `showManage`（organized tab）传入 | MyEventsListContent.tsx:160-164,177-181；EventCard.tsx:55-60 manageUrl 未传时不渲染（:201） |
| 「往期回顾查看全部」 | 状态 | 切 status=completed | 仅 `isActiveInsufficient`（active<3 条）时出现 | EventListWithFilters.tsx:336-350 |
| hostType 请求失败回退 | 写(读回退) | 同 URL 重新 `useEventsListQuery`（无 hostType）客户端过滤 | 仅 `hostTypeEventsError && hostType` | EventListWithFilters.tsx:156-199 |

权限分支：页面本身公开；`tab=my/manage` 对未登录直接不渲染 tab 条（不是 redirect，是降级为游客列表）；`/api/user/*` 未登录时返回 401→React Query error（UI 无专门处理，登记 F-06）。

空态五类落点：①数据集空 → EmptyState「noEventsYet」（EventListWithFilters.tsx:308-317）；②筛选无命中 → 同 EmptyState「tryAdjustFilters」（status!=active 时文案切换）；③不属于父对象 N/A；④权限不可见 → 游客无 tab（降级而非提示）；⑤读取故障 → **无 error UI**，skeleton 后空态文案，仅 hostType 分支有回退。加载 → CardSkeleton×6。

组件区域：a) EventCard/EventCardCompact/EmptyState/CardSkeleton/筛选 pill 组；b) MyEventsListContent（需 /api/user/* 两端点 + 报名状态映射）、往期回补查询；c) 无（导航完备）；d) realtime 缓存策略下 2 秒级轮询表现、游客 401 表现。

### 1.3 P081 活动详情 `/events/[eventId]`

| 项 | 结论（静态推导） |
|---|---|
| entry | SRC/app/(main)/(public)/events/[eventId]/page.tsx:92-209。`export const revalidate = 60`（:12）**与祖先 (main) `force-dynamic` 并存，实际渲染模式＝待探针 P-01** |
| layout_chain | root → (main) → (public)；错误边界为 (public)/events/[eventId]/error.tsx |
| metadata | page.tsx:33-90 `generateMetadata` → `getEventMetadataById`（prisma/queries/events.ts:727-742，select id/shortId/title/shortDescription/coverImage/endTime/status/series）；查无 → "Event Not Found"；中文按 `isEventEnded` 给「活动回顾：X / 社区活动：X」，英文 `{title} \| Zhihui Events`；og/twitter 带 coverImage |
| 服务端读取 | `getEventPublicById(eventId)`（page.tsx:98 → prisma/queries/events.ts:712-725，`eventByIdPublicInclude`，registrations 过滤 APPROVED/PENDING，volunteerRoles 含报名用户 id）。**ID 解析 `resolveEventIdentifier`（:151-155）：25 位 c 开头 cuid 走 `id`，否则一律 `shortId`** → 传错 ID 走 findUnique 落空 → `notFound()`（page.tsx:100-102） |
| 服务端硬编码 | `isEventAdmin: false`（page.tsx:110）——SSR 首屏管理员永远 false |
| 客户端重取 | EventDetailsWrapper.tsx:25-47 `useQuery(eventKeys.detail(id))` → **`GET /api/events/{id}` credentials include**，initialData=SSR 数据、`initialDataUpdatedAt:0` 立即后台重取、60s refetchInterval、focus/reconnect 重取；session loaded 后必 refetch 一次（:50-56）；登录状态变化 refetch（:58-73）；`?from_login=true` reloadSession+refetch（:75-93）。服务端 getEventWithAdminCheck（server/routes/events.ts:1087-1122）：`canManageEvent` → `isEventAdmin` 真值 + 管理员升级 `getEventById(includeAdminData:true)` |
| 子查询 | useEventQueries.ts：likes 计数 :39、bookmark-status :58、like-status :78、photos :209（album tab 激活才拉，useEventDetailsState.ts:61-63）、project-submissions :441（仅 `showWorks` 时 enabled）、my-feedback :408；view 计数 mutation :239（挂载即 POST，useEventDetailsState.ts:35） |

`showWorks = type==='HACKATHON' && isEventSubmissionsEnabled(event)`（useEventDetailsState.ts:31-33）——作品 tab、WorksSection、MobileCTA 投稿按钮的总开关。

出边分类（详细合同见 §4 B-系列）：

| 动作 | 分类 | 起止/目标 | 权限 | 锚点 |
|---|---|---|---|---|
| 报名（各入口） | 写 | modal EventRegistrationModal → `POST /api/events/:id/register` | 外部活动→window.open externalUrl；未登录→`/auth/login?redirectTo=当前`；已有报名→成功须知 modal；已结束/截止/满→toast 拒绝 | useEventActions.ts:56-114；useEventQueries.ts:270-310 |
| 取消报名 | 写 | `DELETE /api/events/:id/register` | canCancel=APPROVED/PENDING/WAITLISTED | useEventQueries.ts:313-347；useEventDetailsState.ts:212-216 |
| 点赞/收藏 | 写 | `POST|DELETE /api/events/:id/like`、`POST|DELETE /api/user/events/:id/bookmark` | 未登录→登录跳转；乐观更新+失败回滚 | useEventQueries.ts:92-176；useEventActions.ts:235-249 |
| 分享 | 状态 | EventShareModal（内部 `GET /api/events/:id/invites/user`），复制链接 | 无 | EventDetailsClient.tsx:841-855；trace 实测 EventShareModal.tsx:118 |
| 联系主办方 | 状态 | ContactOrganizerDialog；含 `mailto:` 外部边 | canContactOrganizer=非外部活动且(organizerContact或organizer.email) | EventDetailsClient.tsx:813-827；useEventDetailsState.ts:218-220 |
| 反馈 | 写 | `POST|PUT /api/events/:id/feedback` | 需登录且报名 APPROVED（feedback 参数入口同规则，useEventDetailsState.ts:270-305） | useEventActions.ts:187-233,256-276 |
| 志愿者申请 | 写 | `POST /api/events/:id/volunteers/apply` | 登录 | useEventActions.ts:173-185 |
| 作品「查看全部作品」 | 浏览(整页跳转) | `window.location.assign('/events/{shortId||id}/submissions')` | showWorks 才渲染 tab | WorksSection.tsx:114-116 |
| 作品卡 | 外部(新窗) | `window.open('/events/{shortId||id}/submissions/{submission.id}')`；无 ETS id 时回退 `/projects/{shortId||id}` | showWorks | WorksSection.tsx:84-98,135-138 |
| 提交/修改作品 | 守卫→浏览 | 已登录+报名 APPROVED：`/events/{event.id}/submissions`（已提交）或 `.../submissions/new`（未提交，用 **cuid**）；未登录→登录；未报名→走报名 | APPROVED 门槛 | useEventActions.ts:116-150 |
| 系列活动链接 | 浏览 | → `/events/series/{series.slug}` | 无 | EventDetailsClient.tsx:349-354 |
| 系列订阅 | 写 | EventSeriesSubscriptionButton（UI 组件，端点未追，登记依赖 D-） | 登录（组件内自查） | EventDetailsClient.tsx:362-366 |
| 组织卡/主办方卡 | 浏览 | → `/orgs/{slug}`、`/u/{username}` | 无 | OrganizationCard.tsx:34、OrganizerCard.tsx:46 |
| 参与者头像区点击 | 状态 | setActiveTab('participants')+滚动；未登录→登录 | 无 | useEventActions.ts:278-290 |
| 后台管理/扫码/颁奖 | 浏览 | `/events/{id}/manage?scan=1`、`/events/{id}/manage`、`/events/{id}/awards-ceremony` | **`isEventAdmin` 门（SSR 恒 false，登录后客户端 refetch 才可能出现）** | EventActionSidebar.tsx:141-149,202-213,258-279；MobileCTA.tsx:68-120 |
| 相册上传 | 写 | AlbumSection canUpload=登录且报名非 CANCELLED（上传端点未追） | 同左 | EventDetailsClient.tsx:575-585 |
| 活动页反馈表 | 外部 | `COMMUNITY_FEEDBACK_FORM_URL`（外链新窗） | 无 | EventDetailsClient.tsx:730-739 |
| QR 签到码 | 状态 | QRGenerator modal | 登录+有报名 | EventDetailsClient.tsx:765-774 |
| URL 参数副作用 | 状态 | `?tab=`(intro/album/works/participants/organizer/disclaimer，photo≈album)、`?registration=success|pending`、`?openRegistration=true`、`?feedback=true`、`?invite=`(localStorage 缓存)、`?from_login=true` | 各自条件见锚点 | useEventDetailsState.ts:42-58,226-333 |
| 免责声明/介绍/奖项 | 无操作 | 纯展示 tab | — | EventDetailsClient.tsx:554-671 |

权限分支汇总：未登录可看全部公开内容（registrations/volunteerRoles 已由 public include 给出，无脱敏问题）；登录后补 like/bookmark/registration/my-feedback/submissions 四类个人态；管理员态纯客户端到达。**注意 P081 使用的是「活 Event + 活 Project」视图，不涉及快照**。

空态五类：①错 ID → `notFound()` → (public)/not-found.tsx；②作品空 → WorksSection「暂未提交作品，入口保留。」（WorksSection.tsx:203-207）；③父对象不匹配 N/A（本页以 URL 单对象取数）；④权限不可见 → 非管理员永远看不到 manage 区（且 SSR 恒 false，见 F-03）；⑤读取故障 → (public)/events/[eventId]/error.tsx；加载 → SSR 首屏 + 客户端 stale-while-refetch。

组件区域：a) Hero/IntroSection/ParticipantsSection/AlbumSection/HostsSection/AwardsSection/EventActionSidebar/MobileCTA/OrganizationCard/OrganizerCard/各 modal——全量复用；b) WorksSection（依赖 `/api/events/:id/project-submissions` 与 ETS DTO 投影，非 DB 原行）；c) 「本场作品」目标去 Gallery 的入口已存在但走 `window.location.assign` 整页刷新（迁移时可换 Link，行为不变）；d) hydration 后 admin 区闪现时序、modal 内表单、60s 轮询。

### 1.4 P086 本场投稿画廊 `/events/[eventId]/submissions`

| 项 | 结论（静态推导） |
|---|---|
| entry | SRC/app/(main)/(public)/events/[eventId]/submissions/page.tsx:15-101（无 metadata 导出 → 沿用根 default `config.appName`） |
| layout_chain | root → (main) → (public)；错误边界继承 (public)/events/[eventId]/error.tsx（位于父段） |
| 服务端读取 | `getEventById(eventId)`（page.tsx:17）→ **默认 `includeAdminData: true`**（prisma/queries/events.ts:626-638，公共页拉了 admin include，未渲染，登记 F-04）；两道守卫：`!event → notFound()`（:18-20）、`!isEventSubmissionsEnabled → notFound()`（:21-23） |
| 服务端派生 | `isVotingOpen = HACKATHON && votingOpen`（:25-28）；`isSubmissionOpen = submissionsOpen && started && !ended`（:30-36）；`showVotesOnGallery = HACKATHON && showVotesOnGallery??true`（:39-42）；**`showResults = !isVotingOpen`（:44，不看 showVotesOnGallery，与 P084 不一致，见 F-02）** |
| 客户端数据 | EventSubmissionsGallery.tsx:161-166 `useEventSubmissions(eventId,{sort,order,includeVotes:true,refetchInterval: 可见时 2000ms})` → features/event-submissions/api.ts:104-123 → **`GET /api/events/{eventId}/submissions?sort&order&includeVotes=true`**（key `submissionKeys.list`）→ event-projects.ts:161-267（0.3 三重门槛）。附加 `useEventRegistrationStatus` → `GET /api/events/:id/registration`（useEventRegistrationStatus.ts:14-29，仅登录启用） |
| ID 语义 | 本页服务端与列表端点都吃 `resolveEventIdentifier`（cuid 或 shortId 均可） |

出边分类：

| 动作 | 分类 | 起止/目标 | 权限 | 锚点 |
|---|---|---|---|---|
| ← 返回活动 | 浏览 | → `/events/{eventId}`（URL 原样回传，shortId 保持 shortId） | 无 | page.tsx:56 |
| 投屏模式 | 浏览 | → `/events/{eventId}/submissions/slides` | 无 | page.tsx:77 |
| 分享 | 状态 | ShareSubmissionsDialog：`origin+pathname` 复制/二维码，无导航 | 无 | ShareSubmissionsDialog.tsx:143-148 |
| 提交/编辑作品（页头） | 守卫链→浏览 | 未登录→`/auth/login?redirectTo=/events/{eventId}/submissions`；报名 loading→禁用；非 APPROVED→toast「需要报名才能提交作品」（无操作）；APPROVED→**Link 到 `/events/{eventId}/submissions`＝本页自身（自链，见 F-07）** | 链式 | SubmissionsActionButton.tsx:36,47-110 |
| 画廊内联 CTA（移动端） | 同上 | 同一组件 md:hidden 实例 | 同上 | page.tsx:83-88 + Gallery:605-612 |
| 筛选 全部/我的/已投票 | 状态 | 本地 state（登录才显示 ToggleGroup） | 登录 | Gallery:616-635 |
| 视图 网格/列表 | 状态 | 本地 state | 无 | Gallery:638-654 |
| 排序 | 状态 | `createdAt:asc/desc、voteCount:desc/asc、name:asc`→查询参数；**voteCount 选项仅 `canShowVotes` 时可见，且生效中被关闭会重置为 createdAt:asc** | showVotesOnGallery 链 | Gallery:72-78,128-143 |
| 排行榜 | 状态 | Dialog 内前十，点击滚动定位（scrollIntoView） | `canShowVotes` | Gallery:656-752 |
| 投票 | 写 | `POST /api/submissions/{id}/vote`（event-projects.ts:841） | 未登录→登录；未开放→禁用「投票已结束」；未开观众投票→禁用；scope=PARTICIPANTS 且未报名→「报名后投票」跳 `/events/{eventId}/register`；本队作品→变「编辑」链接；票尽→禁用+查看已投 | Gallery:269-309,348-514 |
| 取消投票 | 写 | `DELETE /api/submissions/{id}/vote` | 同上（不含本队分支） | Gallery:311-346 |
| 自己作品的「编辑」 | 浏览 | → `/events/{page eventId}/submissions/{submission.id}/edit`（(account) 区；**用页面级 eventId，shortId 也会透传**） | 本队（leader 或 member） | Gallery:428-445 |
| 卡片 → 投稿详情 | 浏览 | → **`/events/{submission.eventId}/submissions/{submission.id}`（用 DTO 的 cuid，shortId URL 点击后会被改写成 cuid URL）** | 无 | Gallery:835,874,1021,1204 |
| 报名引导 | 浏览 | → `/events/{eventId}/register` | 登录且 filter≠all 且报名未 APPROVED 时显示通知卡 | Gallery:150,218-223,772-780 |

权限分支：游客可见列表与详情链接，无筛选组；`publicVoting.scope`（ALL/REGISTERED/PARTICIPANTS）来自**服务端响应**（Gallery:185-193）。

空态五类：①活动无投稿 → 「还没有作品提交，快来成为第一个吧！」（Gallery:795-806）；②筛选无命中 → 「你还没有提交作品 / 你还没有投票」；③不属于父对象 → 详情页eventId 校验在 P084，本页列表按 eventId 过滤天然不混；④权限不可见 → REJECTED/未授权项目/未报名提交者被服务端滤除（游客无感）；⑤读取故障 → **无 error 分支**（React Query error 未处理，登记 F-06）；加载 → Skeleton×6（grid）或×6（list）。另有守卫空：活动不存在或投稿功能关闭 → notFound。

组件区域：a) 画廊双视图卡、投票按钮组、排行榜 Dialog、筛选/排序组；b) 排行榜与票数展示（依赖 includeVotes + canShowVotes 链）、报名状态卡；c) 「点击 sub-map 进入活动内详情」已满足；d) 2 秒轮询、`showVotesOnGallery=false` 时 rank 徽章仍显示（见 F-02，静态读出，需运行确认）。

### 1.5 P084 投稿详情 `/events/[eventId]/submissions/[submissionId]`

| 项 | 结论（静态推导） |
|---|---|
| entry | SRC/app/(main)/(public)/events/[eventId]/submissions/[submissionId]/page.tsx:38-88（无 metadata 导出） |
| layout_chain | root → (main) → (public)；错误边界继承 (public)/events/[eventId]/error.tsx |
| 服务端读取（HTTP 回源） | `fetchSubmission` → **`GET {origin}/api/submissions/{submissionId}`** `cache:"no-store"` + `buildForwardedAuthHeaders`（转发 cookie/authorization）（page.tsx:18-46；headers 工具 features/event-submissions/server/request-headers）。服务端→自家 Hono API，**不是直查库** |
| 守卫链 | ①`!submission → notFound()`；②**`submission.eventId !== eventId → notFound()`（page.tsx:48，字符串全等，eventId 是 URL 原文）**；③`!event || !isEventSubmissionsEnabled → notFound()`（:53-56，`getEventById` 默认含 admin 数据，F-04） |
| 派生 | `isVotingOpen`（:57-60）、`votingConfig = HACKATHON && withHackathonConfigDefaults(hackathonConfig).voting`（:61-66）、`showVotesOnGallery`（:69-72）、**`showResults = showVotesOnGallery && !isVotingOpen`（:73，比 P086 多一个条件，F-02）**、`submissionUrl = origin+/events/{eventId}/submissions/{submissionId}`（:74） |
| 客户端数据 | SubmissionDetail.tsx:97-104：`useEventSubmissions(submission.eventId, {includeVotes:true, enabled: 登录})`（整列表，用于算 userVotes/remainingVotes）+ `useEventRegistrationStatus(submission.eventId, userId)`；投票 mutation 同 P086（event 参数用 `submission.eventId` cuid） |

出边分类：

| 动作 | 分类 | 起止/目标 | 权限 | 锚点 |
|---|---|---|---|---|
| ← 返回列表 | 浏览 | → `/events/{submission.eventId}/submissions`（**cuid**，会把 shortId URL 规范化为 cuid） | 无 | SubmissionDetail.tsx:324-328 |
| 管理作品 | 浏览 | → `/events/{eventId}/submissions/{submission.id}/edit`（cuid） | **isLeader（userId===teamLeader.id）** | SubmissionDetail.tsx:331-344,152 |
| 全屏投屏模式 | 浏览 | → `/events/{eventId}/submissions/slides?start={submission.id}`（cuid） | 无（md 以上显示） | SubmissionDetail.tsx:345-356 |
| 投票/取消投票 | 写 | `POST|DELETE /api/submissions/{id}/vote` | 未登录→登录；未开放/未开观众投票→toast；本队→拒绝；scope=PARTICIPANTS 未报名→跳 `/events/{eventId}/register`；票尽→提示 | SubmissionDetail.tsx:206-286,424-470 |
| 复制链接 | 无操作(剪贴板) | `voteUrl = 投票开放时 {submissionUrl}/vote，否则 submissionUrl` | 无 | SubmissionDetail.tsx:123-126,288-290,481 |
| 二维码 | 状态 | QR 弹窗/收起（localStorage `submission-qr-collapsed:{eventId}:{id}`） | 无 | SubmissionDetail.tsx:117-147 |
| 分享 | 状态 | ShareSubmissionDialog | 无 | SubmissionDetail.tsx:38 |
| 演示链接 demoUrl | 外部 | `<Link href={submission.demoUrl}>` | 无（DTO 有才渲染） | SubmissionDetail.tsx:756-762 |
| 附件 | 外部 | `<a href={att.fileUrl}>`（下载/预览） | 无 | SubmissionDetail.tsx:792- |
| 投票落地页（QR 扫入） | 浏览 | `/events/{eventId}/submissions/{submissionId}/vote`（vote/page.tsx 存在，本页 voteUrl 指向它） | 待探针 | page 链接 :124 |

权限分支：游客可看（需 project.communityUseAuth=true，否则 API 404→notFound）；管理员的私有字段（邮箱/手机/微信号/自定义字段全集）由 `canManageSubmission` 决定 includePrivateFields（event-projects.ts:284-295）；`showResults=false` 时 UI 不显示票数（Badge 只在 showResults 时渲染，SubmissionDetail.tsx:373-380）。

空态五类：①投稿不存在 → 404；②**父对象不匹配 → 404（page.tsx:48 显式校验，五类空之典型）**；③项目未授权 → API 404 → 404；④权限不可见 → 同③（私有项目对游客 404）；⑤读取故障 → fetch 非 ok 一律 null → 404（**读取故障被折叠成 404，无重试，登记 F-05**）。

组件区域：a) SubmissionDetail 整页深色版式（信息列/投票卡/团队/媒体区）复用；b) 投票资格卡（依赖 hackathonConfig.voting 与注册状态）、customFieldAnswers 展示；c) 无缺入口；d) QR 弹窗、slides 页、vote 子页、音频/视频播放器行为。

---

## 2. 12 个 layout 职责（全部静态读取）

| # | 文件 | 类型 | provider / session | 导航组件 | 对子路由的影响 |
|---|---|---|---|---|---|
| 1 | app/layout.tsx | server | 无（仅字体变量、VersionLogger） | 无 | 全站 html/body；metadata 模板 `%s \| {config.appName}`；viewport 禁缩放（:36-41） |
| 2 | app/(main)/layout.tsx | server | **`getSession()` + prefetch sessionQueryKey**（:25-32）；`config.organizations.enable` 时 prefetch 组织列表（:34-39）；Providers(→QueryClientProvider/Jotai/Theme/Consent/TopLoader/ApiClient) + FumadocsRootProvider(theme off, docs-search api) + NextIntl + HydrationBoundary + **SessionProvider(initialSession)** + ActiveOrganizationProvider + ConfirmationAlertProvider + MiniProgramOpenIdBinder + PhoneBindingPrompt（:41-66）；`dynamic="force-dynamic"` | 无（由子层挂） | **全站身份与 React Query 的唯一挂点**；force-dynamic 使整棵 (main) 子树动态渲染 |
| 3 | app/(main)/(public)/layout.tsx | server（async 但不取数） | 无 session 读取 | **AppSidebar + MobileCategoryNav + ConditionalFooter + TabBar（SidebarProvider 包裹）**（:10-18） | 五页共享壳来源；`pb-24 lg:pb-0` 给移动 TabBar 让位 |
| 4 | app/(app)/layout.tsx | server | 无 session | 无 | 仅 Providers+NextIntl（auth 相关页在此组下再包 auth/layout） |
| 5 | app/(app)/auth/layout.tsx | client | **SessionProvider（客户端自取，无 SSR initialSession）** | 无 | AuthWrapper=登录卡片壳（Logo/LocaleSwitch/ColorModeToggle/minimal Footer），**非守卫**，:8-14 |
| 6 | app/(main)/(account)/layout.tsx | **client** | 无自身 session；子组件各自 useSession | AppSidebar + TabBar（无 MobileCategoryNav/无 Footer） | **对 `/^\/events\/[^/]+\/submissions(\/.*)?$/` 剥壳**（:11-17）→ (account) 的 submissions/new 与 edit 无侧边栏；其余 (account) 页有侧边壳 |
| 7 | app/(main)/(account)/admin/layout.tsx | server | `getSession()`；`!session→redirect('/auth/login')`；`!isAdmin(user)→redirect('/')`；MANAGE_SYSTEM 区分超级/运营文案 | AdminNav/AdminMobileNav + SidebarContentLayout | 硬守卫样板（server redirect） |
| 8 | app/(main)/(account)/events/[eventId]/submissions/layout.tsx | server（无取数） | 无 | 无 | 仅 `max-w-6xl` 居中包裹；**不做登录/权限校验（由页面自查）** |
| 9 | app/(main)/(account)/orgs/(without-organization-slug)/layout.tsx | server（无取数） | 无 | 无 | AuthWrapper 全宽变体包裹（`!max-w-none p-0 border-0 ...`） |
| 10 | app/(main)/(account)/orgs/[slug]/settings/layout.tsx | server | `getSession()`+`getActiveOrganization(slug)`；组织不存在→`redirect('/')`；未登录→login；**`isOrganizationAdmin` 不过→`redirect('/orgs/{slug}')`**；prefetch activeOrganizationQueryKey | OrgSettingsNav/MobileNav + 返回链接 + SidebarContentLayout | 组织管理员硬守卫样板 |
| 11 | app/(main)/(account)/settings/layout.tsx | server | `getSession()`；未登录→login | SettingsNav/MobileNav + MobilePageHeader + 反馈外链 | 登录守卫 |
| 12 | app/(main)/(docs)/docs/[[...path]]/layout.tsx | server | 无 session | fumadocs `DocsLayout`（locale page tree，无则 throw）+ TabBar | docs 独立布局，githubUrl 指向上游仓库 |

对五页而言只有 #1/#2/#3 生效；#6 的 submissions 剥壳正则影响的是 (account) 的 new/edit，不影响 (public) 画廊链。

---

## 3. error / not-found 现状（4 个文件全部静态读取）

| 文件 | 触发条件 | 现有 UI | 可复用组件 |
|---|---|---|---|
| (public)/error.tsx | (public) 段（首页、/events、/events/[eventId]/submissions/** 等）未命中更近边界的服务端/客户端异常 | client 组件；`bg-slate-50` + container max-w-3xl；标题「服务端错误」；console.error 记录；Button `重试`(reset)+`刷新`(window.location.reload)（:13-33） | Button；无骨架/插画；**未用共享 EmptyState/SectionCard 体系** |
| (public)/events/[eventId]/error.tsx | 活动详情及其全部子段（submissions、slides、vote、awards-ceremony）异常 | 同上结构，文案「页面加载失败 / 可能是网络波动…」 | 同上 |
| (public)/not-found.tsx | (public) 段所有 `notFound()`（含 P081 错 ID、P086/P084 全部守卫链） | server 组件薄壳 → `@/modules/public/shared/components/NotFound`：大号「404」「Page not found」+ Button Link 回 `/`（NotFound.tsx:7-20） | **NotFound 组件可直接复用**；英文文案，与站点中文不一致 |
| (public)/u/[username]/not-found.tsx | 个人主页不存在/私有 | Card 体系：UserXIcon 圆徽 +「Profile Not Found」+ 三条原因列表 +「Back to Home」 | Card/CardHeader/CardContent、Button |

边界归属（静态推断，运行验证列 P-03）：error boundary 渲染于同段 layout 之内（壳仍在）；not-found 由更上层布局包裹的细节以实测为准。根目录无 app/not-found.tsx、无 (main) 或 (account) 级 error/not-found——(account) 段异常将上抛到根默认错误页（不在本单五页链内，登记依赖 D-03）。

---

## 4. 读取/动作合同初稿

约定：类型 ∈ 浏览/状态/写/守卫/外部/无操作；「空/错」列写当前静态可见行为。

### A. P070（新增区块所需读取合同——现状无数据读取）

| ID | 类型 | 起 → 止 | 权限 | 数据 | 空/错 |
|---|---|---|---|---|---|
| A-01 近期活动区→活动详情 | 浏览 | `/` → `/events/{shortId||id}` | 公开 | 建议复用 `GET /api/events?status=PUBLISHED`（与 P088 同投影 EventListItem） | 空集合需设计（现状无此区块） |
| A-02 作品墙→投稿详情 | 浏览 | `/` → `/events/{eventId}/submissions/{submissionId}` | 公开（项目须 communityUseAuth） | 建议复用 `GET /api/events/{eventId}/submissions`（DTO §0.2；id=submissionId 必须） | 空画廊/未授权项目的占位待设计 |
| A-03 既有 12 条静态边 | 浏览/外部 | 见 §1.1 表 | 公开 | 无 | 不适用 |

### B. P088

| ID | 类型 | 起 → 止 | 权限 | 空/错 |
|---|---|---|---|---|
| B-01 列表读取 | 读 | `GET /api/events?status&showExpired&hostType` | 公开 | 空→EmptyState；错→无 UI（F-06） |
| B-02 我的报名列表 | 读 | `GET /api/user/registrations` | 登录（tab=my） | 空→noRegisteredEvents 卡 |
| B-03 我管理的活动 | 读 | `GET /api/user/events` | 登录（tab=manage） | 空→noOrganizedEvents 卡 |
| B-04 筛选/tab | 状态 | URL `?tab&status&hostType` | 公开 | — |
| B-05 去详情 | 浏览 | → `/events/{shortId||id}` | 公开 | 错 ID→P081 notFound |
| B-06 去管理 | 浏览(守卫目标) | → `/events/{id}/manage`（(account) 有自己的守卫） | 拥有者（服务端再验） | — |
| B-07 去创建 | 浏览(守卫目标) | → `/events/create` | 登录（目标页守卫） | 仅桌面可见 |
| B-08 游客登录横幅 | 浏览(守卫意图) | → `/auth/login?redirectTo=当前` | 游客 | 移动端 only |
| B-09 hostType 回退读 | 读(降级) | 同 B-01 无 hostType + 客户端过滤 | 公开 | 触发条件见 §1.2 |

### C. P081

| ID | 类型 | 起 → 止 | 权限 | 空/错 |
|---|---|---|---|---|
| C-01 SSR 详情 | 读 | `getEventPublicById`（直查库） | 公开 | 错 ID→notFound |
| C-02 客户端详情重取 | 读 | `GET /api/events/{id}`（含 isEventAdmin、管理员升级 admin include） | 公开/管理员差异 | 失败→保留 initialData 并 console.warn |
| C-03 报名 | 写 | `POST /api/events/:id/register`（EventRegistrationModal） | 登录；非外部活动；未结束/未截止/未满 | 各拒绝分支 toast（§1.3） |
| C-04 取消报名 | 写 | `DELETE /api/events/:id/register` | APPROVED/PENDING/WAITLISTED | 失败 toast |
| C-05 点赞 | 写 | `POST/DELETE /api/events/:id/like` | 登录 | 乐观更新回滚 |
| C-06 收藏 | 写 | `POST/DELETE /api/user/events/:id/bookmark` | 登录 | 失败 toast |
| C-07 反馈 | 写 | `POST/PUT /api/events/:id/feedback` | 登录+APPROVED | 4xx 文案透传 |
| C-08 志愿者申请 | 写 | `POST /api/events/:id/volunteers/apply` | 登录 | 失败 toast |
| C-09 浏览计数 | 写(遥测) | `POST /api/events/:id/view` | 匿名 | 静默失败 |
| C-10 作品列表 | 读 | `GET /api/events/:id/project-submissions` | 公开（showWorks 才拉） | 404→空数组 |
| C-11 照片 | 读 | `GET /api/events/:id/photos` | 公开（album tab） | 失败→error throw |
| C-12 个人反馈 | 读 | `GET /api/events/:id/my-feedback` | 登录 | 404→null |
| C-13 去画廊 | 浏览 | → `/events/{shortId||id}/submissions` | showWorks | — |
| C-14 作品卡详情 | 外部 | 新窗 `/events/{shortId||id}/submissions/{ETS id}` | showWorks | **shortId 时 P084 会 404（F-01/P-02）** |
| C-15 提交/修改作品 | 守卫→浏览 | → `/submissions`（已提交）或 `/submissions/new` | 登录+APPROVED | 未登录→login；未报名→报名流 |
| C-16 管理员入口 | 浏览 | manage/scan/awards-ceremony | isEventAdmin（仅客户端真值） | — |
| C-17 分享/联系/须知/QR | 状态 | modal/dialer/剪贴板 | 各自门槛 | — |
| C-18 URL 参数族 | 状态 | tab/registration/openRegistration/feedback/invite/from_login | 见 §1.3 | — |

### D. P086

| ID | 类型 | 起 → 止 | 权限 | 空/错 |
|---|---|---|---|---|
| D-01 活动头读取 | 读 | `getEventById`（**含 admin include**） | 公开 | 无活动/未开投稿→notFound |
| D-02 画廊列表 | 读 | `GET /api/events/{eventId}/submissions?sort&order&includeVotes` + 2s 轮询 | 公开列表；登录附加 userVotes/remainingVotes | 三重门槛过滤；空→三种文案；错→无 UI |
| D-03 报名状态 | 读 | `GET /api/events/:id/registration` | 登录 | 失败→null |
| D-04 投票 | 写 | `POST /api/submissions/{id}/vote` | 登录+开放+允许+资格+非本队+有余票 | 全分支见 §1.4 |
| D-05 取消投票 | 写 | `DELETE /api/submissions/{id}/vote` | 登录+开放+允许+资格 | 同上 |
| D-06 返回活动/投屏 | 浏览 | `/events/{eventId}`、`/submissions/slides` | 公开 | — |
| D-07 提交/编辑作品 | 守卫→浏览 | **APPROVED → 本页自链（F-07）**；非 APPROVED→toast 无操作 | 链式 | — |
| D-08 卡片→详情 | 浏览 | `/events/{DTO.eventId cuid}/submissions/{id}` | 公开 | — |
| D-09 自己作品编辑 | 浏览(守卫目标) | `/events/{页面 eventId}/submissions/{id}/edit` | 本队 | — |
| D-10 筛选/视图/排序/榜单 | 状态 | 本地 state + 查询参数 | 登录（筛选组）/canShowVotes（票排序+榜单） | — |

### E. P084

| ID | 类型 | 起 → 止 | 权限 | 空/错 |
|---|---|---|---|---|
| E-01 投稿读取 | 读(HTTP 回源) | `GET {origin}/api/submissions/{submissionId}`（转发凭据，no-store） | 公开（communityUseAuth）；管理员升级私有字段 | 任何失败→null→notFound（含读取故障，F-05） |
| E-02 父子一致性 | 守卫 | `submission.eventId === URL eventId` 否则 notFound | — | **shortId URL 必 404（F-01/P-02）** |
| E-03 活动头读取 | 读 | `getEventById`（含 admin include） | 公开 | 同 D-01 守卫 |
| E-04 投票/取消 | 写 | 同 D-04/D-05（event 维度用 `submission.eventId`） | 同上 | 同上 |
| E-05 资格/票数读取 | 读 | `GET /api/events/{eventId}/submissions`（登录，includeVotes）+ `GET /api/events/:id/registration` | 登录 | — |
| E-06 返回列表 | 浏览 | `/events/{cuid}/submissions` | 公开 | — |
| E-07 管理作品 | 浏览(守卫目标) | → `(account) .../{id}/edit` | isLeader | — |
| E-08 投屏 | 浏览 | → `slides?start={id}` | 公开 | — |
| E-09 复制/二维码/分享 | 无操作/状态 | 剪贴板、localStorage、Dialog | 公开 | — |
| E-10 demoUrl/附件 | 外部 | 外链/下载 | 公开 | — |

---

## 5. 待探针清单（静态无法定案，需运行验证）

| 编号 | 问题 | 静态已知 |
|---|---|---|
| P-01 | P081 `revalidate=60` 与 (main) `force-dynamic` 并存时实际渲染/缓存模式 | 两者同时导出；运行观察 TTFB/缓存头 |
| P-02 | **shortId 陷阱**：`/events/{shortId}/submissions/{subId}` 是否 404。静态判定 404（page.tsx:48 字符串全等 vs cuid `submission.eventId`），且 P081 WorksSection 链接与投票卡 `window.open` 均用 `event.shortId||event.id`（WorksSection.tsx:85、EventActionSidebar.tsx:139 相对确认）；需真机点一次从详情作品卡到详情 | 静态强怀疑为 bug |
| P-03 | error/not-found 渲染时共享壳（AppSidebar/TabBar）是否仍在；`notFound()` 在 (public) 内的包裹层级 | Next 语义推断壳在，需截图确认 |
| P-04 | `showVotesOnGallery=false` 且投票关闭时：P086 仍渲染 `#1~#3` rank 徽章（Gallery:906-929、1126-1145 只看 showResults 不看 canShowVotes）而 P084 完全隐藏——确认产品语义并核对 API 是否本应脱敏 voteCount（event-projects.ts 列表/详情序列化**均不读 showVotesOnGallery**，票数始终下发） | 静态确认两页不一致 + API 不脱敏 |
| P-05 | P086 2 秒轮询（includeVotes）在生产负载/浏览器行为（refetchInterval 与 `usePageVisibility`） | 静态确认存在 |
| P-06 | P081 客户端 refetch 到达后 admin 区块出现时序（SSR 恒 false→登录管理员刷新后先无后有） | 静态确认 SSR 硬编码 false |
| P-07 | P084 投票资格双源差异：本页用 `hackathonConfig.voting`（客户端推导 scope/允许），P086 用服务端 `publicVoting`——非 HACKATHON 时 P084 `votingConfig=null`→allowPublicVoting 默认 true、scope 默认 PARTICIPANTS，与服务端策略是否一致 | 静态确认两源 |
| P-08 | `projectSnapshot` 是否有任何消费方（本轮追踪的 serializer 未读它；mock 是否需造快照） | 静态未见读取 |
| P-09 | `?from_login=true`、`?openRegistration`、`?feedback=true`、`?invite=` 在迁移后是否保留（P081 URL 合同的一部分） | 静态已登记 |
| P-10 | P084 `voteUrl` 指向 `/vote` 子页（QR 扫入）的完整行为（vote/page.tsx 未追） | 存在性已确认 |
| P-11 | P070 轮播 snap/滚动在 390 视口（JS scroll 监听，无 SSR） | — |
| P-12 | P088 游客访问 `?tab=my` 直链：服务端 `isAuthenticated=false` 走游客分支（无 tab），客户端不恢复 tab——确认这是预期降级 | 静态判定降级 |

---

## 6. 静态推导 vs 运行证据声明

- **本文全部结论均为静态推导**（读取基线 SHA 源码 + Prisma schema + Hono 路由），**没有任何运行证据**：未启动服务、未发请求、未截图。
- `trace-page.py` 的输出属于静态分析工具产物（它标注 "Static candidates only … require runtime verification"），已与人工追踪交叉核对一致。
- 工单要求中「运行证据」栏在本文记为「无」；所有需要运行才能升格的条目收敛到 §5 待探针（12 项），不散落在正文。

## 7. 主要发现（F 系列，正文已锚点）

- **F-01 shortId/父对象校验不一致**：P084 以 `submission.eventId !== eventId`（URL 原文全等）守卫，而入口（P081 WorksSection 卡片、投票卡新窗）用 `event.shortId || event.id` 构链 → shortId 链路必然 404；P086 卡片用 cuid 自愈但会改写地址栏。P084 返回列表、P081 提交作品跳转均用 cuid。
- **F-02 票数显隐两页判定不一致**：`showResults` 定义不同（P086 page.tsx:44 vs P084 page.tsx:73），且 P086 的 rank 徽章不受 `showVotesOnGallery` 约束；服务端 API 不按 showVotesOnGallery 脱敏 voteCount（GUARD 规格落差）。
- **F-03 P081 SSR 硬编码 `isEventAdmin:false`**（page.tsx:110）：管理员 UI 完全依赖客户端 refetch 真值。
- **F-04 公共页拉 admin 数据**：P086/P084 的 `getEventById` 默认 `includeAdminData:true`（prisma/queries/events.ts:626-638），公共画廊/详情服务端查询含管理员关联集（未渲染，属数据面过宽）。
- **F-05 P084 读取故障折叠为 404**：fetch 任何非 2xx（含 5xx/网络）→ notFound，与「读取故障→重试」的五类空语义冲突。
- **F-06 客户端读错误无 UI**：P088/P086 React Query error 均未渲染错误态。
- **F-07 SubmissionsActionButton 自链**：APPROVED 分支 Link 目标就是当前画廊页（SubmissionsActionButton.tsx:36），「提交/编辑作品」并未去 new/edit。
- **F-08 首页带参跳转失效**：首页 Features 的 `/events?type=*` 参数 P088 不消费（EventsTabs.tsx 只读 tab；EventListWithFilters 只读 status/hostType）。

## 8. 依赖登记（本单外，不自行处理）

| 编号 | 事项 | 建议归属 |
|---|---|---|
| D-01 | `(account)/events/[eventId]/submissions/[submissionId]/edit/page.tsx` **缺 `(eventId, submissionId)` 一致性校验**（仅判各自存在，edit/page.tsx:59-65），且 `backHref` 拼了 `${config.i18n.defaultLocale}` 前缀（:69）形成坏链 `/zh/events/...` | M 或 R2 单独工单 |
| D-02 | `GET /api/events/:eventId/submissions`、`GET /api/submissions/:id` 不按 `showVotesOnGallery` 脱敏 voteCount；GUARD 规格需要的服务端脱敏缺失 | M（数据合同）+Q（正反例） |
| D-03 | (account) 段无 error.tsx/not-found.tsx；根目录无 app/not-found.tsx | S（共享壳） |
| D-04 | `NotFound` 组件与 `u/[username]/not-found.tsx` 文案为英文，站点主体中文——设计迁移需统一文案口径 | D（设计） |
| D-05 | `EventSeriesSubscriptionButton`、AlbumSection 上传、EventRegistrationModal、EventShareModal 内部端点未在本单追完（不影响五页主链结论） | 后续批次的 A 追加 |
| D-06 | P081 `revalidate=60` 注释「公共活动详情允许短期缓存」与 (main) force-dynamic 的意图冲突，需要裁决 | 主 Agent 决策 |
| D-07 | `/events/create`、`/events/{id}/manage`、`/submissions/new|edit` 属 (account) 区，其守卫与布局不在本单；五页链的「写动作」只登记到入口为止 | 对应批次 A/R 工单 |
| D-08 | 首页「近期活动/作品墙」两区块为新增数据面（合同 A-01/A-02），需 M 提供投影、R1 施工、Q 增补预期 | M+R1+Q |
