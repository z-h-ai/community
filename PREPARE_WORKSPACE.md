# 主 Agent 工作区准备操作卡
逐项读取结果再行动。以下命令供执行器按当前情况调用，不是一段必须顺序粘贴执行的脚本。用户已授权准备独立工作树与安装规范。只有无法从证据确定的基线/冲突取舍才提问；可独立完成的检查继续。

## 1. 先确认路径、现场与基线
分别运行：

    git -C /Users/haizhao/project/haizhao/community rev-parse --show-toplevel
    git -C /Users/haizhao/project/haizhao/community status --short --branch
    git -C /Users/haizhao/project/haizhao/community rev-parse HEAD
    git -C /Users/haizhao/project/haizhao/community worktree list --porcelain

核对源目录确为仓库根；检查花火目录含 index.html、assets/app.js、assets/event.js、assets/style.css，并读取源仓库 AGENTS.md、CLAUDE.md、openspec/AGENTS.md。记录源 SHA、工作树列表和未提交文件路径。默认基线为此时已提交 HEAD。未提交文件不会进入新工作树。若用户明确需要某些未提交变更，先查 diff 再决定迁入方式，保持原现场。

## 2. 按实际状态创建或复用
| 观察到的状态 | Agent 执行的动作 |
|---|---|
| workCtree 不存在，feature/huahuo-full-ui 不存在 | 从刚记录的源 SHA 创建新分支和工作树 |
| workCtree 已注册在同一仓库 | 检查它的分支、HEAD、status、迁移记录。若确为本任务则复用当前进度，不能重置回旧 SHA |
| 目标目录存在但未注册为本仓库 worktree | 只读检查目录。保留内容；查明是旧副本、其他仓库或准备未完成。需要目录取舍时提出具体选项 |
| 分支存在而目标不存在 | 查该分支提交和是否绑定其他工作树；确认属于本任务且未绑定时可直接附加该分支，不能使用 -B 覆盖 |
| 目录不存在但 Git 仍注册该路径 | 检查旧工作树位置与原因。需要修复时先说明精确动作，不自动删除目录、prune 或重建 |
| 目标存在但正在进行其他任务 | 保留当前任务，报告冲突路径/分支，让用户选择复用或其他名称 |

新建分支与工作树时，先取得基线变量并检查打印值：

    migration_base="$(git -C /Users/haizhao/project/haizhao/community rev-parse HEAD)"
    git -C /Users/haizhao/project/haizhao/community worktree add -b feature/huahuo-full-ui /Users/haizhao/project/haizhao/workCtree "$migration_base"

仅在确认已有分支属于该任务且尚未绑定时使用：

    git -C /Users/haizhao/project/haizhao/community worktree add /Users/haizhao/project/haizhao/workCtree feature/huahuo-full-ui

核实目标目录与分支：

    git -C /Users/haizhao/project/haizhao/workCtree rev-parse --show-toplevel
    git -C /Users/haizhao/project/haizhao/workCtree status --short --branch

主 Agent 将后续工具工作目录设为 /Users/haizhao/project/haizhao/workCtree。子 Agent 工单同样写这个绝对路径。

## 3. 按文件安装或合并规范
来源为执行包 community-workCtree-v7，目标为 workCtree。逐个比较以下内容；文件不存在时复制，相同时跳过，不同时查看 diff 并合并。不得把整个执行包覆盖进原 community。计划和证据中记录每个有冲突文件的处理。
 
| 来源 | 目标（相对 workCtree） |
|---|---|
| DESIGN_MIGRATION.md | DESIGN_MIGRATION.md |
| PREPARE_WORKSPACE.md | PREPARE_WORKSPACE.md（供恢复核对） |
| .agents/skills/migrate-community-ui/ | .agents/skills/migrate-community-ui/ |
| docs/design-system/ | docs/design-system/ |

优先保留任务工单、用户决定、测试证据及旧版本失败记录；将过期派工/范围明确标为被本版取代。本版仍是全站顶栏和完整花火视觉，七栏目是功能例举。版本冲突无法合理合并时列出精确冲突供用户决定，先处理无冲突文件。

在根 AGENTS.md 追加或更新一次迁移入口：
“本次全站设计迁移读取 DESIGN_MIGRATION.md，按 .agents/skills/migrate-community-ui/SKILL.md 与 operations/team.md 派工。施工路径为 workCtree，恢复从持久工单继续。”
检查 CLAUDE.md：若转交 AGENTS.md 则沿用；若独立内容则追加同一入口，保留原规则。对 STYLE_GUIDE.md 与 requirements-design/ZHIHUI_DESIGN_SYSTEM.md 加本次迁移适用说明和 rules/full-style.md 链接，明确新顶栏/字体/样式的适用性，不批量删旧文档。

## 4. 落盘准备结果
在 workCtree/docs/design-system/runs/workspace-setup.md 记录日期、源路径、源基线SHA、源未提交文件、目标路径/分支/HEAD、花火目录及版本指纹、安装/合并文件、剩余冲突、下一动作。可用 shasum -a 256 计算参考文件校验值，核对 source CSS、HTML和JS版本。

若后续工具需要 C_ROOT/HH_REF，当前会话按以下实际值设置：

    export C_ROOT=/Users/haizhao/project/haizhao/workCtree
    export HH_REF=/Users/haizhao/project/haizhao/huahuo-site

已有 runs/environment.local.json 时先核对，更新所需路径但保留历史。任一格式的恢复记录都要能回答“基线是什么、改到了哪里、证据是什么、下一步是什么”。

## 5. 准备后检查与启动 Goal
再次查看源仓库 status 与目标 status；源工作目录应保持原状态，新增分支/worktree 是预期 Git 元数据变化。目标中必须能读到总入口、Skill、operations/goal.md、team.md、openspec-flow.md、pages/manifest.json，确认110页基线与实际路由的一致性。

依赖安装、运行端口和本地环境配置由 Agent 读取 package.json、锁文件和执行环境后决定。只有真实运行才能报告可用。按 operations/goal.md 启动 AUDITING，随后生成并严格校验具体 OpenSpec 提案。仓库要求的提案批准环节继续有效。不要把“文件复制完成”记作页面重构完成。
