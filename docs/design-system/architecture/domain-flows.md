# 业务域 · 出边、状态与 mock 接点
按当前任务选择对应行读取。SRC = apps/web/src；P = SRC/app/(main)/(public)，A = SRC/app/(main)/(account)，M = SRC/modules/public。这里的路径、分支来源于静态源码，不能据此宣称动态路由已在本机跑通。全站 page-index/页卡负责逐页枚举；这里说明跨页关系。详情参数优先沿用代码的 shortId / slug 解析，再检查实际重定向后的 canonical URL。

| 域 | 已有路径、动作、数据/文件依据 | 施工时必须提供的场景与验收 |
|---|---|---|
| 公共导航 | M/shared/components/MobileCategoryNav.tsx 的类别为 events/projects/orgs/tasks/posts；组织分类根据偏好组织决定去向。TabBar.tsx 按身份选择首页/登录/我的；创建菜单进入 /events/create、/projects/create、/tasks/create、/posts?create=true | 游客与成员分别实点，保留社区五类发现入口及 query。公共顶栏改为借花火后仍能到达；移动与桌面检验同一实体 |
| 活动发现/管理 | P/events/page.tsx → EventsTabs；M/events/components/EventListWithFilters.tsx 写筛选 URL；EventCard.tsx 详情目标 shortId 或 id，条件管理入口用 manageUrl。A/events/[eventId]/edit/page.tsx 使用活动、志愿者角色查询并有写请求 | mock 列表/详情同键；保留搜索、清空与历史返回；编辑、通讯、管理使用受权活动管理员场景，展示演示与真实写操作分离 |
| 项目与活动投稿 | P/projects/page.tsx + M/projects/components/ProjectsTabs.tsx → 列表/我的、新建；P/projects/[projectId]/page.tsx 解析项目标识，读 db.project、关联 user/统计，且有 viewCount 更新；M/projects/detail/ProjectDetailClient.tsx 返回 /projects | 就算仅浏览也不能让 demo 触发真实 viewCount 写库。独立项目 proj-library 不应出现在投稿墙。投稿关系与公开可见性详见 browse-flow.md |
| 组织、成员、邀请 | M/organizations/components/OrganizationDiscovery.tsx → /orgs/:slug；OrganizationTabs.tsx 用 ?tab= 保留其他现有 URL 参数。P/orgs/[slug]/page.tsx 有 canonical slug 重定向；OrganizationPublicHomepage.tsx 依据身份链接设置、成员、邀请、apply 或 auth/login?redirectTo=…。P/members/page.tsx 根据 session 请求 /api/user/organizations，已加入用户 replace 到首选组织 ?tab=members | 游客、无组织、一组织、多组织分别验证；组织设置 A/orgs/[slug]/settings/layout.tsx 找不到组织回 /，缺会话去 login，非组织管理员回组织详情。不得移植花火下线 members 的行为 |
| 动态与用户 | M/posts/components/PostCard.tsx 点标题到 /posts/:id、评论也到详情，用户名可到 /u/:username；P/posts/[postId]/page.tsx 服务端 db.post.findUnique；PostDetail.tsx 支持 linkedProject 链接 | 给 post-lab、user-1、proj-map 正确外键；作者无 username 时不造死链接。无 linkedProject 隐藏关联区；用户隐私遵循原可见性 |
| 任务 | M/tasks/components/TaskHall.tsx 请求 /api/tasks?…，卡片到 /tasks/:id，创建到 /tasks/create；TaskDetail.tsx 按 id 读取，claim、submit、review 为写操作；MyTasks.tsx 另有登录路径字符串 /auth/signin | 分配者/申请者/游客、无命中、无任务、失败；/auth/signin 在本次模板清单无同名入口，需检查 rewrite 或运行去向，证实失效才提修复，不擅断其已404 |
| 账户、消息与个人设置 | A/me/page.tsx 读取 /api/tasks/mine 并包含退出流程；A/notifications/page.tsx 服务端 getSession，游客 redirect /auth/login。设置、粉丝、收藏等从对应页卡追到具体 reader | 同一身份贯穿 me/通知/任务与 TabBar；无收藏/无关注使用本域空态，退出/安全/注销用受控演示，不能真实改账户 |
| 认证与回跳 | SRC/app/(app)/auth/login/page.tsx 选择 LoginMethodSelector；signup/page.tsx 按配置跳 login；email-verified/email-verified-client.tsx 处理 redirectTo，另有 phone/verify、bind-phone、reset 等独立路由 | 认证流保留验证码状态、错误和合法回跳，禁止模拟身份绕开真实生产权限；回跳和过期链接要用带 query 的测试入口，不能只测无参直达 |
| 站点管理与组织后台 | A/admin/layout.tsx 服务器 getSession → 未登录到 /auth/login，非 admin 到 /；hasPermission(MANAGE_SYSTEM) 区分超级或运营标题。AdminNav / AdminMobileNav 负责管理导航，server/routes/admin/* 等处理资源；组织后台有独立组织级守卫 | 至少游客/普通成员/组织管理员/站点管理员四角色；各页具体操作仍以各自权限为准。无邮件、待审核列表和失败响应要分别处理；后台需独立 reader/fixture，不共用公开信息 DTO |
| 内容、工具及非普通页面 | SRC/app/(main)/(docs)/docs/[[...path]]/page.tsx 由 docsSource.getPage(path, locale) 选择 MDX，缺失 notFound；P 的 blog/legal/changelog/about/contact 为独立模板；活动 slides/countdown/awards-ceremony、议程工具、认证回调等各有专用交互 | 选择一个实际 MDX 路径和不存在路径；阅读/工具/投影只加载适用设计规则。工具用输入→结果/错误测试；场次工具检查活动 ID 和固定时钟；不把它们一律改成营销卡片 |

## 逐页补齐导航证据
1. 从 SRC/app 的实际页面和祖先 layout 出发，追子组件直到 Link、onClick、router.push/replace、window.open、location.assign、服务端 redirect/notFound、主题/权限条件、外部 URL。
2. 填写每个验收动作：起点模板、控件名称、显示条件、输入参数、预期目的模板、数据源、读写属性。目的地是 query/锚点/新窗也要登记。记录“仅静态定位”“实点已证”“现状无/拟新增”。
3. full 数据仍看不见控件时，先查活动配置、身份、feature flag、断点和被包裹的子组件。只有现有出边确实不存在且该导航是迁移验收必须项，才下发新增控件。
4. 用真实点击再检查刷新/后退，采集 DOM、请求方法、关键资源 ID 与末端 URL。验收者从原源码证据和 fixture 关系表重新派生预期，不能直接采用渲染者声明为“通过”。
