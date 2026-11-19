# 工单 IMPL-R2-11 · 角色 R2：B16 组织设置与邮件五页（P054/P055/P056/P057/P059）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B16（docs/design-system/pages/batches/B16.md；上游契约 B13/B15 已签收交付） |
| 页面 | P054 settings/danger-zone、P055 emails/analytics、P056 emails/campaigns、P057 emails/dashboard、P059 settings/general |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；删除/发信写动作红线 |
| 状态 | DONE（2026-11-18 交付，报告见 IMPL-R2-11-report.md，证据 runs/qa/shots/impl-r2-11/；未 commit，待 QA-11 验收） |

## 必读
- pages/batches/B16.md + pages/cards/P054–P059.md（相关五张）
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 已签收样板：B15 huahuo-org-settings.ts 常量族（同目录同族语言，直接 import 复用）+ B12 danger-zone warn 色对先例 + B14 huahuo-org-forms.ts

## 勘察已确认（主 Agent 实证）
- 五页消费组件（modules/account/organizations/components/）：DeleteOrganizationForm、ChangeOrganizationNameForm、OrganizationCommunityForm、OrganizationCoverImageForm、OrganizationLogoForm（P059 grep 确认）、OrganizationEmailAnalytics/Campaigns/Dashboard
- **OrgSettingsNav.tsx 与 settings/layout.tsx 已由 B15 花火化交付（QA-10 待签收）→ 本单禁碰**（零回归红线）
- P054/P059 与 B15 的 analytics 等四页同目录不同文件，域延续自洽

## 施工范围
1. P059 general：组织 logo/封面/名称/社区表单分组花火化（表单控件对齐 B14/B15 族：44px 输入/橙 focus/HH_CARD 分组卡）；危险操作独立确认保留（写动作红线：**验证不触发删除**）。
2. P054 danger-zone：DeleteOrganizationForm 花火化——warn 色对（#FFF4D6/#8A6400）+ orange-d 文字，**零红**；所有者/普通成员权限显隐口径零变化；删除确认链零改动。
3. P055/P056/P057 emails 三页：图表页对齐 B15 OrganizationAnalytics 图表族（CHART_SERIES 花火五色，可 import huahuo-org-settings.ts 复用）；campaigns 草稿/已发送列表卡；dashboard 总览；**「查看或预览时不发送邮件」**红线（写动作零变化）；零样本有说明（空态 HH_NOTICE/dashed）。
4. demo 缺口登记 M-03（emails 域投影候选）；登录态取证可选 fixture 库方法（QA-09 先例，用后 DROP 复核 0，库名避开 community_vis_qa09/community_vis_r109/community_r1b15_qa/community_vis_qa10/community_dev）。

## 白名单（唯一写者）
- app/(main)/(account)/orgs/[slug]/settings/{danger-zone,general,emails}/**
- modules/account/organizations/components/{DeleteOrganizationForm,ChangeOrganizationNameForm,OrganizationCommunityForm,OrganizationCoverImageForm,OrganizationLogoForm,OrganizationEmailAnalytics,OrganizationEmailCampaigns,OrganizationEmailDashboard}.tsx（+grep 新发现的 email 域私有组件，报告列全）
**禁止**：OrgSettingsNav.tsx/settings/layout.tsx（B15 已交付）、B15 的 10 文件（OrganizationAnalytics/MembersAdmin 等）、B14 的 3 文件（EnhancedCreateOrganizationForm/InvitationProfileCompletionForm/OrganizationInvitationModal）、modules/public/organizations/**、packages/ui、globals.css/styles/**（S-07 在途）、server/demo/**、MobilePageHeader 本体。

## 自验（真实运行）
1. 五页登录态真渲染（fixture 库或权限 redirect 终态口径）双视口；danger-zone/emails 写动作红线网络留痕复核（零 DELETE/零发送）。
2. 图表色系 computed（零红零靛蓝，fullPage 拼接丢 canvas 像素坑——用视口拉高截屏）；空态/零样本说明取证。
3. type-check + lint exit 0；证据入 runs/qa/shots/impl-r2-11/。

## 边界
- 邮件真实发送能力不可用（环境限制），预览/草稿态取证为主。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9300+，锁被持有则错峰）；fixture 库用后 DROP 复核 0。

## 最终返回
纯文本：逐页/逐组件改法与样板对照、写动作红线核对、图表色系取证、demo 缺口登记、type-check/lint 退出码、改动文件清单、资源收尾确认。
