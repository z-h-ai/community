# 工单 FIX-R1-02 · 角色 R1：修复 QA-02 FAIL-1（demo 模式 /events 列表不可用）

| 字段 | 值 |
|---|---|
| 角色 | R1 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 来源 | QA-02 FAIL-1（报告 runs/qa/qa-02-report.md）：demo(full.json) 下 /events 列表仍打真实 /api/events（500×3）、0 张卡片、FLOW 第 2 跳断链 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 任务
1. 读 qa-02-report.md 的 FAIL-1 证据节与 IMPL-R1-01 交付说明，定位 `apps/web/src/app/(main)/(public)/events/page.tsx` + `EventListWithFilters.tsx`（及 MyEventsListContent 等本页查询组件）。
2. demo 源（DEMO_JSON 开启）下列表数据切到 demo 数据源：优先 server 投影（demo reader listEvents），客户端查询在 demo 源下改用 `/api/demo/*` 对应列表端点（先读 apps/web/src/server/routes/demo.ts 确认现有端点；若列表端点缺失，登记依赖 M 而非自行加端点）。demo-off 行为零变化。
3. 筛选/tab（status/hostType/tab=my|manage）在 demo 源下的行为：能过滤的过滤（client 侧或投影参数），不能的如实降级并登记，不伪造。
4. 自验（真实运行）：full.json 下 /events 渲染 ev-lab/ev-next 卡片且 0 次 /api/events 500；votes-hidden 与 submissions-disabled 下列表卡片对应降级；demo-off 行为与修复前一致；empty.json 空态保持。双视口截图。
5. type-check + lint 本单文件 0 错误。

## 白名单
同 IMPL-R1-01（P088 页面与其专属组件、home 模块本单无任务禁改）；server/demo 与 routes/demo.ts 只读。

## 交付
修复说明（数据流 before/after）、自验证据（含 curl/网络面板摘要）、双视口截图、type-check/lint 结果。最终返回纯文本摘要。
