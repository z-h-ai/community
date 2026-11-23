# 动作与空状态：数据 Agent 与页面 Agent 的接口
渲染 Agent 每次新增、移动或隐藏按钮，必须写出 label、显示条件、目标 ID、目标 URL/动作、成功/失败行为。数据 Agent 提供能够触发每种状态的记录；QA 负责从真实入口点击。状态取目标实体，不得因样式参照有一个按钮就生成未授权写路径。

| 控件 / 页面 | 可用场景与去向 | 数据缺失、拒绝与核查 |
|---|---|---|
| 近期活动 / | full 选 ev-lab → /events/ev-lab | empty 保留公共导航，给出“浏览活动”→ /events 和真实空态；不可生成 /events/undefined |
| 本场作品 /events/ev-lab | getEventById 存在且启用投稿 → /events/ev-lab/submissions | 有活动但零投稿可进入空列表；若显示“提交作品”，先按身份、报名及时间窗判断，游客可走原登录/报名流程。禁用投稿时不显示可用按钮，直接访问返回原 404 |
| 作品卡 /events/ev-lab/submissions | 点击 sub-map → /events/ev-lab/submissions/sub-map | 筛选未命中保留清除条件入口；读取失败提供重试；加载态不闪“暂无作品” |
| 所属活动、相关项目 /投稿详情 | eventId → /events/ev-lab；projectId → /projects/proj-map；刷新或返回保留原对象 | 跨场拼接 ev-next/sub-map 拒绝。比较 DOM 及网络中的个人字段；不可透出私有联系资料 |
| 成员 /members | 登录且已加入 → preferred-org-slug 匹配的组织或首个组织的 ?tab=members | 游客提示登录；已登录但未加入时通往组织发现；不能向渲染层硬塞组织回避空态 |
| 投票/报名/上传/支付/短信/邮件/删除 | 真实样式、权限、去向保留，写操作单独立项 | 一期浏览验收不触发线上写。演示写若另获范围授权仅操作可重置的本地场景，并校验刷新/回退。不可用动作显示真实原因，不显示假成功 |
