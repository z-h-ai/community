v6首次协调者先读 operations/goal.md、team.md、openspec-flow.md，创建工作树见执行包 START.md。

本版执行入口为根 DESIGN_MIGRATION.md；完整视觉规范见 rules/full-style.md（规则目录内用 full-style.md）。

# community 设计系统 · 迁移入口
产品级品牌规范仍在 requirements-design/ZHIHUI_DESIGN_SYSTEM.md；旧组件示例在 STYLE_GUIDE.md。本目录负责迁移的布局决策、取数/动作契约、任务拆分与验收。首次协调者读 [项目意图](operations/intend.md)、[架构总览](architecture/README.md)、[执行阶段](operations/plan.md)。子 Agent 以一张已分配工单进入。
 
| 情形 | 读什么 |
|---|---|
| 领取或恢复任何任务 | [.agents/skills/migrate-community-ui/SKILL.md](../../.agents/skills/migrate-community-ui/SKILL.md) 与工单/交接 |
| 追社区页面与查询关系 | [架构与数据流](architecture/README.md)、[主链](architecture/browse-flow.md)、[其余域](architecture/domain-flows.md) |
| 领 mock 单 | [数据入口](data/README.md)、[字段与读取契约](data/contracts.md)、[按钮契约](data/actions.md) |
| 领渲染单 | [页/批次机器索引](pages/manifest.json) 指向自己的页卡；按 [规则入口](rules/README.md) 选对应规则文件 |
| 派工、并行和跨会话恢复 | [派单协议](operations/dispatch.md) 与 scripts/ticket.py |
| 验收或失败回流 | [全局规格](operations/spec.md)、[独立 QA 操作卡](qa/README.md) |
 
设计依据冲突：产品语义、权限、真实路由以 community 为准；公共层级与响应式以批准后的迁移规则为准。原规则和新规则不一致时在变更 design.md 只记一条决定、作用范围和影响页号。禁止让子 Agent 自行在三个来源中任选一种。
