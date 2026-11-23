# 工单 IMPL-R1-03 · 角色 R1：B06 活动管理链五页花火化

| 字段 | 值 |
|---|---|
| 角色 | R1 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P036 / P032 / P033 / P031 / P068（manifest batch B06） |
| 基线 | 集成指纹 ebdd3b251b2683d1 之后的工作树现场（含 B03/B04 施工） |
| 类型 | 页面施工（波次三，与 FIX-R2-03 并行；文件白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ d-conflicts-v1.md 中涉及本批条目
- 本批五页的页卡（docs/design-system/pages/ 下按 manifest 指向）与 data/contracts.md 对应取数契约
- 已签收样板参照：modules/public/home/huahuo/ 组件族、modules/account/auth/components/huahuo-form.tsx（表单样式模块）、StatusState.tsx、events/components/ 花火化后的 EventCard 等

## 五页清单（真实路径，均在 (main)/(account) 下）
| 页号 | 路由 | 目录 |
|---|---|---|
| P036 | /events/create | apps/web/src/app/(main)/(account)/events/create/ |
| P032 | /events/[eventId]/edit | apps/web/src/app/(main)/(account)/events/[eventId]/edit/ |
| P033 | /events/[eventId]/manage | apps/web/src/app/(main)/(account)/events/[eventId]/manage/ |
| P031 | /events/[eventId]/communications | apps/web/src/app/(main)/(account)/events/[eventId]/communications/ |
| P068 | /templates/[templateId]/edit | apps/web/src/app/(main)/(account)/templates/[templateId]/edit/ |

## 施工范围
1. 五页页面文件与其**页内私有**组件花火化：字体字号（Manrope 标题/15px 正文/JetBrains Mono 数字）、orange CTA/ink 选中/paper 背景/line 边框、圆角间距阴影、卡片/输入框/筛选标签/弹层按值表。
2. 表单页（P036 创建、P032/P068 编辑）复用或对齐 huahuo-form.tsx 样式模块；错误态视觉依赖共享件 Input 的 aria-invalid 变体（**packages/ui/input.tsx 正由 FIX-R2-03 唯一写者修复中，本单禁止动它**，正常写页即可）。
3. 管理页（P033）的操作按钮/状态标签/列表行按值表控件规范；危险操作（删除/下架）按钮语义保持原有确认流程，视觉用值表中 danger 等价映射（不引入新红色，如值表无 danger 定义则用 ink 或登记）。
4. 认证逻辑、权限分支、取数逻辑、路由零改动；只动视觉与呈现层。
5. 未登录/无权限访问这些页的守卫行为保持原样（它们是被保护页，守卫重定向即为可验收终态）。

## 白名单（唯一写者）
上述五页目录内全部文件 + 各页引用的页内私有组件文件；允许新增页内组件文件。
**禁止**：packages/ui/、auth 域、modules/shared/components/（TopBar/TabBar/StatusState/AuthWrapper）、modules/public/home/、events 列表与详情页（B01 已签收）、globals.css、其他批次页面。发现共享件/他批问题 → 登记依赖（文件:行 + 现象 + 建议归属），不修。

## 自验（真实运行）
1. dev server 真实起服，五页逐页双视口（1440×900 / 390×844）截图：未登录态守卫重定向终态 + 可达的表单/空态页真实渲染。
2. 表单错误态（空提交/格式错）真实点击触发并截图（错误态视觉若因 FIX-R2-03 未合入而不生效，登记依赖即可，不算本单 FAIL）。
3. P033/P032/P031 无库时登录态内容进不去：以守卫/错误终态截图登记 BLOCKED，不造假数据。
4. 花火规则自查：逐页对照值表色板/圆角/阴影/字号，旧视觉（灰按钮、旧侧栏、旧玻璃色、红色校验）零残留；grep 本批文件确认无 tailwind.config 类引用。
5. type-check + lint 真实运行 exit 0。
6. 截图入 runs/qa/shots/impl-r1-03/（施工自验截图，非验收证据）。

## 交付
- 代码（不 commit）
- 交付报告：runs/runs-log.md 追加或独立 runs/tickets/IMPL-R1-03-report.md：改动文件清单（核对白名单外零改动）、五页自验结论与截图路径、依赖登记、type-check/lint 结果、资源收尾确认（dev server 停止并复查端口）
- 禁止以自测代替验收声明；QA-05 将独立验收

## 最终返回
纯文本：五页完成状态、改动文件数与白名单核对、依赖登记清单、自验截图路径、type-check/lint 真实退出码、资源收尾确认。
