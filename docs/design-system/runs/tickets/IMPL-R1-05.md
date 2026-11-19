# 工单 IMPL-R1-05 · 角色 R1：B08 系列活动五页花火化

| 字段 | 值 |
|---|---|
| 角色 | R1（events 域延续，B06 为其域内已签收样板） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P037 / P038 / P039 / P089 / P090（manifest batch B08，depends_on B02 已满足） |
| 基线 | QA-06 后现场 |
| 类型 | 页面施工（与 IMPL-S-05、IMPL-R2-05 并行；白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ d-conflicts-v1.md 涉及条目
- 本批五页页卡 + data/contracts.md event-series 域契约
- 域内样板：B06 批新增 modules/account/events/components/huahuo-events.ts（壳常量/卡片/tag 三色/危险映射，**只 import 不改**）；B01 已签收的 events 列表/详情组件（复用不改）

## 五页清单
| 页号 | 路由 | 位置 |
|---|---|---|
| P090 | /events/series | (main)/(public)/events/series/ |
| P089 | /events/series/[slug] | (main)/(public)/events/series/[slug]/ |
| P039 | /events/series/manage | (main)/(account)/events/series/manage/ |
| P038 | /events/series/manage/create | (main)/(account)/events/series/manage/create/ |
| P037 | /events/series/manage/[seriesId]/edit | (main)/(account)/events/series/manage/[seriesId]/edit/ |

## 施工范围
1. 五页页面文件与本批私有组件花火化（动手前 grep 确认私有性；与已签收页共用组件只复用不改）。
2. P090 系列列表：卡片网格/空态（HH_CARD_DASHED 口径）/筛选标签按值表；P089 系列详情：页头层级/系列内活动列表卡片/CTA 按值表（对照 P081 详情页已签收样式语言，不自造）。
3. P039/P038/P037 管理页：对齐 P033/P036 已签收管理页语言（卡片 24px+line+shadow-hh、橙胶囊主按钮、危险操作 ghost+orange-d、状态标签 hhStatusTagClass 三色）；表单沿用 useFormField 接线。
4. demo 投影：series 域若 fixtures 未覆盖（demo-on 下 /events/series 列表数据源），登记给 M（端点+投影字段），不自行改 demo 层；无库下管理页守卫终态 BLOCKED 登记。
5. 认证/权限/取数/路由零改动。

## 白名单（唯一写者）
上述五页目录内文件 + 本批私有组件文件（modules/public/events/ 与 modules/account/events/ 中经 grep 证实仅本批消费的 series 专属文件；允许新增）。
**禁止**：huahuo-events.ts、events 已签收页组件（P070/P088/P081/P086/P084/P031-P033/P036/P068）、submissions 组件（R2-05 并行持有）、AuthWrapper、packages/ui、globals.css、server/demo/、shared/components。

## 自验（真实运行）
1. dev server（建议 8980+）五页逐页双视口截图：P090/P089 公开页 DEMO_JSON=full.json 真实渲染（若 series 无 demo 数据则实际终态如实取证登记）；P039/P038/P037 守卫终态 BLOCKED 登记。
2. P089 若可达：系列内活动卡片真实点击跳转验证；P090 空态/加载态截图。
3. 旧视觉 grep 0 命中 + 目检零红/旧灰；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r1-05/。

## 交付
代码（不 commit）+ 交付报告 runs/tickets/IMPL-R1-05-report.md（改动清单白名单核对、demo 依赖登记、自验结论、退出码、资源收尾）。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：五页完成状态、改动文件数与白名单核对、demo 投影依赖登记、自验截图路径、type-check/lint 退出码、资源收尾确认。
