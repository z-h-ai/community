# Intent: community 新 UI 全面采用花火设计语言，存量渐进迁移

Author: haizhao（仓库 owner） · Status: draft · Source: 对话（supa-ai 入口，2026-11-16 两次会话） · Date: 2026-11-16

## Problem

community 现行 UI 规范是 High-Density Neo-Swiss（黑白灰、黑 CTA、Space Grotesk、
12px 小圆角、左侧边栏），与产品期望的花火视觉方向（暖纸底 + 品牌橙 #D97757、
大圆角胶囊、顶栏应用式布局、Manrope）完全冲突。在此状态下：

- 新 UI 没有单一权威，agent 与贡献者会各自发挥，视觉持续漂移；
- 花火站（huahuo-site）已给出完整、自洽、经过验证的目标视觉（页面清单与本产品
  一一对应），但它游离在仓库之外，无法被 agent 在编码时自动索引。

## Proposed outcome

- 所有**新** UI 一律遵循花火设计语言；规范以三形态存于仓库内、可直接被索引：
  1. `docs/huahuo/design-language.md` —— 人类可读准则（索引入口）；
  2. `.agents/skills/community-design-system/SKILL.md` —— agent 机器契约
     （hash 绑定 `docs/huahuo/` 权威快照，`adopt.py --check` 可校验）；
  3. `AGENTS.md` / `CLAUDE.md` UI 段 —— 核心令牌直接内联 + 指向上述两处。
- 存量 Neo-Swiss 页面渐进迁移：改到哪页迁到哪页，不做一次性重写（D-002）。
- 迁移工作在专用 worktree `workAtree`（本文件所在树）内进行。

## Affected users and systems

- `apps/web` 全部页面（现存 10 个 ui-design 原型对应的路由）与 `packages/ui` 共享组件；
- 使用 AI 辅助开发的贡献者与 agent（AGENTS.md 消费者）；
- 数据/后端不受影响；本 intent 只涉及视觉与前端实现层。

## Constraints

- 实现保持 **Tailwind-first**（AGENTS.md 工程约束），花火值映射为 Tailwind
  token/arbitrary values，不引入新 UI 框架（D-003）；
- 原型 900px 断点映射到 Tailwind `lg`(1024px)，保持单代码库响应式（D-004）；
- 单强调色体系：无红绿蓝语义色，错误态复用橙（D-005）；
- 旧权威 `STYLE_GUIDE.md` / `apps/web/public/ui-design/` 降级为历史证据（D-006）；
- 暗色主题在定义前不做（花火源无暗色，D-007）；
- Manrope 字体入库前需核实 AGPL-3.0 再分发许可（D-009）；
- **Out of scope**：一次性重写存量页面、后端/数据改动、暗色主题实现。

## Success criteria

1. `.agents/skills/community-design-system` 通过 `adopt.py --check`
   （design Skill and source bindings match）—— 已达成，workAtree 内复验通过；
2. 新 UI 的第一个页面/组件合并时，AGENTS.md 与 skill 被自动消费
   （agent 会话可读到核心令牌与组件契约）；
3. 首个迁移页面提供当前版本真实截图证据，视觉对照
   `docs/huahuo/design-language.md` 逐项符合（颜色/圆角/字重/胶囊/抬升）；
4. 贡献者在无口头说明的情况下，仅凭仓库内文档即可产出符合花火语言的新组件。

## Open questions

- D-007：暗色主题是否需要、何时定义（需要产品输入）；
- D-008：三层原生材料（页面基线/组件画廊/样式预览）随首个真实 UI 任务补齐，
  具体选哪个页面作为首个迁移对象待定；
- D-009：Manrope TTF 再分发许可核实结果（法律/合规输入）；
- 存量 10 个页面的迁移优先级顺序（建议从首页 `/` 开始，待 owner 确认）。
