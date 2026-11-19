# 跨端、暗色与可访问性
| ID；证据/来源 | 实施规则 | 复验方式 |
|---|---|---|
| RWD-01；index.html::.wall 的 max-width:900px；assets/style.css::.cols/.wd；community AGENTS.md 的 lg | v5统一以花火900/901作为顶栏与内容断点；壳负责人同时调整原lg显隐条件，保证MobileCategoryNav/TabBar及新顶栏互斥。业务分类和组织跳转继续可达。 | 390、900、901、1440px；读取目标 lg 实际生效值，追加 lg 前后截图。内容连续可读，无一像素宽度区间漏导航或叠两套。 |
| RWD-02；assets/style.css::.tabbar、.mbar、.cols section、.modal .box | 为固定头/脚栏、操作条和 safe-area 预留空间；手机底部主动作与全局 tab 优先级明确，只有已授权操作可固定展示。 | 滚到末尾，按钮及最后一行可点击；锚点滚动后可读；用 elementFromPoint 检查目标中心不被覆盖。 |
| RWD-03；community apps/web/src/styles/theme.css、STYLE_GUIDE.md 暗色章节；花火 :root 主示例为浅色 | 社区暗色继续使用现有语义变量，包括卡面、说明、主按钮、焦点、警告/错误。避免直接复制亮色 CSS；参考图片上的浮层文字需有稳定背景。 | 浅/暗各测按钮正常/禁用/焦点、状态和空页面。用计算后前景/背景核查可读性并保留局部截图；公开页和管理页分别取样。 |
| RWD-04；index.html::prefers-reduced-motion、go；assets/style.css::.input:focus；目标补充 | 链接/按钮有可访问名称、焦点环与正确角色；非交互标签不能假装按钮；轮播支持键盘/可暂停和 reduced-motion；表单错误由标签与文本描述。不要沿用源码中的无语义 onclick 或整页捕捉方向键影响输入。 | 仅键盘可完成“近期活动→本场作品→投稿→来自活动”；逐一测试 Enter/Space 对适用控件和 Escape 关闭弹层；输入时方向键不切换轮播；减少动画时截图稳定。 |
