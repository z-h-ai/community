# AI-native SDLC 与仓库 OpenSpec 同步
| 阶段 | 执行者与输入 | 必须输出/退出条件 |
|---|---|---|
| intent | 主 Agent 读 intend、现有 PRD、AGENTS.md、STYLE_GUIDE | 记录 C_ROOT/HH_REF/基线/决定；范围引用唯一目标 |
| architecture | 架构 Agent 静态追踪并在可启动处采集现状；数据和 QA 可同时只读调查 | 受影响的源路由→组件→权限→服务器→客户端→目标路径图，未知分支列探针 |
| specify | 主 Agent 依据本文 spec、architecture、rules、data 和 pages 生成变更 proposal.md、design.md、specs/<capability>/spec.md、tasks.md | 每个规范使用编号及 WHEN/THEN；运行 openspec validate <id> --strict；按仓库规定的 proposal 审阅后进入施工 |
| plan | 主 Agent 分配依赖、路径所有权、样本/预期版本、子 Agent 工单 | 每单字段齐全，冲突路径只有一个写者；QA 先冻结预期 |
| mock + shell | 数据 Agent 接通同一域的服务端和客户端；壳 Agent 负责 token/布局/通用控件 | 契约自测与共享壳交付；接口未冻结的页面可只读盘点 |
| render | 页面 Agent 仅在分配的2–6页或一个可复验垂直切片内实施 | 逐页状态、真实链接、截图、差异、复现命令 |
| verify + repair | 独立 QA 与原施工者分开；主 Agent 调度失败整改 | 在同一版本重跑，记录独立证据；新提交使旧签收过期 |
| review | 主 Agent 汇总到 OpenSpec tasks 与逐页台账 | 按页号去重、全站覆盖、已知缺口；不合格保持待办 |


v5补充：共享层先读 shared-files.md 与 rules/full-style.md；S-TOP同时负责public与account祖先壳。S-TOKEN迁移完整字体和全部视觉token。花火原始材料锁定于reference/，测量最终级联值，QA不得沿用v4侧栏或七页边界。
