# 工单 IMPL-R2-05 · 角色 R2：B07 投稿编辑、投票与轮播四页花火化

| 字段 | 值 |
|---|---|
| 角色 | R2（submissions 域延续，B01/P081-P086-P084 为其域内已签收样板） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P034 / P035 / P085 / P087（manifest batch B07，depends_on B02 已满足） |
| 基线 | QA-06 后现场 |
| 类型 | 页面施工（与 IMPL-S-05、IMPL-R1-05 并行；白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ d-conflicts-v1.md 涉及条目
- 本批四页页卡 + data/contracts.md event-submission 域契约
- 域内已签收样板：modules/public/events/submissions/（P081/P086/P084 组件，**已签收禁改**，只复用）；B01 建立的 demo-view 投影模式

## 四页清单
| 页号 | 路由 | 位置 |
|---|---|---|
| P035 | /events/[eventId]/submissions/new | (main)/(account)/events/[eventId]/submissions/new/ |
| P034 | /events/[eventId]/submissions/[submissionId]/edit | (main)/(account)/events/[eventId]/submissions/[submissionId]/edit/ |
| P085 | /events/[eventId]/submissions/[submissionId]/vote | (main)/(public)/events/[eventId]/submissions/[submissionId]/vote/ |
| P087 | /events/[eventId]/submissions/slides | (main)/(public)/events/[eventId]/submissions/slides/ |

## 施工范围
1. 四页页面文件与**本批私有**组件花火化（每个组件动手前全仓 grep 确认为本批私有；与 P081/P086/P084 已签收组件共用的一律只复用不改，发现问题登记）。
2. P085 投票入口/P087 轮播为公开页：投票按钮 CTA、轮播控件（前进后退/页码/键盘导航视觉）、票数展示（JetBrains Mono→tabular-nums 口径同 B06）按值表；投票状态语义保持原逻辑。
3. P035/P034 为登录保护表单页：表单沿用 useFormField 接线模式 + 值表错误态；上传/预览组件视觉值表化，上传逻辑零改动。
4. demo 投影：P085/P087 若需要 demo 数据而既有 /api/demo/* 端点未覆盖（如 vote/slides 投影），**登记给 M**（端点+期望投影字段），不自行改 demo 层。
5. 认证/权限/取数/路由零改动。

## 白名单（唯一写者）
上述四页目录内文件 + 各页引用的本批私有组件文件（modules/public/events/submissions/ 与 modules/account/events/components/submissions/ 中经 grep 证实仅本批页面消费的文件；允许新增）。
**禁止**：已签收的 P081/P086/P084 组件文件、AuthWrapper、packages/ui、globals.css、huahuo-form.tsx、huahuo-events.ts、server/demo/、events 其他批页面、shared/components。

## 自验（真实运行）
1. dev server（建议 8970+）四页逐页双视口截图；P085/P087 在 DEMO_JSON=full.json 下真实渲染（投票交互真实点击：按钮态切换/轮播翻页键盘+点击）；P035/P034 无库守卫终态 BLOCKED 登记（不造假数据）。
2. P087 轮播翻页前后帧截图；P085 投票成功/失败反馈态按实际实现验收。
3. ISOLATE：公开页在 demo-on 下走 /api/demo/*，demo-off 下不走；登记实际调用链。
4. 旧视觉 grep 0 命中 + 截图目检零红/旧灰；type-check + lint exit 0。
5. 证据入 runs/qa/shots/impl-r2-05/。

## 交付
代码（不 commit）+ 交付报告 runs/tickets/IMPL-R2-05-report.md（改动清单白名单核对、依赖登记、自验结论、退出码、资源收尾）。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：四页完成状态、改动文件数与白名单核对（特别列明与已签收组件的复用边界）、demo 投影依赖登记、自验截图路径、type-check/lint 退出码、资源收尾确认。
