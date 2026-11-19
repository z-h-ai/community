## ADDED Requirements

### Requirement: 显式演示模式接线
系统 SHALL 提供显式本地演示读取层：由 `DEMO_JSON` 环境变量开启，未开启时全部读取走真实适配层且行为与基线一致；演示层 MUST NOT 透传认证、邮件、支付等外部服务，MUST NOT 修改 Prisma schema 或执行 seed。

#### Scenario: 关闭演示时零差异
- **WHEN** 未设置 DEMO_JSON 启动应用
- **THEN** 所有页面数据路径与真实适配层一致，无演示内容出现

#### Scenario: 开启演示读取 fixture
- **WHEN** 以 DEMO_JSON 指向场景文件启动
- **THEN** 页面数据来自该场景且可重复复现

### Requirement: 三层读取一致性
演示模式的 SSR 首屏、generateMetadata 与客户端刷新 SHALL 消费同一场景数据源；页面刷新后 MUST NOT 从演示数据回退为空白或另一数据源（ISOLATE）。

#### Scenario: 刷新保持演示数据
- **WHEN** 在演示模式下打开活动详情并刷新
- **THEN** 首屏 HTML、metadata 与客户端重取后的数据一致

#### Scenario: 并行场景隔离
- **WHEN** 不同会话使用不同场景
- **THEN** 首个请求的场景不污染其他会话的读取

### Requirement: 场景覆盖完备
演示场景 SHALL 至少覆盖：有数据（full）、全空（empty）、父对象存在子集合为空（partial）、筛选无结果、缺图/长标题等不完整内容、读取失败（read-fail）、多身份权限（游客/登录/组织管理员/站点管理员）；列表、详情、统计与关联对象 SHALL 共用稳定 ID。

#### Scenario: 五类空态正确呈现
- **WHEN** 分别以真实空集、筛选无命中、跨父对象错配、权限不可见、读取故障场景打开列表/详情
- **THEN** 分别呈现业务引导、清除筛选、404、登录/无权、重试五种对应状态

#### Scenario: 权限正反例
- **WHEN** 以无权限身份访问受限内容（如 votes-hidden 场景）
- **THEN** 敏感字段在服务器响应与 UI 中均不可见，而非仅 DOM 隐藏
