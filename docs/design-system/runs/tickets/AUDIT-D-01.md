# 工单 AUDIT-D-01 · 角色 D：花火设计规则抽象（版本化值表）

| 字段 | 值 |
|---|---|
| 角色 | D（花火设计抽象） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 起始基线 SHA | 700a74e1e8957305dcc7ea1c592e484b4581fcbe |
| 参考材料 | docs/design-system/reference/huahuo/（已验证与 /Users/haizhao/project/haizhao/huahuo-site 指纹一致）；只读原站 /Users/haizhao/project/haizhao/huahuo-site 可对照 |
| 类型 | 只读分析 + 写 2 个交付文档 |
| 可写文件 | docs/design-system/rules/huahuo-derived-v1.md；docs/design-system/runs/audit/d-conflicts-v1.md（仅这两个） |
| 依赖 | 无 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读（按序）
1. DESIGN_MIGRATION.md（v7 入口、v5 全站顶栏视觉）
2. docs/design-system/rules/full-style.md、foundations.md、controls.md、responsive.md、browse.md、home.md、special.md
3. reference/huahuo/assets/style.css（主样式）、index.html（顶栏/首页）、events.html（列表）、event.html（详情）、works.html（画廊）、work.html、members.html、member.html、me.html、admin.html、assets/app.js（交互/内联样式线索）

## 任务
1. 提取完整设计 token 值表：字体族与字重、各级字号/行高/字距、颜色（含 hover/active/disabled 状态）、间距体系、圆角、边框、阴影、透明度。每项标注**来源文件+选择器**（如 `style.css:123 .btn-primary`）。
2. 顶部导航结构：桌面布局（高度、Logo、菜单项、右侧操作）、移动端布局（汉堡/抽屉/底栏？）、sticky 行为、断点切换点。从 HTML 结构与 CSS media query 提取。
3. 组件规范：按钮（各级别+状态）、卡片、输入框、下拉/筛选、标签 chip、弹层/对话框、表格（admin.html）、分页/轮播（screen.html）。含 CSS 后置覆盖与 HTML 内联样式的例外情况。
4. 响应式：列出全部 media query 断点及各断点下的关键布局变化。
5. 与现有 rules/*.md 对照，列出冲突或重复之处，给出裁决建议（哪条生效、影响哪些页面类型）。
6. 为「无直接花火参考」的页面类型（管理表格、编辑器、表单流、设置页）给出同一视觉语言下的版型推导规则。

## 交付
- huahuo-derived-v1.md：版本化值表（每值带 selector 来源）、顶栏规范、组件规范、断点表、版型推导规则
- d-conflicts-v1.md：与现有 rules 的冲突清单与裁决建议

## 边界
- 只读 reference/ 与原站，不修改 rules/ 现有文件、不修改源码
- 测量值以级联后最终值为准；发现同属性多处定义时全部列出并标注生效者
