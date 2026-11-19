# 工单 FIX-R2-02 · 角色 R2：修复 QA-02 FAIL-2（oracle NAV testid 缺失）

| 字段 | 值 |
|---|---|
| 角色 | R2 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 来源 | QA-02 FAIL-2：oracle browse.spec NAV 断言 2 FAIL（@browse.spec.cjs:60 附近）——P081 缺 `community-event-submissions`、P086 缺 `community-event-gallery` 与卡片 `data-submission-id`、P084 缺 `community-origin-project`/`community-origin-event`（具体断言以 qa/browse.spec.cjs 为准） |
| 状态 | DONE（2026-11-17：oracle 10 passed/2 skipped/0 failed @full.json；type-check/lint 0 错误；两守卫场景冒烟无回归） |

## 任务
1. 读 docs/design-system/qa/browse.spec.cjs 的 NAV 断言段（约 :60），列出 P081/P086/P084 需要的全部 testid/data 属性及期望 DOM 位置。
2. 在对应组件补齐 testid/data 属性（不改行为，只加稳定标识）：
   - P081：「查看全部作品」入口（community-event-submissions）
   - P086：画廊容器（community-event-gallery）+ 每卡 data-submission-id
   - P084：来源项目/来源活动标识（community-origin-project / community-origin-event）
3. 复跑 oracle：`full.json` 场景下 browse.spec.cjs 全部断言 PASS（8 FAIL→0），或如实记录仍失败的条目及原因。
4. 自验：改动仅 testid/data 属性，三页视觉与交互无变化（对照 QA-02 截图抽查一两张）；votes-hidden/submissions-disabled 两场景冒烟确认守卫未动。
5. type-check + lint 本单文件 0 错误。

## 白名单
同 IMPL-R2-01（P081/P086/P084 页面与专属组件）；qa/ 目录禁改（断言是冻结预期）；R1 文件禁改。

## 交付
补齐的 testid 清单（选择器→文件:行）、oracle 复跑结果、三页无回归确认、type-check/lint 结果。最终返回纯文本摘要。
