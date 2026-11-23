# 工单 IMPL-R2-09 · 角色 R2：B14 组织创建与邀请五页（P049/P050/P051/P095/P096）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B14（docs/design-system/pages/batches/B14.md；上游契约 B13 已签收交付） |
| 页面 | P049 /orgs/new-organization、P050 /orgs/organization-invitation/[invitationId]/complete-profile、P051 /orgs/organization-invitation/[invitationId]、P095 /orgs/[slug]/apply、P096 /orgs/[slug]/invite-member |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；邀请/申请写动作全部本地口径（禁止真实写邀请——batch 定义红线） |
| 状态 | DONE（R2 施工完成，见 IMPL-R2-09-report.md；type-check/lint exit 0，64 张双态证据入库） |

## 必读
- pages/batches/B14.md（业务断言）+ pages/cards/P049/P050/P051/P095/P096.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md + rules/r-contract-v1.md
- 已签收样板：B13 huahuo-organizations.ts 常量族与 P098/P099 交付形态、B12 表单橙错误态（D-7）、HH_CARD/HH_CARD_DASHED/HH_NOTICE

## 勘察已确认（主 Agent 实证）
- P049/P050/P051 实际路径：app/(main)/(account)/orgs/(without-organization-slug)/{new-organization,organization-invitation/[invitationId]{,/complete-profile}}/page.tsx（manifest URL 与磁盘不同构，工单口径以实际为准）
- P095/P096 页面：app/(main)/(public)/orgs/[slug]/{apply,invite-member}/page.tsx（99/86 行，db 直读 + notFound）
- **OrganizationApplicationForm.tsx 与 OrganizationMemberInvitationForm.tsx（modules/public/organizations/components/）经 git diff 实证 R1-09 零触碰 → 本单拿所有权**
- 邀请域可能有更多页内/私有组件（complete-profile 表单等）——施工前 grep 定位，报告列全

## 施工范围
1. 五页 page.tsx + 消费表单组件花火化：限制态/表单态（P049 允许创建 vs 达到限制）、邀请有效/过期/缺资料三态（P050：**保留邀请 ID，完成后回同一邀请**——URL/状态机零变化）、有效/失效×游客/成员（P051：登录后保留邀请上下文）、申请允许/关闭（P095：slug/表单/原状态反馈）、有权/无权邀请（P096：显示适用操作）。
2. **写动作红线**：邀请提交/申请提交/资料补全只在本地验证口径（batch 定义「禁止真实写邀请」「邀请动作只在本地验证」）——既有代码若已是提交到真实 API，保持原样不新增能力；视觉零变化约束下不改提交链。
3. 全批零红（D-7 错误橙）、画布 #FAFAF8、主 CTA 橙、选中 ink（C-05）；无库/demo 缺口终态如实取证登记 M-03（invitation/apply 域投影候选）。
4. MobilePageHeader 已花火化（S-06 交付）——消费零改动直接受益。

## 白名单（唯一写者）
- app/(main)/(account)/orgs/(without-organization-slug)/**（new-organization + organization-invitation 整域）
- app/(main)/(public)/orgs/[slug]/{apply,invite-member}/**
- modules/public/organizations/components/{OrganizationApplicationForm,OrganizationMemberInvitationForm}.tsx + 邀请域私有组件（grep 后报告列全）
**禁止**：modules/public/organizations/components/ 其余文件（B13 已签收零回归红线：OrganizationDiscovery/TabbedPage/Tabs/Overview/Events/MembersTab/MobileBottomToolbar）、packages/ui、globals.css、server/demo/**、app/(main)/(account)/orgs/[slug]/settings/**（B15 域）、app/(main)/(account)/settings/**、MobilePageHeader 本体。

## 自验（真实运行）
1. 五页双视口真实渲染终态（无库 500/登录墙/404 如实取证）+ 可达组件代码层迁移对照（diff→token 映射表逐组件）。
2. 真实点击可达部分：表单 focus 橙环/错误态橙/按钮态；邀请上下文保留逻辑源码级核对（零改动）。
3. demo-on/off 双态网络留痕；全批 computed 零红；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r2-09/。

## 边界
- 登录态邀请流/申请流端到端 BLOCKED 待库（终态口径 P042 先例）。
- 交付后随 QA-10 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9700+，锁被持有则错峰串行）；临时 fixture 库（若有）用后 DROP 复核 0。

## 最终返回
纯文本：逐页/逐组件改法与样板对照、写动作红线核对、demo 缺口登记、双态证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
