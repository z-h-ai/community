# 公共控件契约
下表按控件触发。新增控件时优先复用 packages/ui/src/ui 现有原语；只有多个业务页共享语义才上提为公共组件。控件由当前页的数据驱动，只有受权动作才显示可执行态。

| ID；来源 | 适用与实现 | 自检（失败即退回） |
|---|---|---|
| CTL-01；assets/style.css::.btn、.btn-primary、.btn-ghost、.btn-sm | CTA 参考40px、紧凑32px，胶囊主次层级。路由跳转用链接，筛选/弹层用按钮；名称含动作。每个可操作控件登记目的地或状态转移，包含 loading/disabled。 | 按控件可访问名称点击，核对目标 URL/状态；没有处理方式的假按钮、跳首页占位、重复提交均失败。写操作未选为演示时保留清楚的不可用原因或既有受保护入口。 |
| CTL-02；assets/style.css::.pill.on、.tag、.progress；events.html::filter、bar | 可切换筛选有选中语义；标签是只读状态；进度/容量同时提供可读文本。使用 community 状态映射，类型不明显示明确后备说明。 | Tab/点击可以筛选、清除，结果计数同步；静态状态不用交互 cursor；票数或报名仅在既有权限允许时呈现。 |
| CTL-03；assets/app.js::workCard、coverHTML、posterImg；assets/style.css::.work .stretch、.cover | 卡主要链接与次级按钮独立；内容职责为封面、标题、上下文与状态。社区投稿链接需要 eventId、submissionId，独立项目用 projectId。无封面使用确定性占位，不随机套花火海报。 | Tab 键可分别到达主要入口和其他动作；次级操作不触发卡片跳转；用非同 ID 的项目/投稿验证；缺图无破图图标和布局塌陷。 |
| CTL-04；assets/style.css::.field、.input:focus、.input.err、.modal .box；me.html::edit | 字段标签、说明、错误紧邻字段；错误与输入相关联。沿用 community 表单校验和对话框。桌面对话框参考居中，窄屏可转底部浮层。 | 空/无效输入后可定位错误；关闭后焦点回到触发器；键盘不进入背景。手机软键盘/窄高视口仍能访问主动作。 |
| CTL-05；events.html::render、works.html::render、me.html::mine；目标补充 | 已有数据、未创建、筛选无结果、加载、请求失败、无权限分别处理。未创建给适当入口，筛空给清除筛选，失败给重试；鉴权失败沿用原处理。 | 逐个输入 fixture 或触发查询，检查文本、下一步和请求；不得把错误当空、把空集合换成全量、把未登录当作邀请创建。 |
| CTL-06；assets/app.js::secTitle；assets/style.css::.sec-title、.acts | 区块标题说明实体与计数，分隔线可伸缩，右侧操作按权限出现。移动端允许换行。 | 标题、计数和区块列表共享相同过滤口径；长标题/多操作不把页面撑出视口。 |
