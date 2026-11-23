# 工单 IMPL-R1-10 · 角色 R1：B15 组织运营与成员四页（P052/P053/P058/P060）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B15（docs/design-system/pages/batches/B15.md；上游契约 B13 已签收交付） |
| 页面 | P052 /orgs/[slug]/settings/analytics、P053 /orgs/[slug]/settings/contributions、P058 /orgs/[slug]/settings/events、P060 /orgs/[slug]/settings/members |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；组织隔离/权限口径是业务断言核心 |
| 状态 | DONE（施工完成，报告见 IMPL-R1-10-report.md；待 QA-10 验收） |

## 必读
- pages/batches/B15.md（业务断言）+ pages/cards/P052/P053/P058/P060.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md + rules/r-contract-v1.md
- 已签收样板：B13 huahuo-organizations.ts、B12 settings 壳层（HH_CANVAS+侧栏选中 ink+移动 pills，同族语言对齐）、P041 ContributionDashboard（贡献域三色映射先例）

## 勘察已确认（主 Agent 实证）
- 四页实际路径：app/(main)/(account)/orgs/[slug]/settings/{analytics,contributions,events,members}/page.tsx（P052/P053/P058 各 5 行薄壳直引组件、P060 26 行含 getActiveOrganization+isOrganizationAdmin 权限门）
- 消费组件域：modules/account/organizations/components/（OrganizationAnalytics/OrganizationContributionsAdmin/OrganizationEventsAdmin/OrganizationMembersBlock/OrganizationMembersAdmin 等，施工前 grep 列全）
- **与 B12 零交集**：B12 白名单是 app/(main)/(account)/settings/** + modules/account/settings/components/**；本批是 orgs/[slug]/settings/** + modules/account/organizations/**（B12 工单禁碰本域，域划分自洽）
- orgs/[slug]/settings/layout.tsx 消费 MobilePageHeader（已花火化，消费零改动）；layout 本体在本批白名单

## 施工范围
1. 四页 + 消费组件花火化：P052 图表（时间序列+零值态——图表色系用花火 token，橙主色+fill/muted 辅助，零红零靛蓝）、汇总卡、组织隔离口径零变化；P053 贡献记录列表（**只见本组织记录**审核权限口径零变化，状态三色对齐 P041 先例：PENDING warn/APPROVED hot/REJECTED muted）；P058 组织活动列表（**只列该组织**、无活动空态 HH_CARD_DASHED、操作入口与身份匹配口径零变化）；P060 成员管理（管理员管理态 vs 普通成员只读态、空集合、成员列表——MemberList packages/ui 禁碰只消费）。
2. settings 域壳层与 B12 同族语言（HH_CANVAS、侧栏/pills 选中 ink C-05、页头 .h1 30/800）——本批可新增/复用本域私有常量文件（huahuo-org-settings.ts 候选，取值源唯一=值表；不 import "use client" 进 RSC 图）。
3. 权限门红线：isOrganizationAdmin/getSession redirect 逻辑零改动；管理态/只读态显隐口径零变化。
4. demo 缺口登记 M-03（org-settings 域投影候选：analytics 时间序列/contributions/events/members 读模型）；无库终态如实取证。

## 白名单（唯一写者）
- app/(main)/(account)/orgs/[slug]/settings/**（四页 + layout + 页内私有组件；general/danger-zone/notifications/privacy/security 五顶层页是 B12 已交付域——settings 目录下若有共享 layout 同时服务两侧，施工前 grep 厘清并在报告披露归属边界）
- modules/account/organizations/**
**禁止**：modules/account/settings/**（B12 域）、modules/public/organizations/**（B13/B14 域）、packages/ui、globals.css、server/demo/**、MobilePageHeader 本体、app/(main)/(account)/settings/**。

## 自验（真实运行）
1. 四页双视口真实渲染终态（无库 500/登录墙/权限 redirect 如实取证）+ 可达组件代码层迁移对照（diff→token 映射表逐组件）。
2. 图表色系 computed 取证（零红零靛蓝）；权限门源码零改动核对。
3. demo-on/off 双态网络留痕；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r1-10/。

## 边界
- 登录态管理操作（成员角色变更/活动管理写动作）BLOCKED 待库。
- 交付后随 QA-10 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9800+，锁被持有则错峰串行）；临时 fixture 库（若有）用后 DROP 复核 0。

## 最终返回
纯文本：逐页/逐组件改法与样板对照、权限门核对、图表色系取证、demo 缺口登记、双态证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
