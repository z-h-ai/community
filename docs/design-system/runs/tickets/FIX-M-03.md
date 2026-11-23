# 工单 FIX-M-03 · 角色 M：修复 F-NEW-2 demo gate 拦截真实 API（生产阻断）

| 字段 | 值 |
|---|---|
| 角色 | M（演示层唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 来源 | QA-03 新发现 F-NEW-2（qa-03-report.md）：DEMO_JSON 未设时 `routes/demo.ts` 的 `.use("*")` gate 经 `server/app.ts:73` 以 `"/"` 路径挂载，注册为全局中间件，拦截其注册点之后的所有真实路由——实测 `/api/events`、`/api/leaderboard`、`/api/tasks`、`/api/posts` 全部 404 `DEMO_DISABLED`；挂载在前的 `/api/version`、`/api/community-stats`、`/api/health` 正常 |
| 级别 | 生产阻断（合并前必须修复） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 任务
1. 读 `apps/web/src/server/app.ts`（挂载行 :73 附近）与 `apps/web/src/server/routes/demo.ts`（gate 中间件）。
2. 修复：gate 拦截范围收窄到 demo 路由自身——推荐把挂载路径改为显式前缀（如 `app.route("/demo", demoRouter)` 且端点去掉自带 `/demo` 前缀），或 gate 改为仅匹配 `/demo/*`；选择最小 diff 且不改变现有端点 URL 的方案（现有端点 `/api/demo/*` 的 URL 是已冻结接口，R1/R2 已消费——**保持 URL 不变**是硬约束）。
3. 修复后 demo-off 下真实 API 全部恢复（/api/events、/api/leaderboard、/api/tasks、/api/posts、/api/version 等抽查返回非 DEMO_DISABLED）；demo-on 下 /api/demo/* 九端点行为与 QA-01/02 记录一致（404 gate、no-store、场景正确）。
4. 自验：demo-off 与 demo-on（full.json）双态启动，curl 抽查上述真实端点 + demo 端点矩阵；复跑 M 冒烟 smoke-routes.mts（15/15）确认无回归。
5. type-check + lint 0 错误。

## 白名单
`apps/web/src/server/routes/demo.ts`、`apps/web/src/server/app.ts`（仅挂载相关行）；fixtures/demo 冒烟脚本如需适配仅限 smoke-routes.mts；其余禁改。

## 交付
修复 diff 说明、双态自验矩阵（端点 × 开关 × 结果）、smoke-routes 复跑结果、type-check/lint 结果。最终返回纯文本摘要。
