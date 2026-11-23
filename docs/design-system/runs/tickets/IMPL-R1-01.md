# 工单 IMPL-R1-01 · 角色 R1：B01 批次施工——P070 首页 + P088 活动列表

| 字段 | 值 |
|---|---|
| 角色 | R1（页面施工队 1） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 页号 | P070（/ 首页）、P088（/events 活动列表） |
| 基线 | QA-01 通过的集成版本（diff 指纹 d5ae2e748a22da88 之后的新增改动均视为可用前置） |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. 页卡：docs/design-system/pages/cards/P070.md、P088.md（本单视觉与结构需求来源）
2. 规则：rules/full-style.md + huahuo-derived-v1.md（组件样式真值）+ rules/browse.md、home.md（对应版型）
3. 审计：runs/audit/a-mapping-v1.md 中 P070/P088 章节（entry、数据来源、出边、A-01/A-02 合同、F-06）+ d-conflicts-v1.md 相关条目
4. 数据：apps/web/fixtures/demo/README.md + apps/web/src/server/demo/（reader 接口：loadScene/createDemoReader/projections/errors）+ data/contracts.md
5. S 交付物：modules/public/shared/components/{TopBar,TabBar,StatusState}.tsx + globals.css @theme（token 工具类，bg-hh-*/text-hh-* 等，禁止硬编码色值）
6. qa/oracle.json（P070 作品墙几何与五条 ID 断言——你的实现必须满足既有 oracle）

## 任务
**P070 首页**
1. 按 P070 页卡 + rules/home.md 用花火视觉重排九个 section；替换旧视觉类为 hh token 工具类。
2. **新增数据面**（A 合同 A-01/A-02）：「近期活动」区块 + 「作品墙」区块——server 侧经 createDemoReader()（DEMO_JSON 开启时）或真实读取路径取活动列表与投稿画廊数据；作品墙几何满足 oracle 断言；空场景（empty.json）呈现首个业务引导而非空白。
3. SSR、generateMetadata、客户端刷新同源（如有 CSR refetch 则走 /api/demo/* 端点或真实端点，受开关保护）。

**P088 活动列表**
4. 按 P088 页卡花火化列表页：筛选/页签选中态用 ink（C-05）、卡片按值表、列表/网格切换如页卡要求。
5. **修复 390 横向溢出**（QA-01 发现 scrollWidth 479>390，溢出源在本页组件：glass-panel/卡片栅格/横滚条）。
6. **补 React Query 错误 UI**（A 审计 F-06：错误无 UI）——查询失败呈现重试态（用 StatusState 组件或同语言），游客 tab=my/manage 降级行为保持。
7. 顶栏/TabBar 导航入口的可达性断言：从 / 点击「活动」可达本页；本页到 /events/[eventId] 的卡片链接真实可达。

**共同要求**
8. 对象归属以 community 模型为准；demo ID（ev-lab 等）与真实 ID 在同一渲染路径兼容。
9. 移动 390 + 桌面 1440 双视口自查截图；`pnpm type-check` + `pnpm lint` 真实运行。
10. 每个新按钮/链接：动作 ID、目标路由、权限、空/错态齐备（CTRL 编号）。

## 文件白名单（唯一写者=本单）
- `apps/web/src/app/(main)/(public)/(home)/page.tsx` 及 P070 专属组件文件
- `apps/web/src/app/(main)/(public)/events/page.tsx` 及 P088 专属组件文件
- 上述两页专属组件的定位：沿 import 树识别仅被 P070/P088 消费的文件；**共享组件**（被其他页面消费的）禁改，登记到交付「依赖登记」由主 Agent 派单
- 禁改：layout、TopBar/TabBar/token、server/demo/**（只读消费）、qa/、其他页面

## 交付
代码 + 双视口自查截图（runs/shots/r1-01/）+ type-check/lint 结论 + 数据接线说明（开/关演示两态）+ 依赖登记（共享组件需求）。最终返回纯文本摘要。
