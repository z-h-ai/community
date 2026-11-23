# 工单 IMPL-R1-15 · 角色 R1：B23 用户与激励六页（P011/P012/P015/P022/P028/P029）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工，第九实例，B23 域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B23（docs/design-system/pages/batches/B23.md） |
| 页面 | P011 /admin/badges、P012 /admin/certificates、P015 /admin/contributions、P022 /admin/functional-roles、P028 /admin/users、P029 /admin/volunteer-roles |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化 |
| 状态 | DONE（2026-11-18，报告 docs/design-system/runs/tickets/IMPL-R1-15-report.md） |

## 必读
- pages/batches/B23.md + pages/cards/P011/P012/P015/P022/P028/P029.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 域私有常量族样板：modules/public/tasks/components/huahuo-tasks.ts（同值不同名勿 import 他批域）

## 勘察已确认（主 Agent 实证）
- admin 在 app/(main)/(account)/admin/；六页子目录相互独立（badges/certificates/contributions/functional-roles/users/volunteer-roles）
- **admin 共享壳 layout.tsx+AdminNav.tsx 归 IMPL-R2-13 所有——本单禁碰只消费**；SidebarContentLayout 禁碰
- P015 contributions 审核副作用只在沙箱演示——通过/拒绝写动作零点击（弹窗开→取消取证）
- P022 functional-roles 与公开域 modules/public/functional-roles/（B19 已签收）数据同源但页面独立——本单只动 admin 侧
- 登录墙：admin 页匿名 307；取证需 fixture 库 admin 身份

## 施工范围
1. 六页全套花火化：画布/卡族/选中 ink/主 CTA 橙/标签四族/D-7 错误橙/空态虚线卡。
2. P011 badges：徽章与对象关联展示+权限拒绝形态；授予动作零点击。
3. P012 certificates：证书清单/关联对象/访问控制；空态取证。
4. P015 contributions：待审核/已处理筛选；审核副作用沙箱口径零变化（写动作零点击）。
5. P022 functional-roles：角色信息/管理权限/空态。
6. P028 users：用户筛选+身份和可见操作核对（管理员与普通成员样本）。
7. P029 volunteer-roles：两条角色+空列表；角色和所属活动字段不串用（语义分离核对）。
8. demo 缺口如实登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(account)/admin/{badges,certificates,contributions,functional-roles,users,volunteer-roles}/**
- 【白名单补充登记 · 2026-11-18，按页面卡 P011/P012/P015/P022/P028/P029「需要改业务展示组件时把准确路径加到工单再写」程序】六页 UI 全部在业务组件内（page.tsx 为薄壳），以下组件被且仅被本批六页消费（已 grep 验证零跨域消费者），随本单同批花火化：
  - modules/account/admin/components/BadgeManagementCenter.tsx（仅 badges/page）
  - modules/account/admin/components/CertificateManagementCenter.tsx（仅 certificates/page）
  - modules/account/admin/components/ContributionReviewCenter.tsx（仅 contributions/page）
  - modules/account/admin/components/SystemFunctionalRolesManagement.tsx（仅 functional-roles/page）
  - modules/account/admin/components/UserManagementCenter.tsx（仅 users/page；内含局部 RoleAssignDialog/UserDetailsDialog）
  - modules/account/admin/components/UserBadgeAward.tsx / UserBanDialog.tsx / UserCpAdjust.tsx / UserFunctionalRoleDialog.tsx（仅被 UserManagementCenter 消费）
  - modules/account/admin/components/VolunteerRoleManagement.tsx（仅 volunteer-roles/page）
  - modules/account/admin/components/huahuo-admin-people.ts（本批新增域私有常量族，样板 modules/public/tasks/components/huahuo-tasks.ts）
**禁止**：admin 共享壳（layout/AdminNav——R2-13 域）、admin 其他子目录（config/dashboard/debug/emails——R2-13；comments/events/organizations/projects/tasks/templates——R2-14）、SidebarContentLayout 本体、modules/public/functional-roles/**（B19 已签收）、packages/ui、globals.css/styles/**、server/demo/**、modules/** 其他域。

## 自验（真实运行）
1. fixture 库（库名 community_r1b23_qa）admin 身份登录态六页真渲染双视口 + 匿名 307；用后 DROP WITH (FORCE) 复核 pg_database 计数 0（fixture 法先例 IMPL-R1-11-report.md）。
2. 真实点击：筛选切换/状态筛选/空态到达；授予/审核/删除写动作零点击（弹窗开→取消可取证）。
3. 全批 computed 零红零靛蓝；type-check + lint exit 0（并行单在途报错以白名单 scoped 通过为准）。
4. 证据入 runs/qa/shots/impl-r1-15/。

## 边界
- D-8 红线：--brand-main/--brand-gradient/--primary 语义链禁改——页内消费用原生元素+HH 常量替代。
- 交付后随 QA-12 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9920 段，锁被持有则错峰）；fixture 库 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、写动作红线核对、demo 缺口登记、证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
