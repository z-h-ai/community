## ADDED Requirements

### Requirement: 全局顶栏采用花火桌面形态
系统 SHALL 在桌面视口（>900px）为全站公共壳提供单一 sticky 毛玻璃顶栏：高 68px、内容最大宽 1120px、品牌 logo 左置、导航与账号区右置（含 1px 分隔线），样式值以 docs/design-system/rules/huahuo-derived-v1.md 为准。

#### Scenario: 桌面顶栏结构
- **WHEN** 以 1440px 视口打开任意挂 (main) 壳的页面
- **THEN** 页面顶部存在单一 sticky 顶栏，含 logo、导航项、账号入口
- **AND** 顶栏不与页内固定元素重叠遮挡（elementFromPoint 检查通过）

#### Scenario: 顶栏导航可达
- **WHEN** 用户点击顶栏任一导航项或「更多」下拉项
- **THEN** 浏览器导航到该栏目的真实列表路由

### Requirement: 移动端导航为底栏且无抽屉
系统 SHALL 在 ≤900px 视口将顶栏收敛为 logo + 账号入口（56px），导航职责由底部悬浮 TabBar 承载；MUST NOT 引入汉堡菜单或抽屉导航；既有 MobileCategoryNav 的组织直达行为 SHALL 并入 TabBar 保持。

#### Scenario: 移动端收敛
- **WHEN** 以 390px 视口打开任意 (main) 页面
- **THEN** 顶栏仅含 logo 与账号入口，页面底部存在悬浮 TabBar
- **AND** TabBar 页签选中态使用 orange/orange-soft（值表 §9.3），内容区控件选中态使用 ink 色语义（C-05 拆分）

#### Scenario: 组织直达保持
- **WHEN** 已加入组织的用户在移动端点击 TabBar 的组织入口
- **THEN** 导航至其偏好组织的详情页而非发现列表

### Requirement: 全站字体与语义 token 统一
共享壳 SHALL 加载 Manrope（本地资源）+ PingFang 中文栈字体体系，并在 `:root` 提供花火语义 token（含 primary/cta 与 selected 分离）；迁移范围内的页面与组件 MUST NOT 硬编码与 token 冲突的字体、主色或圆角值；本次 SHALL NOT 激活深色主题（既有双主题变量保留）。

#### Scenario: token 生效
- **WHEN** 检查任意已迁移页面的计算样式
- **THEN** 正文字体为 Manrope/PingFang 栈、正文 15px/1.6、主行动按钮为 orange 系
- **AND** 源码中该页面无脱离 token 的硬编码主色值

### Requirement: 12 个 layout 壳适配且子路由可达
角色 S SHALL 对全部 12 个 layout（含 (app)、(main)、(public)、(account)、admin、settings、submissions、orgs、docs 等祖先壳）执行壳结构、权限上下文与原侧栏占位的迁移适配；每个 layout 改动 SHALL 逐一报告职责适配依据，并保持该父级下所有子路由可达（COVER）。

#### Scenario: 壳改动回归
- **WHEN** 任一 layout 被修改
- **THEN** 该 layout 下全部 page 在双视口可达且权限分支行为与基线一致
- **AND** Q 对受影响页面执行共享壳回归（R1–R9 失效规则）
