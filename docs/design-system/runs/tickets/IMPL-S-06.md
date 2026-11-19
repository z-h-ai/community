# 工单 IMPL-S-06 · 角色 S：移动共享件花火化（MobilePageHeader + S-05 移交三项）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳与 token 域负责人） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 背景 | MobilePageHeader 实测未花火化（`bg-white/95 border-border` 旧白底，grep 15+ 消费方：settings layout、me/*、projects、events manage、organizations 等）；S-05 移交三项（AppSidebar Logo chip、EventShareModal 红、BindPhoneForm spinner 灰）在依赖清单滞留 |
| 类型 | 共享件视觉迁移（消费方零改动受益） |
| 状态 | DONE（2026-11-18，交付报告 IMPL-S-06-report.md，证据 runs/qa/shots/impl-s-06/） |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- 已签收样板：TopBar（毛玻璃桌面顶栏）、TabBar（移动底部导航）、Footer（minimal 13px muted，S-05 交付）
- 依赖登记：goal-status.md「S-05 移交三项」

## 施工范围
1. MobilePageHeader（modules/public/shared/components/MobilePageHeader.tsx）：旧白底/语义 border → 花火移动顶栏语言（画布 bg-hh-bg、线 border-hh-line、玻璃/blur 按已签收 TopBar/TabBar 同构口径；返回箭头/标题 13-15px muted→ink 层级）。**行为零改动**（h-12 sticky、lg:hidden、布局结构、返回按钮语义全保留）。
2. S-05 移交三项收口：AppSidebar Logo chip（靛蓝/旧色残留→花火语言）、EventShareModal 红系→花火橙（D-7 口径）、BindPhoneForm spinner 灰→花火 muted/orange。逐项先 grep 定位再改，交付报告逐项给 before/after。
3. 移动端核对：390 视口 MobilePageHeader 出现的页面抽 3 个代表（settings/general、me/bookmarks、orgs/[slug]）真实渲染。

## 白名单（唯一写者）
- modules/public/shared/components/MobilePageHeader.tsx
- AppSidebar / EventShareModal / BindPhoneForm 各自文件（施工前 grep 定位，报告列全路径）
**禁止**：15+ 消费方页面文件（零改动受益，不动）、packages/ui、globals.css、B11/B12/B13 施工域（modules/account/{ai,contributions,settings}、app/(main)/(account)/{chatbot,me,notifications,settings}、modules/public/organizations、app/(main)/(public)/{members,orgs}）。

## 自验（真实运行）
1. 3 代表页 × 390 视口 before/after 截图；1440 视口确认 MobilePageHeader 不出现（lg:hidden 零回归）。
2. 全站零红色核对（改动文件 0 红）；无新增硬编码色（一律 token/语义类）。
3. type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-s-06/。

## 边界
- 消费方页面本身的页内样式不在本单（各批施工域）。
- 交付后随下一轮 QA 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（错峰避让并行单，9200+）。

## 最终返回
纯文本：改法与样板对照、逐项 before/after、3 页双端证据路径、type-check/lint 退出码、改动文件清单、资源收尾确认。
