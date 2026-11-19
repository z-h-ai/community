# 数据链路规范 · 活动与投稿
路径均相对 community 工程，src 简写仅在本文件指 apps/web/src。以下“现状”为附件静态核对，“施工”为拟实现。对照实际 C 的 API 和类型，记录差异后再放行 UI。

| 边界 / 消费者 | 现状定位与读写契约 | 施工与防回归 |
|---|---|---|
| 首屏请求 | src/app/(main)/layout.tsx 会获取会话，并按配置预取组织列表，随后 hydrate；PUBLIC/layout.tsx 装载公共壳；PUBLIC 表示 src/app/(main)/(public) | 在服务端读取显式 demo 配置后解析同一场景身份，保持普通模式原行为。mock 请求域和缓存必须按场景/身份隔离；不要把仅浏览器可见的开关作为服务端授权 |
| 首页与 /events | PUBLIC/(home)/page.tsx → LandingPageSections；PUBLIC/events/page.tsx → getSession → EventsTabs；列表另由 EventListWithFilters 等读取 | 首页近期与列表共享 ev-lab；首页精选读取投稿的 projectId 但链接使用 submissionId；精选数量是布局选择，不要把独立项目并入投稿数 |
| /events/ev-lab SSR + metadata | PUBLIC/events/[eventId]/page.tsx 的 generateMetadata 调 getEventMetadataById，页面调 getEventPublicById，再将 startTime/endTime 调 .toISOString() 后交付 EventDetailsWrapper | 关系样本为 ISO 文本。若适配层位于序列化前则转为 Date；若在序列化后则交付 ISO。元数据和正文皆由同一个 ID 读取；不存在返回 notFound；无已验证场次时首页 CTA 走发现页 |
| /events/ev-lab CSR | src/modules/public/events/detail/EventDetailsWrapper.tsx 用初值 hydration 后 GET /api/events/:id，窗口重聚焦、60秒间隔或身份变化可再次取数 | SSR 成功后等待首次 refetch 再断言；同一 event 和权限，刷新不会变为空态，也不会读生产 API |
| /events/:id/submissions | 同路径 page.tsx 从 getEventById 读活动，用 src/features/event-submissions/utils/is-event-submissions-enabled.ts 判定：显式 submissionsEnabled 优先，其次 HACKATHON 或 requireProjectSubmission；禁用/不存在 notFound | 负例：同名 HACKATHON 加 submissionsEnabled:false 必须禁用；ev-next 存在且启用、投稿0条应是有效列表；full 场景总条数6 |
| 本场投稿画廊 | EventSubmissionsGallery → src/features/event-submissions/hooks.ts → api.ts:getEventSubmissions → GET /api/events/:id/submissions?sort=…&order=…&includeVotes=…；src/server/routes/event-projects.ts 返回 {success:true,data:{submissions,total,userVotes,remainingVotes,publicVoting}} | 默认 createdAt:asc；榜单和精选排序按各自规则。需支持 UI 实际发出的排序/筛选/权限条件，游客 userVotes=[]、remainingVotes=null；publicVoting 的 scope/mode/quota/allowPublicVoting 取活动政策 |
| 投稿 SSR 与交互 | PUBLIC/events/[eventId]/submissions/[submissionId]/page.tsx 用转发鉴权头 GET /api/submissions/:id，校验 submission.eventId，再 getEventById；src/modules/public/events/submissions/SubmissionDetail.tsx 还调用 useEventSubmissions、useEventRegistrationStatus | 错配 ev-next/sub-map → 404。投票/未投票、是否可显示结果、是否拥有编辑权均按原守卫派生。已登录会查询 /api/events/:id/registration；游客不发此查询。最终展示分数的控制取 showVotesOnGallery 和 isVotingOpen，UI 及 mock 的公开字段都要检查 |
| 项目独立详情 | PUBLIC/projects/[projectId]/page.tsx 含服务端取数/浏览量处理，src/modules/public/projects/detail/hooks/useProjectDetailQueries.ts 请求 /api/projects/public/detail/:id | proj-map 与 sub-map 可同属一作品，但保留两个业务 ID；独立 proj-library 可在项目列表出现，绝不能出现在活动投稿集合。demo 模式避免真实浏览量更新 |

## DTO 适配与稳定关系
schema：packages/lib-server/src/database/prisma/schema.prisma 的 EventProjectSubmission 外键到 Event、Project、User，且 (eventId,projectId) 唯一。**接口 DTO 以当前序列化器为准**：src/server/routes/event-projects.ts 的 serializeSubmission 将 name 取自 project.title、description 取自 project.description、demoUrl 取自 project.url；有项目内容样本时在 reader 处先补全项目数据，再组装 API 响应。fixture 中投稿 description 可用作该项目在演示场景的描述来源，不要逐页定义另一个相同标题。

| 种子 | 输出 / 约束 |
|---|---|
| sub.id / projectId / eventId / userId | DTO id 与 submissionId 均为 sub.id，另保留 projectId、eventId；submitter 用该 user；event 摘要是所属活动 |
| project.ownerId / memberIds | 区分 teamLeader 与去重的 teamMembers。为 sub-map 用林川为 leader、何雨为其余成员；teamSize=2。不重复渲染队长。游客不下发邮箱、电话、微信 |
| demoScore / projectSnapshot / status | 排序样本只用于演示。目标 API 需要 voteCount、可选 rank，展示受原配置控制；关闭可见性时不可通过 UI 泄露。status 使用已有枚举。注入空 attachments、awards 等集合时按真实类型设默认 |
| 其他字段 | 以 src/features/event-submissions/types.ts 的 EventSubmission / SubmissionListResponse 和真实 serializer 为边界。显式填写 communityUseAuthorization、publicVoting 等字段。未经证明不得把“所有 DTO 字段都有了”标完成 |
| 时间与图片 | 以固定时钟 2026-11-17T12:00:00+08:00 与同一业务时区计算状态；coverImage 缺失走正式组件的占位，避免外部随机图片影响比较 |

准入：适配模块应受 TypeScript 类型检查；记录一次 SSR HTML、一次真实客户端 GET 结果（只含演示数据）、刷新后的同一实体名称、与数据库断开时的正常结果、受限字段缺失。测试在 full / partial / empty / 错配 ID / 禁用投稿 / 禁止显示票数下复验。报告分别列“静态类型已校验”“HTTP已验证”“浏览器已验证”。
