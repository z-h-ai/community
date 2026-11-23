# Community 架构底图 · 开工必读
依据为附件 community-main 的静态源码。以下“现状”是实现证据，不代表已经在服务器跑通。“拟建”是包的实施约定。“待实测”必须在 C 中产生匿名/角色、状态、DOM、网络证据后才可转为“验证通过”。定位路径相对 community 仓库根；下文 SRC = apps/web/src。没有发现按钮字面量不能证明按钮不存在。先查 UI 组合、子组件和条件分支。

## 读图与修改顺序

| 层 | 现状与源码入口 | 数据 Agent / 渲染 Agent 边界 |
|---|---|---|
| 路由及壳 | SRC/app/layout.tsx 是根；(main)/layout.tsx 服务端 getSession，预取 session 及按 config 启用的组织列表，水合到客户端。public layout 用 SidebarProvider/AppSidebar/MobileCategoryNav/TabBar。account layout 根据 pathname 对活动投稿编辑等路径特殊渲染。auth 属 (app)；docs 独立布局 | 单独的共享壳写入者负责 provider、演示会话与壳。子页只读合同。目录名 (public)/(account) 不足以推断访问权限 |
| Page / metadata | 路由可以同时调用数据库、服务端 HTTP、getSession 与 generateMetadata；一些入口仅传 route param 给客户组件 | 同时审查正文与 metadata。fixture 选择在服务端、浏览器和请求缓存中一致。并行场景须隔离，不让首次请求的场景污染其他会话 |
| 展示和交互 | SRC/modules/public、modules/account 按域拆页；SRC/features 下 event-submissions、events、hackathon、permissions 等承载共享行为；packages/ui/src 是全局 UI | 渲染 Agent 写分配的页面/模块。若需通用控件，在任务卡登记所有调用方，由共享组件负责人处理。禁止改全局 Button 解局部差异 |
| 查询 | Server component 可直接读 @community/lib-server/database；客户端有 fetch、React Query 的 key、refetch、轮询；还有经服务器回源 API 的详情页 | mock Agent 提供同一数据集的 list/getById/canView 投影。仅截浏览器网络无法覆盖 SSR 和直查库。必须使首次渲染、刷新、客户端重取三者一致 |
| API 与持久化 | SRC/app/api/[[...rest]]/route.ts → Hono handle(app)，SRC/server/app.ts 挂 /api 与各域 router；另有独立 Next route（如 api/projects/my-projects、docs-search）。packages/lib-server/src/database/prisma/schema.prisma 约束长期实体 | 本地演示模式读 fixture，不改 Prisma schema，不做 seed。真实端点仍按自身权限运行；UI 中藏按钮不等于 API 授权 |
| 动态内容与身份 | MDX、静态内容、会话、组织角色、活动管理员、站点管理员各有独立来源；PUBLIC/[...rest] 分发 notFound，动态参数非额外页面 | 不给 MDX 塞随机卡片，不伪造真实认证。角色模拟只能在本地演示边界，演示入口不执行外发/生产写操作 |

## 数据字典与可复用查询

EventProjectSubmission 同时关联 eventId/projectId/userId，数据库对 (eventId,projectId) 唯一；projectSnapshot 是提交时快照。Event、Project、ProjectMember、EventRegistration、Organization、User 是独立实体。演示投稿至少提供目标 DTO 实际消费的项目/快照、提交者、封面回退、状态和所属活动。不能生成一个 work.id 同时承担三种 ID。真接口的 EventSubmission 类型见 SRC/features/event-submissions/types.ts；Prisma 原始行与这个 DTO 不等价。

- 列表/详情/关联读取共享同一场景上下文：scene、now、role、organization、locale。例：活动 ev-lab、项目 proj-map、投稿 sub-map 三层分别取数。设置 showVotesOnGallery=false 后服务器响应中敏感字段及 UI 均按真实权限处理；用独立场景验证响应，不只看 DOM。
- “空”有五类：真实数据集为空、筛选无命中、记录不属于当前父对象、权限不可见、读取故障。分别显示首个业务引导、清除筛选、404、登录/无权、重试。加载中属于单独瞬时状态。
- 实施前每个页面的出边都分类为浏览（Link/router）、状态（query/hash/tab）、业务写（mutation）、守卫（redirect/notFound）、外部/新窗、无操作。对回调、二维码、计时、MDX 动态链接用真实输入补充运行证据。
- 接受任务前对目标页核查：谁挂 layout、如何获取 identity、metadata 和 body 查谁、子组件会不会另发请求、按钮是条件隐藏还是没有实现。由调查者把证据登记到卡中，再派 mock 或渲染工作。详见 [主链](browse-flow.md) 与 [全域交互表](domain-flows.md)。

**按需查源码，避免读全站。** 在 C 根执行 `python3 docs/design-system/architecture/trace-page.py . '/events/[eventId]' --depth 5`。该只读脚本按当前页追本地 import，逐行打印 NAV/DATA 候选：用 rg 过滤出 WorksSection、submissions 等符号。可用确切 URL 模板或当前快照 P 编号；路由有增删后优先用 URL。脚本不解析所有 TypeScript 动态导入/间接回调、共享包或祖先 layout，不代替人工沿代码追踪及浏览器验证。
