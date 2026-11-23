# 工单 IMPL-R1-11 · 角色 R1：B17 项目发现、详情与表单四页（P061/P062/P102/P103）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B17（docs/design-system/pages/batches/B17.md） |
| 页面 | P061 /projects/[projectId]/edit、P062 /projects/create、P102 /projects/[projectId]、P103 /projects |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；项目/投稿语义分离是业务断言核心 |
| 状态 | DONE（R1 第四实例施工完成，2026-11-18；44/44 断言过、tsc/lint exit 0；报告见 IMPL-R1-11-report.md，待 QA-11 验收） |

## 必读
- pages/batches/B17.md + pages/cards/P061/P062/P102/P103.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 已签收样板：B01 P088 活动列表卡、B09 交付形态、HH_CARD/HH_CARD_DASHED、C-05 选中 ink、D-7 错误橙

## 勘察已确认（主 Agent 实证）
- P061 (account)/projects/[projectId]/edit/page.tsx（143 行）+ 页内 ProjectEditForm.tsx；P062 create/page.tsx（184 行）+ 页内 ProjectCreateForm.tsx
- P102 (public)/projects/[projectId]/page.tsx（201 行，db 直读+resolveProjectIdentifier+notFound）→ ProjectDetailClient（modules/public/projects/detail/）
- P103 (public)/projects/page.tsx（23 行薄壳）→ ProjectsTabs（modules/public/projects/components/）
- projects 组件域：modules/public/projects/**（施工前 grep 列全消费清单）；页内两表单归本单
- **注意**：B06 曾交付过 events 域含项目相关页（P036 投稿关联），modules/public/projects 可能已有部分花火化痕迹——施工前 grep 现状，已迁移文件零回归只补缺口

## 施工范围
1. P103 列表：ProjectsTabs（项目 tab 语义）+ 项目卡花火化（对齐 B01 P088 卡族）；**「不把项目总数当投稿数」口径源码复核零改动**；含投稿关联/未投稿两态如实取证。
2. P102 详情：ProjectDetailClient 全套花火化（详情头/正文区/关联投稿区——**项目详情与投稿详情语义分离**，不混用 B01 投稿卡语义）；resolveProjectIdentifier/notFound 零改动。
3. P062 create：表单分组/必填校验错误态橙（D-7）/「原去向」逻辑零改动。
4. P061 edit：字段回填零改动；非所有者拒绝口径零变化（权限门红线）。
5. 全批零红、画布 #FAFAF8、主 CTA 橙、选中 ink；demo 缺口（projects 域投影）登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(account)/projects/**（edit+create 含页内两表单）
- app/(main)/(public)/projects/**
- modules/public/projects/**
**禁止**：modules/public/shared/components/MobilePageHeader.tsx（消费零改动）、packages/ui、globals.css/styles/**（S-07 在途）、server/demo/**、modules/public/events/**（B01/B06 已签收域）、modules/public/tasks/**（B18 在途）、modules/public/posts/**（B19 待派）、modules/account/organizations/**（B16 在途）。

## 自验（真实运行）
1. P102/P103 匿名可达态双视口真实渲染（无库 500/demo 终态如实取证）；P061/P062 登录墙/权限终态 + fixture 库登录态取证（可选，QA-09 先例，用后 DROP 复核 0）。
2. 真实点击：P103 tab 切换→详情→返回；P062 空表单校验错误态；表单 focus 橙环。
3. type-check + lint exit 0；证据入 runs/qa/shots/impl-r1-11/。

## 边界
- 投稿（submission）与项目（project）数据语义分离红线：不为视觉混用数据口径。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9400+，锁被持有则错峰）；fixture 库用后 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、语义分离红线核对、demo 缺口登记、双态证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
