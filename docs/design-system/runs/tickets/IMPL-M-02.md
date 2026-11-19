# 工单 IMPL-M-02 · 角色 M：series 域 demo 投影补齐

| 字段 | 值 |
|---|---|
| 角色 | M（演示数据层唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 背景 | R1-05 登记：B08 公开页 P090/P089 在 demo 模式无数据源，数据态验证不了 |
| 类型 | demo 数据层扩展（B09 前置；与 QA-07 之后派发） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- apps/web/src/server/demo/（types/identity/load-scene/projections/errors/index 六模块既有模式）
- apps/web/fixtures/demo/（6 场景 JSON + generate.py + smoke.mts + smoke-routes.mts）
- data/contracts.md event-series 域契约 + R1-05 登记的字段清单（IMPL-R1-05-report.md）
- B01 建立的 demo-view 投影消费模式（modules/public/events/ 下 demo-view.ts）

## 施工范围
1. **series fixture 数据**：在 full 场景补 series 数据（≥2 个系列，含 slug/title/description/coverImage/tags/isActive/organization+organizer/_count.events/_count.subscriptions；详情含 richContent + events[]（shortId/startTime/isOnline/address/_count.registrations））；empty/partial 场景按各自语义补对应态；votes-hidden/submissions-disabled/read-fail 场景不涉及 series 可不动（说明即可）。
2. **server/demo 投影**：series 列表/详情投影 + 端点（GET /api/demo/event-series、GET /api/demo/event-series/[identifier]），no-store 口径与既有 9 端点一致；gate 已收窄 /demo/*（FIX-M-03），新端点自然被覆盖——冒烟验证 demo-off 下新端点 404 DEMO_DISABLED、demo-on 200。
3. **订阅动作端点**：按 contracts.md 的订阅动作契约投影（demo 只读口径——若订阅是写动作，按 demo 层既有只读原则处理：端点返回只读投影或登记不支持，不造假写成功）。
4. **消费侧**：B08 页面取数若走真实 /api/event-series（RSC 直读），M 不改页面文件——若投影需要页面侧 demo 分支消费，登记给 R1（文件归属页面域），本单只保证端点/投影就绪；如页面已按 P084 模式留了 demo 分支则直接可用。
5. smoke 扩展：smoke-routes.mts 增新端点断言，保持全 PASS；generate.py 同步更新。

## 白名单（唯一写者）
- apps/web/src/server/demo/**
- apps/web/fixtures/demo/**
**禁止**：页面文件、modules/**、packages/ui、globals.css。

## 自验（真实运行）
1. DEMO_JSON=full.json：新端点 curl 200 + 投影字段与 R1-05 登记清单一致；P090 /events/series 与 P089 /events/series/<slug> 页面在 demo-on 下真实渲染出系列数据（若页面无 demo 分支消费则登记给 R1，只验端点）。
2. demo-off：新端点 404 DEMO_DISABLED；真实 API 不受影响（复验 FIX-M-03 口径抽 1 端点）。
3. smoke.mts + smoke-routes.mts 全 PASS（扩展后计数报告）。
4. ISOLATE：关闭演示零差异冒烟。
5. type-check + lint 真实 exit 0。
6. 证据入 runs/qa/shots/impl-m-02/。

## 边界
- 无 DATABASE_URL：live series 路径照旧登记。
- 交付后 QA 随 B09 批统一验收或聚焦复验。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：新增端点/投影清单、fixture 变更摘要、页面消费情况（端点就绪/页面分支登记）、smoke 计数、ISOLATE 结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
