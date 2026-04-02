# Clarify Decisions

## 输入来源
- 用户需求：`重构ui和样式 @requirements-design/`
- 参考文档：`requirements-design/ZHIHUI_COMMUNITY_PRD.md`、`requirements-design/ZHIHUI_DESIGN_SYSTEM.md`

## 已确认决策
- 重构范围：全站一次性覆盖，而不是仅做设计系统底座或局部试点。
- 优先模块：首页与导航、组织模块、项目与活动、社区内容，四类都属于本轮必做范围。
- 改动深度：允许结构重做，可以调整页面层级和组件拆分，只要业务功能不回退。

## 关键设计约束
- 必须落地双主题：Porcelain/Indigo（浅色）与 Midnight Amethyst/Purple（深色）。
- 必须引入玻璃态容器、品牌渐变、Spring 按压/回弹、桌面 hover 抬升等交互语言。
- 移动端需遵守仓库规则，特别是 `MobileCategoryNav` 与组织详情页导航行为。
- 本轮聚焦前端展示层和交互层，不扩展后端能力。
