# 工单 IMPL-R1-07 · 角色 R1：P090/P089 接线 series demo 投影（页面 demo 分支）

| 字段 | 值 |
|---|---|
| 角色 | R1（series 页面域负责人，B08 施工者域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 背景 | IMPL-M-02 已交付 /api/demo/event-series 列表/详情/订阅端点与 fixture（3 系列：组织齐全版/个人全空版/归档版）；但 P090/P089 为 RSC 直读真实 API、无 demo 分支，demo-on 无库时渲染错误边界 |
| 类型 | 数据分支接线（视觉零改动，B08 已签收形态不回归） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- IMPL-M-02-report.md（端点字段/投影口径/README 不对称说明）
- B01 已签收 demo 分支样板：modules/public/events/ 的 demo-view.ts（demoSubmissionListToGalleryResponse 等）与 P081/P086/P084 页面的 demo 分支结构、vote/page.tsx 的「demo 分支先于 session 门」结构
- apps/web/src/server/demo/index.ts 导出的 reader 接口（createDemoReader）

## 施工范围
1. P090 /events/series 与 P089 /events/series/[slug] 的页面取数层加 demo 分支：demo-on 时走 /api/demo/event-series*（或 reader 直读，对齐已签收页所选模式），demo-off 时走真实 API 零变化。
2. **视觉零改动**：B08 已签收的 3 列系列卡/详情页头/空态/404 形态不回归；demo 数据只是让同一形态渲染出内容。
3. 边界态对齐投影口径：归档系列非管理者 404、列表分页字段、`_count` 不对称两处（README 已固化）按 demo 实际数据自然呈现，不为对齐而改页面逻辑。
4. demo-off ISOLATE：零行为差异（0 次 /api/demo/*）。
5. 订阅写动作：demo 层 405 DEMO_READ_ONLY——页面订阅按钮在 demo-on 下的反馈按已签收页只读交互口径处理（对照 P085 撤销投票只读 toast 先例），不改业务逻辑。

## 白名单（唯一写者）
- apps/web/src/app/(main)/(public)/events/series/ 下列表与详情页面文件及其取数层私有组件（先 grep 确认仅 P090/P089 消费）
**禁止**：server/demo/**（M 域）、B08 已签收组件视觉、huahuo-events.ts、其他批次页面、packages/ui、globals.css。

## 自验（真实运行）
1. demo-on（full.json）：P090 渲染 3 系列卡（含个人全空字段版与归档版的边界呈现如实取证）；P089 详情渲染（events 列表/订阅按钮只读反馈）；P089 不存在 slug → 404 形态；双视口截图。
2. demo-off：P090/P089 走真实 API（无库 500 错误边界为既有终态，零行为差异）+ 0 次 /api/demo/* 网络留痕。
3. type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r1-07/。

## 边界
- P039/P038/P037 管理页（account 侧）不在本单范围（登录墙 BLOCKED 待库）。
- 交付后随 QA-08 统一验收（P090/P089 数据态补验 + B08 签收确认）。

## 资源收尾
dev server 用完即停复查端口消失（9090+，锁被持有时错峰）。

## 最终返回
纯文本：接线模式与样板对照、demo-on/off 双态证据路径、ISOLATE 留痕、type-check/lint 退出码、改动文件清单、资源收尾确认。
