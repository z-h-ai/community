# v7 调度入口
原项目固定 /Users/haizhao/project/haizhao/community，只读基线；施工固定 /Users/haizhao/project/haizhao/workCtree，由主 Agent 按 PREPARE_WORKSPACE.md 检查现场后创建或复用。花火固定 /Users/haizhao/project/haizhao/huahuo-site。
先读 docs/design-system/operations/goal.md、team.md、openspec-flow.md。明确1主+7子角色、分波最多6子并发；使用持久工单派发，不由主Agent包办施工。110页基线需开工复核。v7的Agent准备流程及v6的角色调度优先，v5的全站顶栏视觉与页卡继续使用。

# 全站迁移总路由 · v5 生效
本版本覆盖110个页面入口、12个共享layout、2个error及2个not-found。桌面采用花火顶部导航；全站视觉使用花火字体、字号、间距、色彩、边框、圆角、按钮与组件。七个栏目是功能举例，不是范围上限。community提供品牌名称、内容、业务模型、权限、路由和数据。v4七页左栏方案废止。

首次主Agent读 docs/design-system/INDEX.md，再按 .agents/skills/migrate-community-ui/SKILL.md 调度。规则冲突以本入口和 rules/full-style.md、rules/foundations.md 为准，所有旧工单重新登记版本与SHA。按照 operations/intend→architecture→operations/spec→operations/plan→派单→mock/渲染→独立验收运行。工单只加载当前页卡、数据契约和相关规则，恢复必须重读当前工单与最近QA失败证据。

根AGENTS.md追加此入口；CLAUDE.md若已转交AGENTS则沿用，否则加相同链接。旧STYLE_GUIDE及requirements-design/ZHIHUI_DESIGN_SYSTEM.md链接本次新视觉，不再让原字体/侧栏/玻璃色覆盖迁移规范。所有改动仅在独立C；仓库提案流程通过后执行实现。

一个主目标、分批子Agent。全站共享视觉/导航唯一所有者；数据按域；页面按25个批次；每批独立QA。110页全部分别签收方为完成。转发与错误页按实际终态验收，受阻保持待办。不以五页试点通过抵消其他页未完成。
