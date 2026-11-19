# 工单 IMPL-R2-13 · 角色 R2：B22 站点总览与邮件六页 + admin 共享壳（P014/P016/P017/P018/P019/P020）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工，第六实例，B22 域 + admin 共享壳属主） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B22（docs/design-system/pages/batches/B22.md） |
| 页面 | P014 /admin/config、P016 /admin/dashboard、P017 /admin/debug、P018 /admin/emails/analytics、P019 /admin/emails/campaigns、P020 /admin/emails/dashboard |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；**含 admin 共享壳（layout.tsx + AdminNav.tsx）本单属主** |
| 状态 | DONE（报告 docs/design-system/runs/tickets/IMPL-R2-13-report.md；证据 runs/qa/shots/impl-r2-13/ 25 png + out-r2-13.json 49/49 PASS；未 commit） |

## 必读
- pages/batches/B22.md + pages/cards/P014/P016/P017/P018/P019/P020.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 域私有常量族样板：modules/public/tasks/components/huahuo-tasks.ts（同值不同名勿 import 他批域）

## 勘察已确认（主 Agent 实证）
- admin 在 **app/(main)/(account)/admin/**（(account) 路由组）；layout.tsx getSession 守卫（非 admin redirect /）+ 消费 SidebarContentLayout（modules/account/shared/，B12 已签收共享件禁碰只消费）
- admin 共享壳 = layout.tsx + AdminNav.tsx（含 AdminMobileNav）——归本单唯一所有；B23/B24 单禁碰只消费
- admin 域内目录相互独立：config/dashboard/debug/emails/{analytics,campaigns,dashboard}
- 登录墙：admin 页匿名 307 → /auth/login；取证需 fixture 库 admin 身份

## 施工范围
1. **admin 共享壳花火化**：layout 外壳 + AdminNav（桌面+移动）——导航选中态 ink（C-05）、hover 橙系、画布 #FAFAF8；AdminPermission/hasPermission/isAdmin/getSession 逻辑零改动。
2. P016 dashboard：聚合指标卡/图表（有/无数据两态）花火化；指标与管理入口对应关系零变化。
3. P014 config：授权/只读配置两态；**敏感项不回显口径零变化**；验证与保存确认链 byte 级保留（写动作红线：保存零点击）。
4. P017 debug：两种演示身份及权限矩阵；身份摘要与权限布尔值一致性零变化；禁用真实账号信息。
5. P018/P019/P020 emails 三页：analytics 时间筛选/图例/零值态；campaigns 草稿/已发送区分（**不触发投递**——发送动作零点击红线）；dashboard 概览与入口。
6. demo 缺口如实登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(account)/admin/layout.tsx、app/(main)/(account)/admin/AdminNav.tsx
- app/(main)/(account)/admin/{config,dashboard,debug,emails}/**
**禁止**：admin 其他子目录（badges/certificates/comments/contributions/events/functional-roles/organizations/projects/tasks/templates/users/volunteer-roles——B23/B24 域）、SidebarContentLayout 本体、packages/ui、globals.css/styles/**、server/demo/**、modules/public/**、modules/account/**。

## 自验（真实运行）
1. fixture 库（库名 community_r2b22_qa）admin 身份登录态六页真渲染双视口 + 匿名 307 形态；用后 DROP WITH (FORCE) 复核 pg_database 计数 0。登录态 fixture 法：prisma 直种 Session+better-auth 签名 cookie（先例 IMPL-R1-11-report.md；sign-up 422 基线缺陷勿走注册链）。
2. 真实点击：AdminNav 切换、config 只读态、emails 筛选切换；保存/发送/删除写动作全部零点击（弹窗开→取消可取证）。
3. 全批 computed 零红零靛蓝；type-check + lint exit 0（全仓口径遇并行单在途报错以白名单 scoped 通过为准）。
4. 证据入 runs/qa/shots/impl-r2-13/。

## 边界
- D-8 红线：--brand-main/--brand-gradient/--primary 语义链禁改（收尾批次 S 系单处理）——页内消费用原生元素+HH 常量替代。
- 交付后随 QA-12 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9910 段，锁被持有则错峰）；fixture 库 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、共享壳改动与消费方影响面、写动作红线核对、demo 缺口登记、证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
