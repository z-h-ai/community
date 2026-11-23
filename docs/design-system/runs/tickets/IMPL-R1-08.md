# 工单 IMPL-R1-08 · 角色 R1：B11 个人动态与消息四页（P030/P040/P041/P047）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B11（docs/design-system/pages/batches/B11.md） |
| 页面 | P030 /chatbot、P040 /me/bookmarks、P041 /me/contributions、P047 /notifications |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化 |
| 状态 | PENDING → DONE（施工完成待 QA-09 验收；交付报告 docs/design-system/runs/tickets/IMPL-R1-08-report.md，代码不 commit） |

## 必读
- pages/batches/B11.md（业务断言）+ pages/cards/P030/P040/P041/P047.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ rules/r-contract-v1.md
- 已签收样板：huahuo-events.ts/hh-style.ts 常量族、B06/B08/B09/B10 交付形态、AuthWrapper 卡壳语言

## 施工范围（先勘察后施工，逐页报告实际文件路径与行数）
1. **P030 /chatbot**：app/(main)/(account)/chatbot/page.tsx → AiChat（modules/account/ai/components/AiChat.tsx）花火化：会话列表/输入区/消息气泡/错误回执失败重试区。业务断言：输入发送只走 mock/既有 API 口径（**不新增真实 AI 调用能力**），结果区失败/重试态按花火橙错误语言（D-7）。
2. **P040 /me/bookmarks**：页内自足组件（273 行）花火化：收藏卡（Badge/Button/Card/Tabs）、空集合 HH_CARD_DASHED 空态、无记录反馈；MobilePageHeader 本体是 S-06 白名单（禁碰），若 S-06 未完成其旧形态如实取证登记。
3. **P041 /me/contributions**：ContributionDashboard（modules/account/contributions/）花火化：统计卡/图表色/空态；统计仅当前用户口径零变化。
4. **P047 /notifications**：page.tsx（RSC db 直读 + session redirect）+ 页内 NotificationsMessageCenter：未读/已读/无通知三分态、分类、关联跳转；登录墙预期（匿名 redirect），登录态内容 BLOCKED 登记（无库）不造假数据。
5. 全批：画布 #FAFAF8、主 CTA 橙、selected/ink、零红色（D-7 错误橙）；demo 投影缺口（chatbot 会话/bookmarks/contributions/notifications 读模型）逐页登记给 M（M-03 候选），demo-on 无投影时落既有错误/空态终态如实取证。

## 白名单（唯一写者）
- app/(main)/(account)/chatbot/**、app/(main)/(account)/me/bookmarks/**、app/(main)/(account)/me/contributions/**、app/(main)/(account)/notifications/**
- modules/account/ai/**、modules/account/contributions/**
**禁止**：modules/public/shared/components/MobilePageHeader.tsx（S-06）、packages/ui、globals.css、app/(main)/(account)/settings/**（B12/R2-08）、modules/public/organizations/**（B13/R1-09）、server/demo/**。

## 自验（真实运行）
1. 四页 1440/390 双视口真实渲染截图（匿名可达终态：P030/P040/P041 看无库/demo 实际终态，P047 登录墙 redirect）；空集合/空会话/无通知空态逐页取证。
2. 真实点击：P030 输入发送（mock/既有口径）+失败重试区；P040 标签切换/详情点击/无记录反馈；P041 空态；P047 分类切换（可达态）。
3. demo-on（full.json）与 demo-off 双态网络留痕（demo-off 0 次 /api/demo/*）。
4. 全批 computed 零红；type-check + lint exit 0。
5. 证据入 runs/qa/shots/impl-r1-08/。

## 边界
- 登录态数据（已收藏/历史会话/通知内容）无库 BLOCKED 登记，与 P042/P110 同口径。
- MobilePageHeader 旧形态随 S-06 收敛，本批不判 FAIL。
- 交付后随 QA-09 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9300+，锁被持有则错峰串行）。

## 最终返回
纯文本：逐页改法与样板对照、demo 缺口登记清单、双态证据路径、真实点击结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
