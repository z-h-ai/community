# 工单 IMPL-R2-14 · 角色 R2：B24+B25 内容组织管理与模板七页（P013/P021/P023/P024/P025/P026/P027）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工，第七实例，B24+B25 域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B24 + B25（docs/design-system/pages/batches/B24.md、B25.md） |
| 页面 | P013 /admin/comments、P021 /admin/events、P023 /admin/organizations/[id]、P024 /admin/organizations、P025 /admin/projects、P026 /admin/tasks、P027 /admin/templates |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化 |
| 状态 | DONE |

## 必读
- pages/batches/B24.md + B25.md + pages/cards/P013/P021/P023/P024/P025/P026/P027.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 域私有常量族样板：modules/public/tasks/components/huahuo-tasks.ts（同值不同名勿 import 他批域）

## 勘察已确认（主 Agent 实证）
- admin 在 app/(main)/(account)/admin/；七页子目录相互独立（comments/events/organizations/projects/tasks/templates）
- **admin 共享壳 layout.tsx+AdminNav.tsx 归 IMPL-R2-13 所有——本单禁碰只消费**；SidebarContentLayout 禁碰
- P023/P024 organizations：admin 侧按 ID 的表单与列表；与公开域 modules/account/organizations/**（B13–B16 已签收）独立——本单只动 admin 侧
- P025 projects / P026 tasks：admin 侧列表与权限；与公开域 modules/public/{projects,tasks}/**（B17/B18 已签收）独立
- P027 templates：模板动作指向正确 templateId；空态可恢复；编辑用 B06 契约
- 登录墙：admin 页匿名 307；取证需 fixture 库 admin 身份

## 施工范围
1. 七页全套花火化：画布/卡族/选中 ink/主 CTA 橙/标签四族/D-7 错误橙/HH_TABLE 表格语言/空态虚线卡。
2. P013 comments：正常/待处理筛选、详情、处理权限；删除/通过写动作零点击。
3. P021 events：不同状态活动筛选+管理入口。
4. P023 organizations/[id]：有效/无效 id 两态；表单返回组织列表链路零变化。
5. P024 organizations：org-1 与空列表两态；列表→后台编辑表单链路。
6. P025 projects：proj-map 与独立项目检索；所有者/状态核对。
7. P026 tasks：可管理任务筛选+操作权限；无匹配态。
8. P027 templates：可编辑/无模板两态；templateId 指向正确性核对。
9. demo 缺口如实登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(account)/admin/{comments,events,organizations,projects,tasks,templates}/**
**禁止**：admin 共享壳（layout/AdminNav——R2-13 域）、admin 其他子目录（config/dashboard/debug/emails——R2-13；badges/certificates/contributions/functional-roles/users/volunteer-roles——R1-15）、SidebarContentLayout 本体、modules/public/**、modules/account/**（公开/账户域已签收）、packages/ui、globals.css/styles/**、server/demo/**。

## 自验（真实运行）
1. fixture 库（库名 community_r2b24_qa）admin 身份登录态七页真渲染双视口 + 匿名 307；用后 DROP WITH (FORCE) 复核 pg_database 计数 0（fixture 法先例 IMPL-R1-11-report.md）。
2. 真实点击：筛选/状态切换/空态/无效 id 形态/返回列表；删除/处理/保存写动作零点击（弹窗开→取消可取证）。
3. 全批 computed 零红零靛蓝；type-check + lint exit 0（并行单在途报错以白名单 scoped 通过为准）。
4. 证据入 runs/qa/shots/impl-r2-14/。

## 边界
- D-8 红线：--brand-main/--brand-gradient/--primary 语义链禁改——页内消费用原生元素+HH 常量替代。
- 交付后随 QA-12 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9930 段，锁被持有则错峰）；fixture 库 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、写动作红线核对、demo 缺口登记、证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
