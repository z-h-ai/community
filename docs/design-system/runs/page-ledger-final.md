# 页台账终审（§5.2）· refactor-huahuo-full-ui

> 生成：2026-11-18 · 主 Agent · 数据源：manifest.json v3（110 页权威全集）+ qa-01–qa-13 报告签收记录（区间展开核对）。
> 结论：**110/110 全覆盖 PASS，P111–P114 四扩展页均有结论**。签收报告链为该页出现且按对应报告口径签收的 QA 轮；QA-13 为最终回归（壳条款/FLOW 主链/断点两侧/抽样 12 页）。


## B03

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P001 | /auth/bind-phone | 绑定手机号 | qa-04, qa-06, qa-08, qa-12 | 外部短信服务边界签收（QA-12：send-otp 200+provider 环境缺失实测，绑定闭环豁免归档） |

## B04

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P002 | /auth/email-verified | 邮箱验证结果 | qa-04, qa-06 |  |
| P003 | /auth/forgot-password | 忘记密码 | qa-04, qa-05 |  |
| P004 | /auth/login/email | 邮箱登录 | qa-04, qa-05 |  |

## B03

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P005 | /auth/login | 登录入口 | qa-04, qa-06, qa-07 |  |
| P006 | /auth/login/phone | 手机号登录 | qa-04, qa-05 |  |
| P007 | /auth/login/phone/verify | 手机验证码 | qa-04, qa-06 |  |

## B04

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P008 | /auth/reset-password | 重置密码 | qa-04, qa-05, qa-07 |  |

## B05

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P009 | /auth/signup | 注册 | qa-06, qa-07 |  |
| P010 | /auth/verify | OTP验证 | qa-06 |  |

## B23

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P011 | /admin/badges | 管理徽章 | qa-12 |  |
| P012 | /admin/certificates | 证书管理 | qa-12 |  |

## B24

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P013 | /admin/comments | 评论管理 | qa-12 |  |

## B22

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P014 | /admin/config | 系统配置 | qa-12 |  |

## B23

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P015 | /admin/contributions | 贡献审核 | qa-12 |  |

## B22

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P016 | /admin/dashboard | 后台总览 | qa-12 |  |
| P017 | /admin/debug | 权限诊断 | qa-12 |  |
| P018 | /admin/emails/analytics | 站点邮件分析 | qa-12 |  |
| P019 | /admin/emails/campaigns | 站点邮件活动 | qa-12 |  |
| P020 | /admin/emails/dashboard | 站点邮件总览 | qa-12 |  |

## B24

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P021 | /admin/events | 站点活动管理 | qa-12 |  |

## B23

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P022 | /admin/functional-roles | 系统职能角色 | qa-12 |  |

## B24

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P023 | /admin/organizations/[id] | 后台组织编辑 | qa-12 | 签收（O-13：RSC render ~3s 观察项） |
| P024 | /admin/organizations | 后台组织列表 | qa-12 | 签收（O-13 RSC ~3s、O-14 backTo 未编码 ?，均登记不判 FAIL） |
| P025 | /admin/projects | 后台项目管理 | qa-12 |  |
| P026 | /admin/tasks | 后台任务管理 | qa-12 |  |

## B25

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P027 | /admin/templates | 后台模板管理 | qa-12 |  |

## B23

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P028 | /admin/users | 用户管理 | qa-12 |  |
| P029 | /admin/volunteer-roles | 志愿者角色管理 | qa-12 |  |

## B11

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P030 | /chatbot | 对话工具 | qa-09 |  |

## B06

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P031 | /events/[eventId]/communications | 活动沟通 | qa-05, qa-06 |  |
| P032 | /events/[eventId]/edit | 活动编辑 | qa-05 |  |
| P033 | /events/[eventId]/manage | 活动管理 | qa-05, qa-06 |  |

## B07

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P034 | /events/[eventId]/submissions/[submissionId]/edit | 编辑活动投稿 | qa-07, qa-08, qa-12 | QA-12 fixture 补验签收（edit 4/4 种子回填） |
| P035 | /events/[eventId]/submissions/new | 新建活动投稿 | qa-07, qa-08, qa-12 | QA-12 fixture 补验签收（new 6/6+4/4） |

## B06

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P036 | /events/create | 创建活动 | qa-05, qa-13 |  |

## B08

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P037 | /events/series/manage/[seriesId]/edit | 编辑系列 | qa-07 |  |
| P038 | /events/series/manage/create | 创建系列 | qa-07 |  |
| P039 | /events/series/manage | 管理系列 | qa-07 |  |

## B11

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P040 | /me/bookmarks | 我的收藏 | qa-09 |  |
| P041 | /me/contributions | 我的贡献 | qa-09 |  |

## B10

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P042 | /me/edit | 编辑我的资料 | qa-08, qa-13 |  |
| P043 | /me/followers | 我的粉丝 | qa-08 |  |
| P044 | /me/following | 我的关注 | qa-08 |  |
| P045 | /me/interactive-users | 互动用户 | qa-08 |  |
| P046 | /me | 个人中心 | qa-08 |  |

## B11

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P047 | /notifications | 通知中心 | qa-09, qa-13 |  |

## B05

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P048 | /onboarding | 首次引导 | qa-06, qa-08, qa-13 | QA-06 登录墙终态签收；QA-13 抽样以 P047 等量替代（enableOnboarding:false 恒 redirect=基线不可达，O 系登记） |

## B14

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P049 | /orgs/new-organization | 创建组织 | qa-10 |  |
| P050 | /orgs/organization-invitation/[invitationId]/complete-profile | 邀请后补资料 | qa-10 | 签收（O-1：登录回落落点=HEAD 同基线） |
| P051 | /orgs/organization-invitation/[invitationId] | 接受邀请入口 | qa-10 |  |

## B15

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P052 | /orgs/[slug]/settings/analytics | 组织分析 | qa-10 |  |
| P053 | /orgs/[slug]/settings/contributions | 组织贡献管理 | qa-10 |  |

## B16

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P054 | /orgs/[slug]/settings/danger-zone | 组织危险设置 | qa-11 |  |
| P055 | /orgs/[slug]/settings/emails/analytics | 组织邮件分析 | qa-11, qa-13 |  |
| P056 | /orgs/[slug]/settings/emails/campaigns | 组织邮件活动 | qa-11 |  |
| P057 | /orgs/[slug]/settings/emails/dashboard | 组织邮件总览 | qa-11 |  |

## B15

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P058 | /orgs/[slug]/settings/events | 组织活动管理 | qa-10 | 签收（O-2：仅 PUBLISHED 可见=HEAD 同基线） |

## B16

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P059 | /orgs/[slug]/settings/general | 组织一般设置 | qa-11 |  |

## B15

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P060 | /orgs/[slug]/settings/members | 组织成员管理 | qa-10 |  |

## B17

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P061 | /projects/[projectId]/edit | 编辑项目 | qa-11 |  |
| P062 | /projects/create | 创建项目 | qa-11 |  |

## B12

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P063 | /settings/danger-zone | 账户危险设置 | qa-09 |  |
| P064 | /settings/general | 账户常规设置 | qa-09 |  |
| P065 | /settings/notifications | 通知偏好 | qa-09 |  |
| P066 | /settings/privacy | 隐私设置 | qa-09 |  |
| P067 | /settings/security | 安全设置 | qa-09 |  |

## B06

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P068 | /templates/[templateId]/edit | 模板编辑 | qa-05, qa-06 |  |

## B20

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P069 | /docs/[[...path]] | 文档 | qa-11 |  |

## B01

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P070 | / | 首页 | qa-01, qa-02, qa-03, qa-07, qa-08, qa-13 |  |

## B21

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P071 | /[...rest] | 未知公开地址 | qa-12, qa-13 |  |

## B01

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P072 | /about | 关于 | qa-04, qa-07 |  |

## B20

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P073 | /blog/[...path] | 博客详情 | qa-11, qa-13 |  |
| P074 | /blog | 博客列表 | qa-11 |  |
| P075 | /changelog | 更新日志 | qa-11 |  |

## B21

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P076 | /contact | 联系我们 | qa-12 |  |

## B09

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P077 | /events/[eventId]/awards-ceremony | 颁奖仪式 | qa-08 |  |
| P078 | /events/[eventId]/checkin | 签到 | qa-08 |  |
| P079 | /events/[eventId]/countdown | 倒计时 | qa-08, qa-13 |  |

## B21

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P080 | /events/[eventId]/layout-preview | 活动布局预览 | qa-12 |  |

## B02

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P081 | /events/[eventId] | 活动详情 | qa-01, qa-02, qa-03, qa-13 |  |

## B09

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P082 | /events/[eventId]/photos | 活动相册 | qa-08 |  |
| P083 | /events/[eventId]/register | 活动报名 | qa-08 |  |

## B02

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P084 | /events/[eventId]/submissions/[submissionId] | 投稿详情 | qa-01, qa-02, qa-03, qa-13 |  |

## B07

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P085 | /events/[eventId]/submissions/[submissionId]/vote | 投稿投票入口 | qa-07, qa-13 |  |

## B02

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P086 | /events/[eventId]/submissions | 本场投稿 | qa-01, qa-02, qa-03, qa-13 |  |

## B07

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P087 | /events/[eventId]/submissions/slides | 投稿轮播 | qa-07, qa-08 |  |

## B01

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P088 | /events | 活动发现 | qa-01, qa-02, qa-03, qa-13 |  |

## B08

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P089 | /events/series/[slug] | 系列详情 | qa-07, qa-08 |  |
| P090 | /events/series | 系列列表 | qa-07, qa-08, qa-13 |  |

## B19

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P091 | /insights | 社区洞察 | qa-11 |  |
| P092 | /leaderboard | 排行榜 | qa-11 |  |

## B20

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P093 | /legal/[...path] | 法律文档 | qa-11 |  |

## B13

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P094 | /members | 成员入口 | qa-09 |  |

## B14

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P095 | /orgs/[slug]/apply | 申请组织 | qa-10, qa-11 |  |
| P096 | /orgs/[slug]/invite-member | 组织邀请成员 | qa-10 |  |

## B13

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P097 | /orgs/[slug]/members | 组织成员兼容入口 | qa-09 |  |
| P098 | /orgs/[slug] | 组织公共详情 | qa-09 |  |
| P099 | /orgs | 组织发现 | qa-09 |  |

## B19

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P100 | /posts/[postId] | 帖子详情 | qa-11, qa-13 |  |
| P101 | /posts | 帖子动态 | qa-11 |  |

## B17

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P102 | /projects/[projectId] | 独立项目详情 | qa-11 |  |
| P103 | /projects | 项目发现 | qa-11, qa-13 |  |

## B19

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P104 | /roles | 职能角色目录 | qa-11 |  |

## B18

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P105 | /tasks/[id] | 任务详情 | qa-11 |  |
| P106 | /tasks/create | 创建任务 | qa-11 |  |
| P107 | /tasks/mine | 我的任务 | qa-11 | 签收（空列表态=基线 /api/tasks/mine 截胡缺陷登记，花火样式就绪） |
| P108 | /tasks | 任务列表 | qa-11, qa-13 |  |

## B21

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P109 | /tools/agenda-generator | 议程生成工具 | qa-12 |  |

## B10

| 页 | 路由 | 标题 | 签收报告链 | 终态批注 |
|---|---|---|---|---|
| P110 | /u/[username] | 公开用户资料 | qa-08 |  |


## 扩展页（P111–P114，不在 manifest）

| 页 | 路由 | 签收报告链 | 终态批注 |
|---|---|---|---|
| P111 | (public)/error.tsx | qa-01–qa-03, qa-12, qa-13 | QA-13 验收过；D-4 修复（FIX-S-09）+独立增量复验在途 |
| P112 | events/[eventId]/error.tsx | qa-01, qa-02, qa-12, qa-13 | QA-13 验收过（O-16 触发不可达登记）；D-4 修复+复验在途 |
| P113 | (public)/not-found.tsx | qa-01, qa-02, qa-12, qa-13 | QA-12 签收+QA-13 复验（104 断言） |
| P114 | u/[username]/not-found.tsx | qa-01–qa-03, qa-08, qa-12, qa-13 | QA-12 签收入册+QA-13 复验（101 断言） |

## 终审核对口径

1. manifest page_ids 全集 110 页逐一核对：每页至少出现在一份 QA 报告且该轮为签收口径（FAIL/BLOCKED 均已随修复/补验轮闭环：QA-07 N-1→FIX-S-02→QA-08 复验；P034/P035→QA-12 补验；P001→QA-12 边界签收）。
2. D-4（P111/P112 error.tsx 重试）修复与独立增量复验在途——复验 PASS 后两页终态闭环（不影响其余 108 页结论）。
3. B12/B13 最终壳状态依据 QA-09（壳定型后）+QA-12 S-08 域抽验覆盖；QA-13 抽样未含该两批代表页，如实登记。
4. 验收最低证据组合（独立 Q 报告+双视口截图+真实点击断言）逐轮满足；权限/主链以 FLOW 51/51（QA-13）终局成立。
