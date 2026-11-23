# 工单 IMPL-R1-14 · 角色 R1：B21 工具、错误与预览四页（P071/P076/P080/P109）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工，第八实例，B21 域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B21（docs/design-system/pages/batches/B21.md） |
| 页面 | P071 /[...rest]、P076 /contact、P080 /events/[eventId]/layout-preview、P109 /tools/agenda-generator |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化 |
| 状态 | DONE |

## 必读
- pages/batches/B21.md + pages/cards/P071/P076/P080/P109.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 域私有常量族样板：modules/public/tasks/components/huahuo-tasks.ts（B18 最新，同值不同名勿 import 他批域）

## 勘察已确认（主 Agent 实证）
- P071 app/(main)/(public)/[...rest]/page.tsx（catch-all 404 页）——核对 notFound 转交与恢复入口，404 形态花火化
- P076 app/(main)/(public)/contact/**——联系开关开/关两态+无效输入校验态；禁用时按现有规则跳转；勿真实提交（写动作红线）
- P080 app/(main)/(public)/events/[eventId]/layout-preview/**——页内自带 mockEvent，复用其视觉样本，不作全站真实活动读取入口
- P109 app/(main)/(public)/tools/** + modules/tools/agenda/**（AgendaGenerator/AgendaPrintPreview）——有效/缺输入/生成失败三态；离线执行演示，保留输入/结果/错误反馈

## 施工范围
1. 四页全套花火化：画布 #FAFAF8、卡族 24px/line/surface、选中 ink（C-05）、主 CTA 橙、标签四族、D-7 零红零绿错误态、HH_FIELD_INPUT 表单语言、空态虚线卡。
2. P071：404 页面花火化（恢复入口/返回首页 CTA），notFound 行为零变化。
3. P076：开关态+校验错误态（D-7 橙）双态取证；真实提交零点击。
4. P109：生成成功/缺输入/失败三态取证；生成逻辑零改动。
5. demo 缺口如实登记 M-03（tools 域预计无投影）；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(public)/[...rest]/**、app/(main)/(public)/contact/**、app/(main)/(public)/tools/**
- app/(main)/(public)/events/[eventId]/layout-preview/**（仅此子目录；events 其他页 B01/B06/B09 已签收禁碰）
- modules/tools/**
**禁止**：packages/ui、globals.css/styles/**（S-07 已交付）、server/demo/**、MobilePageHeader 本体、modules/public/**（他批域）、modules/account/**、app/(main)/(account)/admin/**（B22–B24 域）。

## 自验（真实运行）
1. 四页双视口真实渲染（匿名可达为主；P080 用页内 mockEvent 路径）；P071 任意不存在 URL 命中 catch-all 形态。
2. 真实点击：P076 开关切校验、P109 生成三态、P071 恢复入口返回。
3. 全批 computed 零红零靛蓝（值表法定橙与 15%/40% 橙环豁免）；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r1-14/。

## 边界
- P076/P109 写动作（真实提交/外部服务）零点击零新增能力。
- 交付后随 QA-12 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9900 段，锁被持有则错峰）；fixture 库（如需）用后 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、写动作红线核对、demo 缺口登记、双视口证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
