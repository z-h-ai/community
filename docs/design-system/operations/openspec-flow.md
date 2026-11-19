# AI-native SDLC 如何落到当前仓库 OpenSpec
采用附件 openspec/AGENTS.md 的三阶段流程；开工读取 workCtree 中当前版本。本文给出的建议 change-id 为 refactor-huahuo-full-ui，先查是否存在冲突。

| 阶段 | 执行与文件 | 完成条件 |
|---|---|---|
| intend | operations/intend.md 记用户目标和范围，实际提案引用它 | 使用community业务、花火视觉、全站范围、顶栏、workCtree |
| audit | A/D/Q分别产出架构/动作、视觉抽象、验收预期 | 必需路径已追踪，未知明确列探针 |
| spec | 在 openspec/changes/refactor-huahuo-full-ui/ 写 proposal.md；specs/<capability>/spec.md 写delta | ADDED/MODIFIED/REMOVED按真实变化，既有能力优先修改；每条至少一个#### Scenario |
| plan | 同目录 design.md 引用本包规则/fixture/页卡；tasks.md列依赖、页号、工单、负责人和验收 | 对应team角色，逐批串行推进；每批中的独立文件工作可并行，主Agent顺序集成；说明该编排并遵循当前仓库要求 |
| approval | openspec validate refactor-huahuo-full-ui --strict；提交具体提案审阅 | 记录用户批准的具体范围与版本；无批准不能开始业务实现 |
| implement | 每批先读proposal/design/tasks，执行M/S/R工单 | 实测前不勾选完成；工单保留状态和失败证据 |
| verify | Q独立核对UI、数据、真实点击、权限、responsive；运行lint/type-check/build | 每项完成后才勾任务；范围内遗漏保持未完成 |
| review/archive | 用户评审可运行结果；部署之后按仓库要求另做归档PR | openspec archive与当前spec同步，最后validate；不得为使台账干净提前归档 |

在 workCtree 执行的前置命令：
 
    openspec list
    openspec list --specs
    openspec spec list --long
    openspec validate refactor-huahuo-full-ui --strict
 
CLI不可用时先查仓库安装方式和现有package scripts。仍不可用则标验证受阻，可继续准备文档，不能声称严格校验通过。不会自动安装任意最新版本来改变仓库流程。

批准来源：仓库 openspec/AGENTS.md 明确要求 “Do not start implementation until proposal is approved”。此前对本执行包的修改授权允许创建规范和准备提案，不自动等于批准一份尚未生成的实际变更提案。已有同范围明确批准时记录并复用，不重复请求。

MUST保持一套需求编号。operations/spec.md是规格模板/目录，提案生成后执行真值在该change的delta specs；design和页卡用链接引用，变更时同时标记受影响工单/旧截图失效，避免两套相互矛盾的指标。
