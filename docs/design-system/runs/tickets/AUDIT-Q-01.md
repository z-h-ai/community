# 工单 AUDIT-Q-01 · 角色 Q：独立验收合同（冻结预期）

| 字段 | 值 |
|---|---|
| 角色 | Q（独立验收） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 起始基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe |
| 页号 | P070、P088、P081、P086、P084（垂直链）+ 2 error + 2 not-found + 共享壳验收口径 |
| 类型 | 只读分析 + 写 1 个交付文档 |
| 可写文件 | docs/design-system/runs/audit/q-contract-v1.md（仅此一个） |
| 依赖 | 无（与 A/D 并行；A 的 mapping 完成后可补二次核对，不在本单） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. docs/design-system/operations/spec.md（ARCH/DATA/CTRL/UI/FLOW/GUARD/ISOLATE/COVER 编号）
2. docs/design-system/qa/README.md、oracle.json、browse.spec.cjs、playwright.config.cjs、verify-fixture.cjs、report-template.md
3. docs/design-system/pages/manifest.json（B01 批与垂直链页卡）
4. docs/design-system/data/scenes.py 可用场景清单（full/empty/partial/votes-hidden/submissions-disabled）

## 任务
1. 校对 oracle.json：现有断言覆盖哪些页/哪些场景；与 FLOW 要求的链路 / → /events/ev-lab → /events/ev-lab/submissions → /events/ev-lab/submissions/sub-map 是否一致；缺口列清单。
2. 为 4 个 manifest 未覆盖文件制定验收预期：`(main)/(public)/error.tsx`、`(main)/(public)/events/[eventId]/error.tsx`、`(main)/(public)/not-found.tsx`、`(main)/(public)/u/[username]/not-found.tsx`（建议页号 P111-P114，注明为补充编号）。
3. 冻结验收矩阵：桌面 1440 / 手机 390、断点两侧（如 1023/1024）、身份（游客/登录用户/组织管理员/站点管理员）、场景（full/empty/partial/votes-hidden/submissions-disabled/read-fail）、检查面（顶栏/主体/页尾/弹层/横向溢出/固定遮挡）。
4. 列出运行前置条件：Playwright/Chromium 安装方式检查、启动命令、字体/时钟/视口固定方法、轮播帧固定方法、mock 场景注入方法（基于 verify-fixture.cjs 与 scenes.py 现有能力）。
5. 定义失败证据标准：截图命名、trace 保留条件、报告字段（对照 report-template.md）。
6. 定义「共享壳变更使旧签收失效」的判定规则。

## 交付
- q-contract-v1.md：oracle 缺口清单、P111-P114 预期、验收矩阵、运行前置条件、证据标准、签收失效规则

## 边界
- 不修改 qa/ 现有文件与任何源码；对 oracle.json 的修改建议只写入交付文档
- 不运行浏览器测试（本阶段只冻结预期；运行验证在实施阶段）
- 不以施工者自测声明作为证据来源
