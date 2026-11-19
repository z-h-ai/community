# 工单 IMPL-M-01 · 角色 M：演示数据层接线（已批准提案 tasks §2.1–2.2）

| 字段 | 值 |
|---|---|
| 角色 | M（mock/数据适配，演示层唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui，HEAD 700a74e1 + 未提交规范/审计/提案文件，均为已批准内容，直接在此之上工作） |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 批准上下文
提案 refactor-huahuo-full-ui 已获用户批准（4 项裁决按 design.md 默认建议）。design.md D-4 是本单需求来源。

## 必读（按序）
1. openspec/changes/refactor-huahuo-full-ui/design.md（D-4）、proposal.md
2. specs/huahuo-demo-data/spec.md（本单验收 = 这 3 条 requirement 的 6 个 scenario）
3. docs/design-system/data/README.md、contracts.md、actions.md、domains.md
4. docs/design-system/data/community-demo.json（种子）、scenes.py（现有场景派生方式）
5. runs/audit/q-contract-v1.md（BLOCK-01/02/03、GAP-02/03 身份与场景要求）
6. runs/audit/a-mapping-v1.md（五页数据来源：P081 直查库、P084 HTTP 回源、P086/P088 Hono+React Query）
7. apps/web/src/server/ 现有结构（app.ts 挂载方式、routes/ 域路由风格）

## 任务
1. **demo reader 模块**：新增 `apps/web/src/server/demo/`——`loadScene()` 读取 `DEMO_JSON` 环境变量指向的 JSON 文件；未设置时返回 null，全部调用方走真实适配层（零行为差异）。投影接口与 contracts.md DTO 对齐：list/getById/canView 按 architecture/README.md「同一场景上下文」规则（scene/now/role/locale）。TypeScript strict、禁 enum（用 const 对象）、tab 缩进、Biome 风格（AGENTS.md 规范）。
2. **场景文件集**：生成 `apps/web/fixtures/demo/{full,empty,partial,votes-hidden,submissions-disabled,read-fail}.json`。种子沿用 community-demo.json 实体与稳定 ID（ev-lab、proj-map、sub-map 三层链）；empty=全空社区；partial=活动存在但子集合空；votes-hidden=showVotesOnGallery=false（响应与投影都不含敏感字段，非 UI 隐藏）；submissions-disabled=投稿关闭；read-fail=读取故障触发（reader 对该场景抛错/返回故障标记，页面可呈现错误态）。不完整内容场景要素并入 full 或单列：缺图、长标题、无封面成员至少各 1 条。
3. **身份扩展**：fixture users 增加角色字段使组织管理员/站点管理员可表达（对齐 q-contract BLOCK-02）；游客身份=无 session。canView/canManage 投影按真实权限规则（GUARD：票数显隐、成员与组织权限）。
4. **端点/取数**：SSR 与客户端 refetch 同源。若需客户端端点，在 Hono `server/routes/` 新增 demo 路由并挂载到 `server/app.ts`（仅此两处可动 server 现有文件；挂载行为受 DEMO_JSON 开关保护，关闭时路由返回 404 或空，不干扰真实 API）。禁止浏览器直读 JSON 文件路径。
5. **开关与文档**：写入 `apps/web/fixtures/demo/README.md`——开启方法（env 示例）、场景切换、重置方法、与生产隔离声明；并在 docs/design-system/data/README.md 的演示模式段落追加 3–5 行入口说明（不改该文件其他内容）。
6. **自测**：对每个场景运行读取投影冒烟（node 脚本或现有 verify.py 扩展均可，扩展需新增文件不改 scenes.py/verify.py 原有行为）；验证关闭 DEMO_JSON 时 reader 返回 null 且路由不响应演示数据。产出证据命令与输出摘要。

## 文件白名单（唯一写者=本单）
新增：`apps/web/src/server/demo/**`、`apps/web/fixtures/demo/**`
可改（仅限下述接触点）：`apps/web/src/server/app.ts`（挂载行）、`apps/web/src/server/routes/`（新增 demo 路由文件）、`docs/design-system/data/README.md`（演示模式段）
禁改：页面/组件/layout、globals.css、tailwind.config、packages/ui、qa/ 目录、prisma schema、真实域路由逻辑

## 交付与验收证据
- 代码 + 场景文件 + README
- 自测记录（每场景一条：场景名 → 读取摘要行数/关键字段/权限行为）
- 最终返回：交付文件清单、启动命令示例、每场景一行自测结论、遗留依赖（如有）

## 下一步
完成后主 Agent 集成检查 → S/R 工单引用本单接口；Q 在波次一验收时按 specs/huahuo-demo-data 6 scenario 复验。
