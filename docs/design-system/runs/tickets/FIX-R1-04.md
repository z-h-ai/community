# 工单 FIX-R1-04 · 角色 R1：修复 D-NEW-1（P031 无库错误终态缺页壳）

| 字段 | 值 |
|---|---|
| 角色 | R1（QA-05 退回原施工域负责人） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | runs/qa/qa-05-report.md D-NEW-1 节（证据 shots/qa-05/P031/P031-full-GUEST-{1440,390}-terminal.png） |
| 类型 | 聚焦版式缺陷修复 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 缺陷（QA-05 已定位）
访客直访 /events/[eventId]/communications 无库错误终态：HH_NOTICE 错误条本身样式正确（bg rgb(251,239,233)/字 orange-d/radius 14px），但全出血 x=0、缺 HH_CANVAS 背景（#FAFAF8）、缺 1040px 版心壳、缺 h1 页头——违反值表版心规范。位置：EventCommunicationsPage.tsx:483-491 漏包壳。

## 白名单（唯一写者）
- apps/web/src/app/(main)/(account)/events/[eventId]/communications/ 目录内文件
- 该页引用的页内私有组件（EventCommunicationsPage.tsx 所在组件目录中本页专属文件）

**禁止**：huahuo-events.ts 以外任何共享常量模块（若壳类名需从 huahuo-events.ts 取用则允许 import）；events 其他页；packages/ui；auth 域；shared/components。

## 修复要求
1. 错误终态包进与 B06 其余页一致的壳结构：HH_CANVAS 背景 + 版心（对照 P033/P036 的壳常量，来自 modules/account/events/components/huahuo-events.ts）+ h1 页头（30px/800/ink，与 P068「请先登录」页头同层级）；HH_NOTICE 错误条落壳内正常文档流。
2. 只动呈现层包裹结构；取数/守卫/错误判定逻辑零改动；登录态正常渲染路径零影响（无库环境无法直验，以代码审查确认只包错误分支 + dev 渲染终态取证）。
3. 对齐 B06 已签收页终态模式（参照 P031 同批 P068「请先登录」的壳层级），不发明新结构。

## 自验（真实运行）
1. dev server 起服：访客直访 /events/<不存在的eventId>/communications，双视口（1440×900 / 390×844）终态截图：错误条在壳内、有 canvas 背景、有 h1、版心居中非全出血；console/pageerror 0。
2. computed-style 探针留痕（错误条 x 坐标 > 0、容器宽度对应版心）入证据目录。
3. pnpm type-check + lint 真实 exit 0。
4. 证据入 runs/qa/shots/fix-r1-04/。

## 边界
- 无 DATABASE_URL：登录态正文照旧 BLOCKED 不验。
- 修复后由 QA-06 聚焦复验，自测不构成签收。

## 资源收尾
dev server 用完即停，复查端口消失。

## 最终返回
纯文本：修法说明、双视口终态截图路径、探针值（x 坐标/版心宽度）、type-check/lint 真实退出码、改动文件清单（核对白名单）、资源收尾确认。
