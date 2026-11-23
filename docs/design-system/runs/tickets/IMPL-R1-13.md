# 工单 IMPL-R1-13 · 角色 R1：B20 编辑内容与文档五页（P069/P073/P074/P075/P093）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工，第六实例，B20 域） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B20（docs/design-system/pages/batches/B20.md） |
| 页面 | P069 /docs/[[...path]]、P073 /blog/[...path]、P074 /blog、P075 /changelog、P093 /legal/[...path] |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；内容展示域（MDX/content-collections 渲染链零改动） |
| 状态 | DONE（第七实例交付，报告见 IMPL-R1-13-report.md，证据见 runs/qa/shots/impl-r1-13/） |

## 必读
- pages/batches/B20.md + pages/cards/P069/P073/P074/P075/P093.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 已签收样板：P072 /about（B03 交付的内容页花火化先例）、HH_CARD、D-7 错误橙

## 勘察已确认（主 Agent 实证）
- P069 实际路径：**app/(main)/(docs)/docs/[[...path]]/page.tsx**（独立 (docs) 路由组，非 (public)——manifest 口径以实际为准）
- P073 blog/[...path]/page.tsx（129 行）→ PostContent（modules/public/blog/components/）
- P074 blog/page.tsx（46 行）→ PostListItem
- P075 changelog/page.tsx（198 行）→ ChangelogSection（modules/public/changelog/components/）
- P093 legal/[...path]/page.tsx（70 行）→ PostContent 复用 + content-collections（allLegalPages）
- 内容数据源：content/ MDX 与 content-collections——**渲染链/数据链零改动红线**

## 施工范围
1. P069 docs：页壳+目录侧栏+正文排版花火化（对照 P072 内容页先例）；失效路径回退零改动。
2. P073/P074 blog：PostContent 正文排版（标题层级/代码块/引用/表格→花火 token）+ PostListItem 列表卡；「进入现有文章并返回列表」零变化；失效路径现有回退保留。
3. P075 changelog：ChangelogSection 花火化（日期/文本层级/阅读宽度——长正文可读性口径）。
4. P093 legal：PostContent 复用即生效（P073 改 PostContent 本体时 legal 页零改动受益——同文件，本单所有）；合法路径/无效路径回退零变化。
5. 全批零红、画布 #FAFAF8；demo 缺口登记（内容页静态无 demo 需求，如实登记 N/A）；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(docs)/docs/**、app/(main)/(public)/{blog,changelog,legal}/**
- modules/public/blog/**、modules/public/changelog/**
**禁止**：content/** 数据文件与 content-collections 配置（渲染链红线）、packages/ui、globals.css/styles/**、server/demo/**、MobilePageHeader 本体、modules/public/posts/**（B19 在途）、他批域目录。

## 自验（真实运行）
1. 五页双视口真实渲染（真实内容路径取自有 content；无效路径 404/回退形态）；正文排版元素（标题/代码块/引用/表格）computed 取证。
2. 真实点击：P074 列表→文章→返回；docs 目录导航。
3. 全批 computed 零红零靛蓝；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r1-13/。

## 边界
- MDX 自定义组件渲染行为零改动（只换样式层）。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9700+，锁被持有则错峰）。

## 最终返回
纯文本：逐页改法与样板对照、渲染链红线核对、type-check/lint 退出码、改动文件清单、资源收尾确认。
