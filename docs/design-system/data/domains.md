# 领域 mock 派单与交付标准
本表分配数据边界。P 编号指冻结基线路由号；“消费”可跨领域。不同 Agent 复用已冻结 ID，只拥有各自数据模块，禁止各自产生替代版 user-1 或 ev-lab。一个渲染批次依赖两个领域时，协调 Agent 收齐两个结果后再派工作。小批次可以由同一 GLM 会话顺序扮演不同角色，并使用同样的交接记录。
 
| 数据任务 / 页面消费者 | 初始样本和最低交付 | 源码入口 / 必测状态 |
|---|---|---|
| DATA-EVENT · P070, P077–P090, P031–P039, P068, P021/P027 | ev-lab、ev-next、ev-past 与6报名已提供；补 series-lab、tpl-lab、相册1张、空相册、签到前后、管理者权限。活动、模板、系列读取独立，页面共用同一 event | packages/lib-server/src/database/prisma/queries/events.ts；src/server/routes/events/、event-series.ts、event-templates.ts。测试 metadata+正文+CSR、404、无投稿、可见/不可见 |
| DATA-WORK · P034–035, P061–062, P070, P084–087, P102–103, P025 | 7项目、6投稿。主链 sub-map，额外独立项目 proj-library；根据真实模型补媒体缺失、长标题、他人作品、投票关闭 | 见 contracts.md；项目 DTO 走 src/server/routes/projects.ts，投稿走 event-projects.ts。列表/详情使用同一项目；编辑对非所有者拒绝 |
| DATA-ORG · P049–060, P094–099, P023–024 | makers 与6成员；补无组织、有效/过期邀请、两个组织切换、组织管理员/非成员 | src/server/routes/organizations/{router,admin,roles,emails}.ts；P094 请求 /api/user/organizations；P060 含 getActiveOrganization/getSession。邀请 token 应用专用假值；未登录/无成员/偏好组织皆验 |
| DATA-IDENTITY · P001–010, P030, P040–048, P063–067, P110 | 6公开人物；新增书签、关注、通知、会话过期、未绑定身份等场景。认证写操作不连接短信或邮件 | src/server/routes/auth.ts、user/、profile.ts、notifications.ts；src/app/(main)/layout.tsx。公开资料投影和私有设置分开；登录隔离、redirectTo、空通知/失败独立核查 |
| DATA-COMMUNITY · P091–092, P100–101, P104–109 | task-field、post-lab；增加公开/仅本人、空评论、排名并列、工具结果/无结果、无任务；需要作者与组织时复用冻结对象 | src/server/routes/tasks.ts、posts.ts、leaderboard.ts、functional-roles.ts；按路由卡检查排序、筛选、本人任务及未知ID。工具若无需服务读数则只注入固定输入和时钟 |
| DATA-OPS · P011–029 与 P055–057 的邮件投影 | 按每张管理页实际字段提供正常行、空集、拒绝、失败；建议使用 camp-draft（草稿）、camp-sent（已发送样例）、badge-helper（徽章）、cert-lab（证书）；引用 org-1/user-1/ev-lab 等 | src/server/routes/admin/、system-config.ts、certificates.ts、organizations/emails.ts。P028 守卫 getSession + hasPermission(VIEW_USERS)；站点管理员、组织管理员、非授权用户分别走原守卫。营销/审批/删除不可真实写入 |
| DATA-CONTENT · P069, P071–076, P093 | 文档/博客/法律页选仓库真实存在的内容文件和无效路径；catch-all 保留404，无需人工造“表数据”。联系表单模拟本地验证/发送不可用状态 | src/app/(main)/(docs)、src/app/(main)/(public) 内相应 page；追 content collections 或 MDX 读取。验收列出选定 slug 与文件路径，不以随机 slug 代替 |
 
初始 JSON **只包含中性实体**，未宣称上述扩展域已完成接线。第一批 CORE 从 DATA-IDENTITY、DATA-ORG 获得冻结身份/组织，DATA-EVENT 与 DATA-WORK 接驳后交 UI。后续每领一片，只补该片确实需要的字段和样本。
 
每个数据交接单：域/页面号 → 真实读取函数及契约版本 → fixture 路径与主外键 → 身份与场景 → SSR/CSR/metadata 取数入口 → 安全模拟动作与拒绝路径 → 数据命令/结果 → 待验证。全局 demo config、登录 provider、跨域共享 ID 由协调者单写；角色开关采用本地环境隔离，不允许通过生产 URL 参数切换管理员角色。
