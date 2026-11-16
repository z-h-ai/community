# 设计规范采用裁决记录

日期：2026-11-16
裁决入口：supa-ai（AI-native SDLC 统一入口）
裁决人：仓库 owner（haizhao）

## 背景

提取 huahuo-site（花火 Collective 站点）前端设计语言时，发现与本仓库现行
`STYLE_GUIDE.md`（High-Density Neo-Swiss：黑白灰、黑 CTA、Space Grotesk、
12px 圆角、左侧边栏）方向冲突。花火语言为暖纸底 + 品牌橙 #D97757、大圆角胶囊、
顶栏布局、Manrope/PingFang SC。

## 裁决内容

在三个选项中（替换 / 双语言共存 / 骨架保留+花火皮肤融合），选定：

> **花火语言替换为新规范** —— 花火语言成为 community 新设计规范，
> 存量 Neo-Swiss UI 渐进迁移：新页面一律遵循花火语言，老页面改到哪迁到哪，
> 不做一次性重写。

## 决议明细

| ID | 决议 | 状态 |
|---|---|---|
| D-001 | 花火视觉语言取代 Neo-Swiss，成为 apps/web 新 UI 的设计权威 | confirmed |
| D-002 | 存量渐进迁移，不一次性重写 | confirmed |
| D-003 | 实现保持 Tailwind-first（AGENTS.md 工程约束），花火视觉值映射为 Tailwind token/arbitrary values | confirmed |
| D-004 | 花火原型 900px 断点映射到 Tailwind lg(1024px)；布局阈值以实现断点为准 | confirmed |
| D-006 | 旧权威降级：STYLE_GUIDE.md 与 apps/web/public/ui-design/ 仅作历史证据，不再约束新 UI | confirmed |
| D-005 | 单强调色体系：无红绿蓝语义色，错误态复用橙；warn 黄 #FFF4D6/#8A6400 为唯一例外色相 | confirmed（源自 style.css 实测） |
| D-007 | 暗色主题未定义（花火源无暗色），开工前需另行确认 | suggested |
| D-008 | 三层原生材料（页面基线/组件画廊/样式预览）随第一个真实 UI 任务补齐 | suggested |
| D-009 | Manrope TTF 再分发许可需在字体入库前核实（本仓库 AGPL-3.0-only） | suggested |

## 来源快照

本目录下的 huahuo-site 文件为设计权威源的仓库内快照（字节级复制，
SHA-256 见 `.agents/skills/community-design-system/references/design-system.json`）。
上游（huahuo-site）更新时须经 rebind 流程刷新快照与 hash 绑定，不得直接改动快照。
