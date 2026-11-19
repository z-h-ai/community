# 工作区准备记录 · workspace-setup

- 日期：2026-11-17
- 执行：主协调 Agent（本次 Goal）

## 源现场

| 项 | 值 |
|---|---|
| 源路径 | /Users/haizhao/project/haizhao/community（仓库根，已核实 `rev-parse --show-toplevel`） |
| 源基线 SHA | `700a74e1e8957305dcc7ea1c592e484b4581fcbe`（main，与 origin/main 同步） |
| 源未提交文件 | 无（`git status --short` 为空；无未提交内容需要迁入或记录） |
| 源已注册 worktree | 准备前仅自身；准备后新增 workCtree（预期元数据变化） |

## 目标现场

| 项 | 值 |
|---|---|
| 施工路径 | /Users/haizhao/project/haizhao/workCtree |
| 分支 | feature/huahuo-full-ui（新建，自源 HEAD 派生） |
| 目标 HEAD | `700a74e`（= 基线） |
| 创建方式 | `git worktree add -b feature/huahuo-full-ui … "$migration_base"`，命中 PREPARE_WORKSPACE.md 状态表第一行（目录与分支均不存在） |

## 花火参考及版本指纹

- 目录：/Users/haizhao/project/haizhao/huahuo-site（只读）
- 执行包内副本：workCtree/docs/design-system/reference/huahuo/
- 指纹核对（SHA256 前 16 位，site vs ref，全部 MATCH）：

| 文件 | SHA256 前 16 |
|---|---|
| index.html | 856761313fd6ea62 |
| assets/style.css | 6209a4224c4032e7 |
| assets/app.js | 16692639421e3d30 |
| assets/event.js | 49c9d6f1917e1948 |
| events.html | d5a04de1702b2c3d |
| works.html | b4b7aecd6f942843 |

## 安装/合并结果

| 来源（执行包） | 目标（workCtree） | 动作 |
|---|---|---|
| DESIGN_MIGRATION.md | DESIGN_MIGRATION.md | 复制（目标原无） |
| PREPARE_WORKSPACE.md | PREPARE_WORKSPACE.md | 复制（目标原无） |
| .agents/skills/migrate-community-ui/ | .agents/skills/migrate-community-ui/ | 复制后修复嵌套：首次 `cp -R` 因目标已有 `.agents` 生成 `.agents/.agents/`，已 `mv` 合并至 `.agents/skills/` 并删除空壳；原有 ralph-dev 规则、openspec commands、html2png、jta 未受影响 |
| docs/design-system/（197 文件） | docs/design-system/（197 文件） | 整树复制，文件数核对一致 |
| —（追加） | AGENTS.md | 追加「Agent-Specific Instructions」迁移入口一条 |
| —（追加） | CLAUDE.md | 符号链接 → AGENTS.md，沿用，未单独编辑 |
| —（追加） | STYLE_GUIDE.md | 头部加迁移适用说明，链接 DESIGN_MIGRATION.md → rules/full-style.md |
| —（追加） | requirements-design/ZHIHUI_DESIGN_SYSTEM.md | 头部加迁移适用说明；陶瓷白/暗黑紫晶在迁移范围内不再作视觉来源 |

## 剩余冲突

无。规范目标文件在基线中全部缺失，无版本冲突需要用户裁决。

## 环境变量（本会话）

```
C_ROOT=/Users/haizhao/project/haizhao/workCtree
HH_REF=/Users/haizhao/project/haizhao/huahuo-site
```

## 下一动作

1. 复核 110 页基线与实际路由差异（manifest.json vs 实际 page/layout/error/not-found）
2. 派 A/D/Q 审计阶段工单（架构审计、花火设计规则抽象、验收合同）
3. 生成 OpenSpec 提案并通过 `openspec validate --strict`，提交用户批准
