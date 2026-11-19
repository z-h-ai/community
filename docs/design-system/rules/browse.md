# 浏览、详情与归属
| ID；来源 | 适用范围与迁移 | 验收 |
|---|---|---|
| BRW-01；events.html::feat、filter、render，.feat、.tl；works.html::render | 活动发现页：标题→近期/精选活动→搜索、分类与排序→分组列表/网格。参考推荐海报桌面220px、窄屏110px。只有日期主导的数据使用时间线。项目、任务、组织、动态按原实体保留各自字段、分页和原有筛选。 | 同一个筛选条件在两种适用视图返回同 ID 集；点击结果到对应实体；无命中可清除；桌面和手机都有可操作入口。 |
| BRW-02；event.html::.evhead、.cols、.tabs、.rail、.mbar；assets/event.js::paintTabs、paintWorks、paintPeople | 活动摘要与海报；主栏按社区能力组织阶段、议程、本场投稿、人员等区块；信息/操作侧栏。参考桌面副栏320px、间距20px；≤900px 单列并为底部操作留出空间。仅展示有意义或可用的锚点。注册/投稿/投票权限由 community 服务决定。 | 从主链进入本场投稿。跳到锚点后标题不被顶栏挡住。开关关闭、游客/成员、无投稿场次均有正确显示；岗位/计数/人员不能串场。 |
| BRW-03；work.html::paint、.crumb、.wd、.ppl；community 投稿详情 page.tsx、SubmissionDetail | 投稿详情清楚显示来源活动、所关联项目、提交者/可见成员、正文与媒体、可见结果和返回入口。封面参考16:10，侧栏参考320px。已有独立项目详情沿用项目身份；不将两种对象合并。 | 真实点击验证 eventId/submissionId；错误活动+投稿组合不可访问；关闭票数公开时不泄露；来自活动和所属项目两个链接指向各自对象。 |
| BRW-04；me.html::profile、mine；assets/app.js::profileHTML；community /members 与 /orgs/[slug] | 资料页按身份摘要、指标、作品/动态/关系组织。组织详情保留 overview/events/members tab、组织切换与发现入口；/members 按原规则跳转，无组织显示加入说明。参考站 members.html 跳首页不代表目标要取消成员。 | 测试游客、无组织与有组织状态；从 /members 到偏好组织 members 视图；显式返回组织发现；个人资料不泄露本人私密字段。 |
