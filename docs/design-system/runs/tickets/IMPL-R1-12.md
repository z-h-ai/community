# 工单 IMPL-R1-12 · 角色 R1：B18 任务流四页（P105/P106/P107/P108）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工，第三实例，B18 域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B18（docs/design-system/pages/batches/B18.md） |
| 页面 | P105 /tasks/[id]、P106 /tasks/create、P107 /tasks/mine、P108 /tasks |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；旧玻璃族重灾区（TaskHall glass-panel 消费） |
| 状态 | DONE（2026-11-18 施工完成，见 IMPL-R1-12-report.md；待 QA-11 验收） |

## 必读
- pages/batches/B18.md + pages/cards/P105–P108.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 已签收样板：B01 P088 卡族、B09 HH_CARD_DASHED、C-05 选中 ink、D-7 错误橙

## 勘察已确认（主 Agent 实证）
- 四页消费 modules/public/tasks/components/：TasksTabs（P108 薄壳 23 行）、TaskHall（P108 核心，grep 实证 glass-panel×2 消费 :328/:375）、TaskDetail（P105）、CreateTask（P106）、MyTasks（P107 薄壳 5 行）
- **TaskHall 是旧玻璃族重灾区**：`.glass-panel` 基类定义层由 IMPL-S-07 在途单重定义为花火值（globals.css，非本单白名单）——本单把页内消费点的旧语言（rounded-[1.5rem]/[1.25rem] 大圆角白玻璃类）替换为花火卡族（hh 常量/HH_CARD），不依赖不等待 S-07
- tasks 页面在 (public) 路由组

## 施工范围
1. P108 /tasks：TaskHall 全套花火化（任务列表卡/筛选/搜索 glass-panel 消费点替换为花火语言）；「筛选→详情→返回列表」链路零改动；无匹配空态 HH_CARD_DASHED。
2. P105 /tasks/[id]：TaskDetail 花火化（当前身份可用动作显隐口径零变化）；未知任务 404 形态。
3. P106 /tasks/create：CreateTask 花火化（必填校验错误态 D-7 橙；**提交只用演示响应**红线——不新增真实提交能力，既有提交链零改动）。
4. P107 /tasks/mine：MyTasks 花火化（按当前成员过滤口径零变化、空列表态）。
5. 全批零红、画布 #FAFAF8、主 CTA 橙；demo 缺口（tasks 域投影）登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(public)/tasks/**
- modules/public/tasks/**
**禁止**：MobilePageHeader 本体（消费零改动）、packages/ui、globals.css/styles/**（S-07 在途单域）、server/demo/**、modules/public/projects/**（B17 在途）、modules/public/posts/**（B19 待派）、modules/account/**（B16 在途）。

## 自验（真实运行）
1. 四页双视口真实渲染（匿名可达态为主；登录态动作取证可选 fixture 库，QA-09 先例，用后 DROP 复核 0）；P108 筛选→详情→返回真实点击；P106 校验错误态橙取证。
2. 全批 computed 零红零靛蓝；type-check + lint exit 0。
3. 证据入 runs/qa/shots/impl-r1-12/。

## 边界
- 登录态领取/提交动作 BLOCKED 口径（写动作红线不新增能力）。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9500+，锁被持有则错峰）；fixture 库用后 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、glass-panel 消费点替换清单、写动作红线核对、demo 缺口登记、type-check/lint 退出码、改动文件清单、资源收尾确认。
