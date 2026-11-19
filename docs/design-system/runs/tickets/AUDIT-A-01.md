# 工单 AUDIT-A-01 · 角色 A：架构/交互审计（垂直链 + 共享壳）

| 字段 | 值 |
|---|---|
| 角色 | A（架构/数据流/交互审计） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 起始基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe |
| 页号 | P070（首页）、P088（活动列表）、P081（活动详情）、P086（投稿画廊列表）、P084（投稿详情）+ 12 个 layout + 2 个 error + 2 个 not-found |
| 类型 | 只读审计 + 写 1 个交付文档 |
| 可写文件 | docs/design-system/runs/audit/a-mapping-v1.md（仅此一个） |
| 依赖 | 无 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. docs/design-system/operations/intend.md、team.md、spec.md
2. docs/design-system/architecture/README.md（读图顺序、出边六分类、五类「空」）
3. docs/design-system/pages/cards/P070.md、P088.md、P081.md、P086.md、P084.md
4. apps/web/src 源码（只读）

## 任务
对下列每一项追踪完整链路：page entry → layout chain → 展示组件 → 数据读取（server 直查/HTTP/React Query）→ 权限（session/角色/组织）→ 用户动作（按钮/链接）→ 目标页面或状态。

1. 五页垂直链 P070→P088→P081→P086→P084，逐页登记：entry 文件、layout_chain、metadata 来源、数据提供方（函数/端点）、每个可见动作的出边分类（浏览/状态/写/守卫/外部/无操作）、权限分支。
2. 12 个 layout 各自：挂载哪些 provider、是否取 session、导航组件、对子路由的影响。
3. 2 个 error.tsx + 2 个 not-found.tsx：触发条件、现有 UI 结构、可复用组件。
4. 每页把组件区域分为四类并明确标注：a) 已存在应复用；b) 有组件但缺数据；c) 完成导航/展示确实需补充；d) 尚未核实、需运行页面验证。
5. 对象归属必须以 community 模型为准（Event/Project/EventProjectSubmission/Organization/User；投稿快照 projectSnapshot、(eventId,projectId) 唯一约束）。不得凭外观猜关系；不确定的写入「待探针」。

## 交付（写入 a-mapping-v1.md）
- 逐页 mapping 表（含源码 file:line 锚点）
- 读取/动作合同初稿（每动作：ID、类型、起止、权限、空/错态）
- 待探针清单（静态无法确定、需运行验证的行为）
- 明确声明哪些结论是静态推导、哪些有运行证据

## 边界
- 禁止修改任何源码、rules、qa、页卡
- 不启动服务、不装依赖
- 发现本单外问题登记到文档末尾「依赖登记」节，不自行处理
