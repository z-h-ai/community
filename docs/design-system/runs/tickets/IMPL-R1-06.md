# 工单 IMPL-R1-06 · 角色 R1：B09 活动现场与照片五页花火化

| 字段 | 值 |
|---|---|
| 角色 | R1（events 域延续） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P077 / P078 / P079 / P082 / P083（manifest batch B09，depends_on B02 已满足） |
| 基线 | QA-07 后现场 |
| 类型 | 页面施工（与 IMPL-M-02、IMPL-R2-06 并行；白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- 本批五页页卡 + data/contracts.md event-operations 域契约
- 域内样板：huahuo-events.ts（只 import 不改）、B06/B08 已签收管理页语言、B01 hero-carousel（倒计时 P079 若有轮播/计时动效对照其口径）

## 五页清单（真实路径）
| 页号 | 路由 | 位置 |
|---|---|---|
| P083 | /events/[eventId]/register | (main)/(account)/events/[eventId]/register/ |
| P078 | /events/[eventId]/checkin | (main)/(account)/events/[eventId]/checkin/ |
| P077 | /events/[eventId]/awards-ceremony | (main)/(account)/events/[eventId]/awards-ceremony/ |
| P079 | /events/[eventId]/countdown | (main)/(account)/events/[eventId]/countdown/ |
| P082 | /events/[eventId]/photos | (main)/(account)/events/[eventId]/photos/ |

## 施工范围
1. 五页页面文件与本批私有组件花火化（动手前 grep 确认私有性；共用组件只复用不改）。
2. P083 报名表单：useFormField 接线 + 值表错误态；报名状态/按钮语义零改动。
3. P078 签到/P077 颁奖/P079 倒计时：现场大屏类页面的画布/标题/数字计时按值表（数字用 tabular-nums；倒计时若用 mono 视觉需求以值表裁决——B08 P010 先例：值表无 mono 则 Manrope + tabular-nums，不自造）；全屏布局的画布底色/文字层级对照值表画布语言。
4. P082 相册：网格卡片/hover/灯箱入口视觉按值表（灯箱逻辑零改动）。
5. demo 投影：event-operations 域若 fixtures 未覆盖，登记给 M（端点+字段），不自行改 server/demo/；无库守卫终态 BLOCKED 登记。
6. 认证/权限/取数/路由零改动。

## 白名单（唯一写者）
上述五页目录内文件 + 本批私有组件文件（modules/account/events/ 与 modules/public/events/ 中经 grep 证实仅本批消费的文件；允许新增）。
**禁止**：huahuo-events.ts、huahuo-submissions.ts、已签收页组件（B01/B03/B04/B05/B06/B07/B08 全部）、AuthWrapper、packages/ui、globals.css、server/demo/、shared/components、me/u 域（R2-06 并行持有）。

## 自验（真实运行）
1. dev server（9040+）五页逐页双视口截图：demo-on 下可达页真实渲染与交互（表单错误态真实点击、相册网格 hover/灯箱入口点击、倒计时走秒前后帧）；无库守卫终态 BLOCKED 登记。
2. 旧视觉 grep 0 命中 + 目检零红/旧灰；type-check + lint exit 0。
3. 证据入 runs/qa/shots/impl-r1-06/。

## 交付
代码（不 commit）+ 交付报告 runs/tickets/IMPL-R1-06-report.md（改动清单白名单核对、demo 依赖登记、自验结论、退出码、资源收尾）。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：五页完成状态、改动文件数与白名单核对、demo 投影依赖登记、自验截图路径、type-check/lint 退出码、资源收尾确认。
