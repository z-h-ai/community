---
id: tasks.claim-workflow
module: tasks
priority: 2
status: completed
estimatedMinutes: 25
---

# 测试任务认领工作流：认领任务（claim）、提交任务（submit）、审核任务（review）。覆盖状态转换（OPEN→CLAIMED→SUBMITTED→COMPLETED/REJECTED）、权限检查。

## Acceptance Criteria
1. 认领任务 API 测试（单用户认领、重复认领阻止）
2. 提交任务 API 测试（提交说明、证据链接）
3. 审核任务 API 测试（通过/拒绝、CP奖励发放）
4. 状态转换边界测试（非法转换阻止）

## Notes
Completed in 20m
