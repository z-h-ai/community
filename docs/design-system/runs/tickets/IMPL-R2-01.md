# 工单 IMPL-R2-01 · 角色 R2：B01 批次施工——P081 + P086 + P084 投稿链

| 字段 | 值 |
|---|---|
| 角色 | R2（页面施工队 2，独占 submissions 相关模块） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 页号 | P081（/events/[eventId] 活动详情）、P086（/events/[eventId]/submissions 画廊）、P084（…/submissions/[submissionId] 投稿详情） |
| 基线 | QA-01 通过的集成版本 |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. 页卡：P081.md、P086.md、P084.md
2. 规则：rules/full-style.md + huahuo-derived-v1.md + rules/browse.md（列表/详情版型）
3. 审计：a-mapping-v1.md 的 P081/P086/P084 章节——特别注意既有行为边界：SSR `isEventAdmin:false` 硬编码（P081 page.tsx:110，管理员 UI 等客户端 refetch 真值）、`showResults=!isVotingOpen` 不看 showVotesOnGallery（F-02 rank 泄漏，**保持既有行为并在页卡登记「迁移后仍存在」**）、P084 shortId 404（F-01，保持）、任何读取故障折叠 404（F-05，保持但用统一状态组件呈现）
4. 数据：fixtures/demo/README.md + server/demo/ 源码（decideSubmissionView 7 种 reason、canShowVotes、投影口径）+ contracts.md
5. S 交付物：TopBar/TabBar/StatusState + globals.css token
6. qa/oracle.json 与 q-contract-v1.md 中垂直链断言（FLOW：/ → /events/ev-lab → …/submissions → …/submissions/sub-map）

## 任务
**P081 活动详情**
1. 花火化详情页（页头/信息区/报名区/tab）；SSR 直查库 + 客户端 refetch 60s 轮询结构保持；数据面在 DEMO_JSON 开启时走 demo 投影（ev-lab 场景），关闭走真实路径。
2. 报名/投稿/管理按钮按真实权限分支渲染（游客/登录/管理员三态自查）。

**P086 投稿画廊**
3. 花火化画廊网格；2s 可见轮询结构保持；投票链权限（登录→开放→观众投票→PARTICIPANTS 报名→非本队→有余票）在 votes-hidden/submissions-disabled 场景下的正确降级。
4. 分享对话框等弹层按花火弹层规范（值表 §9）；「提交作品」按钮现有自链行为保持（F-07 既有）。

**P084 投稿详情**
5. 花火化详情（封面回退/团队/票数区）；票数显隐遵循响应级权限（votes-hidden 时 voteCount 等字段整体缺席——UI 按「字段不存在」而非「藏 DOM」实现）。
6. 错 eventId 的投稿 → 404 守卫保持；读取故障 → 统一状态组件（可重试），替代裸 404 的部分按 A 审计 F-05 口径：404 与故障分流呈现，但守卫语义不变。

**共同要求**
7. 父子对象 ID 一致性：活动→画廊→投稿的链接用同一 ID 体系（demo 场景 sub-map 链路 oracle 必须通过）。
8. 双视口自查截图（runs/shots/r2-01/）；type-check/lint 真实运行；新按钮 CTRL 要素齐备。
9. 共享组件禁改，登记依赖；禁改 P070/P088（R1 所有）与 layout/TopBar/token/server（只读消费）。

## 文件白名单（唯一写者=本单）
- `apps/web/src/app/(main)/(public)/events/[eventId]/page.tsx` 及其专属组件
- `apps/web/src/app/(main)/(public)/events/[eventId]/submissions/**`（page + 专属组件）
- `apps/web/src/app/(main)/(public)/events/[eventId]/submissions/[submissionId]/**`
- features/event-submissions 内仅被上述页面消费的展示组件（先 rg 确认调用方）
- 禁改：events/page.tsx（P088 属 R1）、layout、共享 UI（packages/ui）、server/demo/**、qa/

## 交付
代码 + 双视口自查截图 + type-check/lint 结论 + 数据接线说明（含 votes-hidden/submissions-disabled 两场景自查结论）+ 依赖登记。最终返回纯文本摘要。
