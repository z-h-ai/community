# 页面派单索引
110 个 Next.js page.tsx 对应 110 张独立页卡，覆盖 25 个批次。按 B 编号打开本批，再只读所领 P 页。路由模板不展开参数和查询；兼容入口与纯分发仍在计数内。工单的路径以 community 根目录为基准。
 
## 读取和所有权
1. 主 Agent 查本表和 manifest.json，选择一个批次、页面集及一位 fixture 所有者，派给数据、渲染、独立验收三个角色。B01+B02 是首轮联合验收；先由 B02 数据角色发布主链契约，B01 可并行制作视图。
2. 数据 Agent 从域级样本派生当前状态；渲染 Agent 阅读对应页卡内入口与布局文件；验收 Agent 独立从合同拿预期。组件和祖先 layout 在页卡中出现表示需要检查，并不自动授予写权限。
3. 文件交叉重点：P070/P072 共用 LandingPageSections，P094/P097/P098 共用组织成员语义，P081/P086/P084 共用活动→投稿关系。任何跨卡写共享组件先集中由一名所有者登记精确路径。未确认副作用不得在 demo 发出真实请求。
4. 若当前宿主不能同时运行多个 Agent，用相同的工单顺序切换角色；QA 仅看需求、基线和实际结果，验收材料不能由实施者自判通过。

| 批次 | 页面 | 数据域 | 上游契约 |
|---|---|---|---|
| [B01 首页与公共活动入口](batches/B01.md) | P070、P072、P088 | home/events | B02 |
| [B02 活动与投稿阅读链](batches/B02.md) | P081、P086、P084 | event-submission | 基础 |
| [B03 认证入口与手机号](batches/B03.md) | P001、P005、P006、P007 | auth | 基础 |
| [B04 邮箱与找回](batches/B04.md) | P002、P003、P004、P008 | auth | 基础 |
| [B05 注册与资料收集](batches/B05.md) | P009、P010、P048 | auth | 基础 |
| [B06 活动管理与创建](batches/B06.md) | P031、P032、P033、P036、P068 | event-management | B02 |
| [B07 投稿编辑、投票与轮播](batches/B07.md) | P034、P035、P085、P087 | event-submission | B02 |
| [B08 系列活动](batches/B08.md) | P037、P038、P039、P089、P090 | event-series | B02 |
| [B09 活动现场与照片](batches/B09.md) | P077、P078、P079、P082、P083 | event-operations | B02 |
| [B10 资料与关注](batches/B10.md) | P042、P043、P044、P045、P046、P110 | members | 基础 |
| [B11 个人动态与消息](batches/B11.md) | P030、P040、P041、P047 | personal | 基础 |
| [B12 个人账号设置](batches/B12.md) | P063、P064、P065、P066、P067 | account-settings | 基础 |
| [B13 组织发现与成员导航](batches/B13.md) | P094、P097、P098、P099 | organizations | 基础 |
| [B14 组织创建与邀请](batches/B14.md) | P049、P050、P051、P095、P096 | org-invite | B13 |
| [B15 组织运营与成员](batches/B15.md) | P052、P053、P058、P060 | org-ops | B13 |
| [B16 组织设置与邮件](batches/B16.md) | P054、P055、P056、P057、P059 | org-settings | B13 |
| [B17 项目发现、详情与表单](batches/B17.md) | P061、P062、P102、P103 | projects | B02 |
| [B18 任务流](batches/B18.md) | P105、P106、P107、P108 | tasks | 基础 |
| [B19 公开帖子、角色与榜单](batches/B19.md) | P091、P092、P100、P101、P104 | community-content | 基础 |
| [B20 编辑内容与文档](batches/B20.md) | P069、P073、P074、P075、P093 | editorial | 基础 |
| [B21 工具、错误与预览](batches/B21.md) | P071、P076、P080、P109 | utility | 基础 |
| [B22 站点总览与邮件](batches/B22.md) | P014、P016、P017、P018、P019、P020 | admin-platform | 基础 |
| [B23 用户与激励](batches/B23.md) | P011、P012、P015、P022、P028、P029 | admin-people | 基础 |
| [B24 内容与组织管理](batches/B24.md) | P013、P021、P023、P024、P025、P026 | admin-content | B02、B13 |
| [B25 后台模板核对](batches/B25.md) | P027 | admin-templates | B06 |

## URL 查页卡

| ID | URL | 批次 |
|---|---|---|
| [P001](cards/P001.md) | `/auth/bind-phone` | B03 |
| [P002](cards/P002.md) | `/auth/email-verified` | B04 |
| [P003](cards/P003.md) | `/auth/forgot-password` | B04 |
| [P004](cards/P004.md) | `/auth/login/email` | B04 |
| [P005](cards/P005.md) | `/auth/login` | B03 |
| [P006](cards/P006.md) | `/auth/login/phone` | B03 |
| [P007](cards/P007.md) | `/auth/login/phone/verify` | B03 |
| [P008](cards/P008.md) | `/auth/reset-password` | B04 |
| [P009](cards/P009.md) | `/auth/signup` | B05 |
| [P010](cards/P010.md) | `/auth/verify` | B05 |
| [P011](cards/P011.md) | `/admin/badges` | B23 |
| [P012](cards/P012.md) | `/admin/certificates` | B23 |
| [P013](cards/P013.md) | `/admin/comments` | B24 |
| [P014](cards/P014.md) | `/admin/config` | B22 |
| [P015](cards/P015.md) | `/admin/contributions` | B23 |
| [P016](cards/P016.md) | `/admin/dashboard` | B22 |
| [P017](cards/P017.md) | `/admin/debug` | B22 |
| [P018](cards/P018.md) | `/admin/emails/analytics` | B22 |
| [P019](cards/P019.md) | `/admin/emails/campaigns` | B22 |
| [P020](cards/P020.md) | `/admin/emails/dashboard` | B22 |
| [P021](cards/P021.md) | `/admin/events` | B24 |
| [P022](cards/P022.md) | `/admin/functional-roles` | B23 |
| [P023](cards/P023.md) | `/admin/organizations/[id]` | B24 |
| [P024](cards/P024.md) | `/admin/organizations` | B24 |
| [P025](cards/P025.md) | `/admin/projects` | B24 |
| [P026](cards/P026.md) | `/admin/tasks` | B24 |
| [P027](cards/P027.md) | `/admin/templates` | B25 |
| [P028](cards/P028.md) | `/admin/users` | B23 |
| [P029](cards/P029.md) | `/admin/volunteer-roles` | B23 |
| [P030](cards/P030.md) | `/chatbot` | B11 |
| [P031](cards/P031.md) | `/events/[eventId]/communications` | B06 |
| [P032](cards/P032.md) | `/events/[eventId]/edit` | B06 |
| [P033](cards/P033.md) | `/events/[eventId]/manage` | B06 |
| [P034](cards/P034.md) | `/events/[eventId]/submissions/[submissionId]/edit` | B07 |
| [P035](cards/P035.md) | `/events/[eventId]/submissions/new` | B07 |
| [P036](cards/P036.md) | `/events/create` | B06 |
| [P037](cards/P037.md) | `/events/series/manage/[seriesId]/edit` | B08 |
| [P038](cards/P038.md) | `/events/series/manage/create` | B08 |
| [P039](cards/P039.md) | `/events/series/manage` | B08 |
| [P040](cards/P040.md) | `/me/bookmarks` | B11 |
| [P041](cards/P041.md) | `/me/contributions` | B11 |
| [P042](cards/P042.md) | `/me/edit` | B10 |
| [P043](cards/P043.md) | `/me/followers` | B10 |
| [P044](cards/P044.md) | `/me/following` | B10 |
| [P045](cards/P045.md) | `/me/interactive-users` | B10 |
| [P046](cards/P046.md) | `/me` | B10 |
| [P047](cards/P047.md) | `/notifications` | B11 |
| [P048](cards/P048.md) | `/onboarding` | B05 |
| [P049](cards/P049.md) | `/orgs/new-organization` | B14 |
| [P050](cards/P050.md) | `/orgs/organization-invitation/[invitationId]/complete-profile` | B14 |
| [P051](cards/P051.md) | `/orgs/organization-invitation/[invitationId]` | B14 |
| [P052](cards/P052.md) | `/orgs/[slug]/settings/analytics` | B15 |
| [P053](cards/P053.md) | `/orgs/[slug]/settings/contributions` | B15 |
| [P054](cards/P054.md) | `/orgs/[slug]/settings/danger-zone` | B16 |
| [P055](cards/P055.md) | `/orgs/[slug]/settings/emails/analytics` | B16 |
| [P056](cards/P056.md) | `/orgs/[slug]/settings/emails/campaigns` | B16 |
| [P057](cards/P057.md) | `/orgs/[slug]/settings/emails/dashboard` | B16 |
| [P058](cards/P058.md) | `/orgs/[slug]/settings/events` | B15 |
| [P059](cards/P059.md) | `/orgs/[slug]/settings/general` | B16 |
| [P060](cards/P060.md) | `/orgs/[slug]/settings/members` | B15 |
| [P061](cards/P061.md) | `/projects/[projectId]/edit` | B17 |
| [P062](cards/P062.md) | `/projects/create` | B17 |
| [P063](cards/P063.md) | `/settings/danger-zone` | B12 |
| [P064](cards/P064.md) | `/settings/general` | B12 |
| [P065](cards/P065.md) | `/settings/notifications` | B12 |
| [P066](cards/P066.md) | `/settings/privacy` | B12 |
| [P067](cards/P067.md) | `/settings/security` | B12 |
| [P068](cards/P068.md) | `/templates/[templateId]/edit` | B06 |
| [P069](cards/P069.md) | `/docs/[[...path]]` | B20 |
| [P070](cards/P070.md) | `/` | B01 |
| [P071](cards/P071.md) | `/[...rest]` | B21 |
| [P072](cards/P072.md) | `/about` | B01 |
| [P073](cards/P073.md) | `/blog/[...path]` | B20 |
| [P074](cards/P074.md) | `/blog` | B20 |
| [P075](cards/P075.md) | `/changelog` | B20 |
| [P076](cards/P076.md) | `/contact` | B21 |
| [P077](cards/P077.md) | `/events/[eventId]/awards-ceremony` | B09 |
| [P078](cards/P078.md) | `/events/[eventId]/checkin` | B09 |
| [P079](cards/P079.md) | `/events/[eventId]/countdown` | B09 |
| [P080](cards/P080.md) | `/events/[eventId]/layout-preview` | B21 |
| [P081](cards/P081.md) | `/events/[eventId]` | B02 |
| [P082](cards/P082.md) | `/events/[eventId]/photos` | B09 |
| [P083](cards/P083.md) | `/events/[eventId]/register` | B09 |
| [P084](cards/P084.md) | `/events/[eventId]/submissions/[submissionId]` | B02 |
| [P085](cards/P085.md) | `/events/[eventId]/submissions/[submissionId]/vote` | B07 |
| [P086](cards/P086.md) | `/events/[eventId]/submissions` | B02 |
| [P087](cards/P087.md) | `/events/[eventId]/submissions/slides` | B07 |
| [P088](cards/P088.md) | `/events` | B01 |
| [P089](cards/P089.md) | `/events/series/[slug]` | B08 |
| [P090](cards/P090.md) | `/events/series` | B08 |
| [P091](cards/P091.md) | `/insights` | B19 |
| [P092](cards/P092.md) | `/leaderboard` | B19 |
| [P093](cards/P093.md) | `/legal/[...path]` | B20 |
| [P094](cards/P094.md) | `/members` | B13 |
| [P095](cards/P095.md) | `/orgs/[slug]/apply` | B14 |
| [P096](cards/P096.md) | `/orgs/[slug]/invite-member` | B14 |
| [P097](cards/P097.md) | `/orgs/[slug]/members` | B13 |
| [P098](cards/P098.md) | `/orgs/[slug]` | B13 |
| [P099](cards/P099.md) | `/orgs` | B13 |
| [P100](cards/P100.md) | `/posts/[postId]` | B19 |
| [P101](cards/P101.md) | `/posts` | B19 |
| [P102](cards/P102.md) | `/projects/[projectId]` | B17 |
| [P103](cards/P103.md) | `/projects` | B17 |
| [P104](cards/P104.md) | `/roles` | B19 |
| [P105](cards/P105.md) | `/tasks/[id]` | B18 |
| [P106](cards/P106.md) | `/tasks/create` | B18 |
| [P107](cards/P107.md) | `/tasks/mine` | B18 |
| [P108](cards/P108.md) | `/tasks` | B18 |
| [P109](cards/P109.md) | `/tools/agenda-generator` | B21 |
| [P110](cards/P110.md) | `/u/[username]` | B10 |
