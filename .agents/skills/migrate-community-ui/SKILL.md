---
name: migrate-community-ui
description: 用于 community Web 页面借鉴花火版型的迁移、mock、组件开发、验收或中断恢复。根据角色、工单和页面编号加载仓库设计系统。
---

# 执行协议
先加载 docs/design-system/operations/goal.md、team.md 与 openspec-flow.md；后续子Agent按工单按需读取。实际施工根是 /Users/haizhao/project/haizhao/workCtree，准备步骤位于执行包根 PREPARE_WORKSPACE.md。
先读根 DESIGN_MIGRATION.md。v5 全站顶栏及完整花火视觉优先；具体值读 docs/design-system/rules/full-style.md。

所有相对路径以 community 仓库根为基准。规范目录为 `docs/design-system`（下称 DS）。MUST 表示必要条件；SHOULD 表示偏离时须在工单登记原因。

1. 主 Agent 首次启动 MUST 读 DS/operations/intend.md、spec.md、plan.md（均在 operations），读取 DS/architecture 中的架构入口，按当前业务检索；通过架构审查后冻结字段、跳转和规范版本，再派工。后续子 Agent 只接受一张带角色和明确页面/域的工单。
2. 每次接手、恢复、上下文压缩后，MUST 重读本文件、当前工单和最近一次交接。核对 repo SHA、规则版本、页面编号、数据场景、文件白名单、期望与证据。状态未知时先查文件、git diff 和测试产物，不能从聊天推测已完成。
3. 按角色加载。架构角色查 DS/architecture 和本页源代码。数据角色查 DS/data、本页取数和权限分支。公共壳角色查 DS/rules 的 foundations、controls、responsive。页面角色只读自己的页卡、工单指定规则及已冻结的数据接口。验收角色读 DS/qa、DS/operations/spec.md 及工单固定预期；独立运行，不以施工者的通过声明作证据。
4. 页卡指出受影响组件或共享查询时 MUST 搜索其他调用方。新按钮 MUST 有动作 ID、目标路由或反馈、父子 ID、权限、空/错态和真实点击测试；缺一项则登记待补动作。演示读数在 SSR、metadata、CSR refetch 中一致。保留原权限和数据可见性。
5. 页面/数据执行者仅在已授予的文件范围内工作。发现本单外问题登记依赖，交给对应所有者；独立 QA 出具失败证据，原负责 Agent 修复，重新派 QA。不得自行更新参考图/预期或为本单签署 accepted。
6. 完成一个可验证动作或准备交接时，落盘当前状态、改动、测试与下一步。发生中断用 DS/operations/dispatch.md 恢复。在整个任务中只沿用一个启动目标；下级工作单描述有限任务，不另开 Goal。

不支持 Skill 自动发现的客户端，显式打开本文件，按同一协议执行。自动发现和自动派生子 Agent 属执行器能力，缺失时主 Agent 用隔离会话传递同一张工单。
