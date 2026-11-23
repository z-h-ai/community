# 演示模式（demo fixtures + demo reader）

本目录是 `DEMO_JSON` 显式本地演示模式的数据与说明。应用侧实现：`apps/web/src/server/demo/`（reader）与 `apps/web/src/server/routes/demo.ts`（`/api/demo/*`，挂载于 `apps/web/src/server/app.ts`）。

## 开启方法

```bash
cd apps/web
DEMO_JSON="$PWD/fixtures/demo/full.json" pnpm dev
# 指定身份（可选；不设置即游客）
DEMO_JSON="$PWD/fixtures/demo/full.json" DEMO_USER=lin pnpm dev
```

- `DEMO_JSON`：场景 JSON 的路径（绝对或相对进程 cwd）。**未设置 = 演示模式关闭**，reader 返回 `null`，全部读取走真实适配层，应用行为与基线零差异（ISOLATE）。
- `DEMO_USER`：演示身份，取 fixture 的 `users[].id` 或 `username`（如 `lin`、`he`）。不设置 = 游客（无 session）。
- `DEMO_READ_FAIL=1`：强制读取故障（优先级高于场景文件），用于触发错误边界（P111/P112）。

演示身份矩阵（与真实权限模型对齐，见下文「权限规则」）：

| DEMO_USER | 身份 | 依据 |
|---|---|---|
| （不设置） | GUEST 游客 | 无 session |
| `lin` / `user-1` | USER + **ORG_ADMIN** | `memberships[org-1].role="admin"`；且是 ev-lab/ev-next/ev-past 的 `organizerId` |
| `he` / `user-2` | **SITE_ADMIN** | `users[].role="super_admin"`（`isAdmin()` 认可 super_admin/operation_admin/admin） |
| `qiu`/`lu`/`zhou`/`mo` | USER | 普通成员 |

## 场景切换与重置

- **切换**：改 `DEMO_JSON` 指向的文件并**重启应用进程**（场景按进程注入，无 URL/查询参数开关；并行场景 = 不同进程不同 env，天然隔离）。
- **重置**：取消 `DEMO_JSON`（及 `DEMO_USER`、`DEMO_READ_FAIL`）并重启，即回到真实适配层。
- **再生成**：场景文件已提交入库；需要重建时在 `apps/web/fixtures/demo` 运行 `python3 generate.py`（从 `full.json` 确定性派生，`--check` 只校验不写盘）。
- reader 按「文件路径 + mtime」缓存解析结果；编辑同一文件后无需重启即可生效，但**切换场景仍须重启**，这是唯一受支持的方式。

## 场景清单（6 个，缺一不可）

| 文件 | 内容定义 | 主要验收点 |
|---|---|---|
| `full.json` | 6 用户 / 1 组织 / 3 系列 / 3 活动 / 7 项目 / 6 投稿 + 报名 + 投票 + 系列订阅 + 动态 + 任务 | 主链 ev-lab→sub-map；series 链 series-lab→ev-lab/ev-next；`community-demo.json` 实体与稳定 ID 原样保留 |
| `empty.json` | 全部集合为空（保留 clock/locale 标量） | 全空社区空态；依赖缺失实体的区块收起，不把 undefined 送入详情路由 |
| `partial.json` | = full + ev-next 无封面回退 + 长标题 + user-6 退出组织 | 父对象存在子集合为空（ev-next 零投稿、proj-library 无投稿、series-talk 零 PUBLISHED 活动）、封面回退、长标题不撑宽 |
| `votes-hidden.json` | = full + ev-lab `showVotesOnGallery=false` | 票数与排名从**响应载荷中省略**（非 DOM 隐藏）；`sort=voteCount` 回退 `createdAt`；series 域不受影响 |
| `submissions-disabled.json` | = full + ev-lab `submissionsEnabled=false` | 投稿禁用：列表/详情投影 404（`isEventSubmissionsEnabled` 同真实规则）；series 域不受影响 |
| `read-fail.json` | = full + `readFail:true` | 读取故障：`loadScene()` 抛 `DemoSceneError(code=DEMO_READ_FAIL)`，页面可呈现错误态（含 series 端点） |

不稳定要素在 full 中即存在（工单要求「缺图、长标题、无封面成员至少各 1 条」）：`proj-shifts`/`sub-shifts` 无任何截图与封面（缺图回退 null）、`ev-next` 长标题且无封面、`user-3..user-6` 无头像（无封面成员）。所有图片引用仓库既有资源（`/images/**`），无外链随机图。

与 `docs/design-system/data/scenes.py` 的关系：partial/votes-hidden/submissions-disabled 三个变异完全一致；差异点为 (1) 本目录的 full 增加身份角色字段、投票、报名状态、项目补充字段与不稳定内容要素；(2) 新增 `read-fail`（scenes.py 的 choices 只有 5 种，Q BLOCK-03）。`empty.json` 不通过 `docs/design-system/data/verify.py`（该脚本只适用于 full 基线的 cardinality 检查，GAP-11）；其余 5 个文件均通过，命令：

```bash
python3 docs/design-system/data/verify.py apps/web/fixtures/demo/full.json --negative-control
python3 docs/design-system/data/verify.py apps/web/fixtures/demo/partial.json
```

## 端点（`/api/demo/*`，只读）

关闭演示模式时整个路由返回 404 `{"success":false,"code":"DEMO_DISABLED"}`，不干扰真实 API；开启后所有端点与 SSR/generateMetadata 共用同一 reader 投影（刷新不回退、不换源）。

| 端点 | 对应真实接口 | 说明 |
|---|---|---|
| `GET /api/demo/scene` | — | 场景名、固定时钟、locale、身份、来源文件 |
| `GET /api/demo/session` | — | 演示身份投影（非真实 session，不透传认证） |
| `GET /api/demo/stats` | `GET /api/community-stats` | totalEvents/totalProjects/totalMembers/upcomingEvents |
| `GET /api/demo/events?status=active\|completed\|all` | `GET /api/events` | 列表（含 submissionCount、submissionsEnabled） |
| `GET /api/demo/events/:eventId` | `GET /api/events/:id` | 详情（含 isEventAdmin、registration、canShowVotes） |
| `GET /api/demo/events/:eventId/submissions?sort=&order=` | `GET /api/events/:id/submissions` | 画廊：`{submissions,total,userVotes,remainingVotes,publicVoting,canShowVotes}` |
| `GET /api/demo/submissions/:submissionId` | `GET /api/submissions/:id` | 详情 DTO（父子校验仍由调用方按 P084 规则执行） |
| `GET /api/demo/projects/:projectId` | `GET /api/projects/public/detail/:id` | 项目详情（含 submissionIds/eventIds 关联链） |
| `GET /api/demo/event-series?page=&limit=&search=&mine=&includeInactive=&organizationId=` | `GET /api/event-series` | 系列列表 `{series,pagination}`；归档系列默认不出现（`includeInactive=true` 才可见）；`mine=true` 无身份时 401（同真实 API） |
| `GET /api/demo/event-series/:identifier` | `GET /api/event-series/:identifier` | 系列详情（id 或 slug）+ `richContent` + PUBLISHED `events[]`；归档系列对非管理者 404（同真实 API） |
| `GET /api/demo/event-series/:identifier/subscription` | `GET /api/event-series/:identifier/subscription` | 订阅状态 `{subscribed,subscription}`；游客 401（同真实 API） |
| `POST` / `DELETE` `/api/demo/event-series/:identifier/subscription` | `POST` / `DELETE`（真实写动作） | **登记不支持**：演示层只读，返回 405 `DEMO_READ_ONLY`，不伪造订阅成功 |
| `GET /api/demo/guard?submissionId=&eventId=` | — | 显式 GUARD 投影：`{canView,reason,canManage}` |

禁止浏览器直读 JSON 文件路径；客户端一律经上述端点取数。

## 投影口径（登记）

- `id === submissionId`；`name`/`tagline`/`description`/`demoUrl` 取活 Project（`serializeSubmission` 同源），fixture 的 `submission.description` 仅作 Project 缺省时的回退。
- `demoScore` → `voteCount` 1:1（clamp ≥0），`baseVoteCount=demoScore`、`manualVoteAdjustment=0`；`rank` 仅在 `sort=voteCount` 且票数可见时下发。这是 q-contract GAP-10 要求登记的口径：**demoScore 是模拟排序值，不得当作真实票数使用**。
- `teamLeader`=Project.ownerId（LEADER），`teamMembers`=其余 memberIds（MEMBER），`teamSize=1+N`；`submitter`=submission.userId。
- `coverImage` 链：投稿附件 image → `project.screenshots[0]` → null（走正式组件占位）。
- 票数可见性 `canShowVotes = type==='HACKATHON' && (showVotesOnGallery ?? true)`；不可见时 `voteCount/baseVoteCount/manualVoteAdjustment/rank` 字段**整体缺席**。
- 投稿公开三重门槛（与真实 API 一致）：状态 ∈ {SUBMITTED,UNDER_REVIEW,APPROVED,AWARDED} ∧ `project.communityUseAuth=true` ∧ 提交者有有效报名；`submissionsEnabled=null` 时按 `HACKATHON||requireProjectSubmission`。
- 时间一律用场景 `clock`（2026-11-17T12:00:00+08:00），不读墙钟；locale 默认 `zh-CN`。

## 系列投影口径（IMPL-M-02 登记）

- 字段清单按 IMPL-R1-05 登记的消费面：列表行含 `id/slug/title/description/coverImage/logoImage/tags[]/isActive/organizationId/organizerId/organization{id,name,slug,logo}/organizer{id,name,username,image}/_count.{events,subscriptions}`（另含真实接口确实下发的 `createdAt/updatedAt`，取 fixture 时间戳、缺省回退场景 `clock`）；详情额外含 `richContent` 与 `events[]`（`id/shortId/title/startTime/endTime/status/isOnline/address/coverImage/organizer/organization/_count.registrations`）。
- fixture 的 `events[].location` → 投影字段 `address`（真实 `Event.address` 同位映射）；fixture 事件新增 `seriesId` 外键（镜像 `Event.seriesId`）。
- 详情 `events[]` 只含 `status=PUBLISHED` 且按 `startTime` 升序（镜像 `getEventSeriesDetailByIdentifier` 的 where/orderBy）；`_count.events` 则**不过滤状态**（真实 `_count` 同样不过滤）——因此 `series-talk`（只有 COMPLETED 的 ev-past）详情 `events=[]` 而 `_count.events=1`，这是真实 API 的既有不对称，投影如实保留，不是数据缺陷。
- `_count.registrations` 只计 `status ∈ {APPROVED, PENDING}` 的报名（镜像真实 where）。
- 归档（`isActive=false`）：默认列表与 `mine` 均不出现；详情对「组织 owner/admin 或 organizer 本人」以外的身份 404（镜像 `assertSeriesManagePermission`，**无站点管理员旁路**——`he` 是 SITE_ADMIN 但 org-1 内是 member，读归档系列仍 404）。
- 归属规则镜像 `normalizeEventSeriesOwner`：`organizerId` 与 `organizationId` 恰好其一非空（`series-lab`/`series-archived` 归组织，`series-talk` 归个人）。
- 订阅：演示身份来自 `DEMO_USER`，游客 401（真实 401 形状）；`subscription.id` 是确定性占位 `demo-series-sub-<seriesId>-<userId>`（真实为 cuid），fixture 未提供时间戳时回退场景 `clock`。写动作（订阅/退订）不做假成功，返回 405 `DEMO_READ_ONLY`。

## 权限规则（GUARD）

| 判定 | 镜像的真实实现 | 规则 |
|---|---|---|
| 站点管理员 | `packages/lib-shared/src/auth/permissions.ts` `isAdmin()` | `users[].role ∈ {super_admin, operation_admin, admin}` |
| 组织管理员 | `packages/lib-shared/src/auth/lib/helper.ts` `isOrganizationAdmin()` | `memberships[].role ∈ {owner, admin}`；站点管理员身份与组织管理员身份**分开表达**（user-2 是 SITE_ADMIN 但 org-1 内是 member） |
| `canManageEvent` | `apps/web/src/features/permissions/events.ts` | organizerId → 已接受的活动管理员（`adminIds`，EventAdmin+canEditEvent）→ 所属组织 owner/admin；**无站点管理员旁路**（与真实行为一致） |
| `canManageSubmission` | `apps/web/src/server/routes/event-projects.ts` | Project.ownerId → 提交者 → `canAdministerEvent`（organizer 或组织 owner/admin） |
| 私有字段 | `includePrivateFields` | 仅 canManage 身份可见 email/phone/wechat/region 等；游客永远不下发 |

GUARD 正反例可直接用：ORG_ADMIN=lin（可管理 ev-lab、可见私有字段）；SITE_ADMIN=he（站点管理员但**非** ev-lab 管理员、非 submission manager——真实模型下的反例）；USER=qiu（可投票、userVotes=[sub-map,sub-swap]、remainingVotes=1）；GUEST（无 userVotes、remainingVotes=null）。

## 与生产的隔离

- 演示层只读本地 JSON，**不透传认证、邮件、支付、短信、上传**等外部服务，不做任何写操作；`/api/demo/*` 数据端点全部为 GET（唯一的非 GET 是 series 订阅的 `POST`/`DELETE`，仅用于显式拒绝写动作：405 `DEMO_READ_ONLY`）。
- 不修改 Prisma schema，不执行 seed，不连接数据库；真实端点仍按自身权限运行。
- 角色切换只发生在本地进程环境变量（`DEMO_USER`），不存在通过生产 URL 参数切换管理员的通道。
- 生产路径零行为差异：`DEMO_JSON` 未设置时 reader 返回 `null`、demo 路由返回 404，其余代码不加载任何 fixture。

## 自测

```bash
# 从仓库根安装依赖后执行（pnpm install 一次即可）：
cd apps/web
pnpm exec tsx fixtures/demo/smoke.mts          # 投影冒烟：6 场景 + 关闭 ISOLATE 断言，逐场景 PASS/FAIL 行
pnpm exec tsx fixtures/demo/smoke-routes.mts  # 路由冒烟：真实 Hono request cycle（ISOLATE 404 / 404 / 503 映射）

# 场景文件再生成后的一致性校验：
python3 generate.py --check
```
