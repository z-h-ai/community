# 智回 (Zhihui) 社区产品需求文档 (PRD)

## 1. 产品概述 (Product Overview)
**产品名称**：智回 (Zhihui) 社区平台 / 01MVP
**产品定位**：一个面向 AI 创造者、黑客马拉松参与者和开源贡献者的开源共创社区网站。
**核心价值**：帮助创造者展示个人数字名片，建立和寻找项目团队（招募合伙人），组织和参与高质量的技术活动（尤其是 Hackathon），并提供从“想法验证”到“资金支持”的全生命周期作品管理系统。

---

## 2. 目标用户 (Target Audience)
1. **创造者 / 独立开发者 / 寻找合伙人者**：希望展示自己的想法、招募团队成员并将其落地为实际产品的用户。
2. **技术活动组织者 (Organizations)**：需要发布活动、管理报名、收集作品和审核成员的机构或社区。
3. **投资者 / 企业合作方**：关注早期技术创新、寻找有潜力的产品和团队。
4. **技术爱好者 / 极客**：参与交流、点赞支持项目、加入他人团队进行共创的用户。

---

## 3. 核心功能模块 (Core Modules & Features)

### 3.1 账户与数字名片系统 (User Profile & Identity)
- **多途径登录注册**：支持邮箱、Passkey、手机号及微信（PC扫码/小程序授权）登录，满足国内与国际双重新形态。
- **丰富的个人主页 (Profile)**：
  - 核心属性展示：社交链接（GitHub, Twitter, Website, WeChat）、技能标签集。
  - 资源匹配引擎：包含“当前在做(Current Work)”、“能提供什么(Offer)”及“在寻找什么(Looking For)”，促进共创转化。
  - 数据可视化：贡献点数（CP Value）、获得徽章（Badges）和个人主页浏览量。
- **进阶身份验证**：提供实名制身份验证（真实姓名、身份证）与等级会员（Membership Level）系统，服务特定活动要求。

### 3.2 组织管理系统 (Organization System)
- **组织名片**：每个组织拥有专属域名 (`/orgs/[slug]`)，独立 Logo、描述、相关联系方式以及微信群二维码（含社群与工作层级）。
- **生命周期管理**：
  - 用户可以提交申请（Application）加入组织，管理员可审核。
  - 组织内可设定角色与职能（Role Assignment），并以邀请码或邮箱等方式定点扩建团队。
- **资源承载**：组织作为父级实体，可长期管理其内部发起的任务（Tasks）、活动（Events）、以及项目模版库。

### 3.3 作品与项目库 (Projects Repository)
打造跨越生命周期的作品展厅。
- **全阶段跟踪 (Stage Tracking)**：不仅聚焦完成品。管理作品的七大状态：想法验证 (Idea Validation) -> 产品开发 -> 产品发布 -> 用户增长 -> 商业变现 -> 融资扩张 -> 完结。
- **共创与合伙人招募**：
  - 标记“是否正在招募”，声明职位空缺、团队需求和技术栈。
  - 支持“Project Members”关联多名平台用户。
- **内容富媒体化**：包含一句话介绍、长篇 Markdown 经验分享、多媒体截图附件系统、演示视频。
- **Hackathon 专项接入**：提供 GitHub 链接、路演 Slides 链接、开发挑战与学习总结字段，并能被活动一键收取。

### 3.4 动态活动引擎 (Event & Hackathon Engine)
支持构建高度定制化的活动详情落地页与报名体系活动。
- **动静结合**：支持线上与线下场景，提供详细的内容图文描述与 Markdown。
- **报名准入审核**：
  - 集成动态报名表单（JSON schema配置）。
  - 支持活动审核流，包含各种报名状态（成功、审核中等）及专属欢迎图。
- **作品提交流 (Project Submission)**：选手可以直接把在平台建好的项目“提交 (Submit)”到指定比赛麾下，随后参与平台的公开打分、黑客松点评与颁奖 (Awards)。
- **社区与周边**：
  - 志愿者报名体系（Volunteer Registrations）。
  - 通讯推送体系 (Event Communications)。

### 3.5 社区互动与发帖 (Community Interactions & Social)
- **全局评论系统 (Universal Comments)**：通过 `entityType` 支持多态，可挂载于项目、活动、任务和通用文章下的嵌套式回复。
- **全局互动动作**：对组织、项目、帖子的关注（Follow）、收藏（Bookmark）、和点赞（Like）。
- **轻量内容发布 (Posts)**：提供创作者发布碎片内容或者文章博客的通道。

---

## 4. 技术栈架构 (Tech Stack & Architecture)
- **基础设施**：Monorepo (Turbo Repo), pnpm 包管理。
- **前端端框架**：Next.js App Router (React), TailwindCSS。
- **移动端兼容**：统一的 Web 响应式设计（结合 MobileCategoryNav 确保极佳的移动触屏体验）。同时提供 `mini-community`（微信小程序 WebView 容器兼容）。
- **后端架构**：Next.js API Routes / Hono API，与前端紧密耦合，提供快速且类型安全的 RPC 支持。
- **数据库**：PostgreSQL (Prisma ORM)。
- **工具链**：Biome 统一代码质量保证，Jest + Playwright (单元及 E2E 测试)。

---

## 5. UI/UX 设计规范 (Design System Requirements)
为了打造业内一流的高端体验，全量实施智回专属的交互设计语言：

### 5.1 视觉主题：
1. **Light Mode (陶瓷白/Porcelain)**：极致干净纯粹，基于 `#FAFAF9` 的极简白色叠加 Indigo 靛蓝品牌色。
2. **Dark Mode (暗黑紫晶/Midnight Amethyst)**：极深午夜黑配合重度模糊与紫罗兰微光阴影挂载，营造开发者专用的高沉浸极客氛围。

### 5.2 材质与交互：
- **Glassmorphism (玻璃态)**：大幅使用半透明磨砂玻璃卡片背景（Light: blur 16px, Dark: blur 24px + 发光投射），让内容自由呼吸。
- **微动效与触感**：
  - **手机端**：全局落实 Spring 物理级弹簧响应。放弃点击时的背景变化，改为 `scale(0.95)` 深度按压和回弹。
  - **电脑端**：组件 Hover 时有轻微向上的位移 (`-2px`) 配合透明品牌色 Border 激活；关键区块实装鼠标追随的探照灯 (Spotlight) 高亮效果和视差滚动。
- **排版 (Typography)**：大标题和重要数字采用极客复古的 `Space Grotesk`，文章正文坚持可读性极强的 `Inter`。

---

## 6. 后续演进方向预留 (Future Growth)
基于 Prisma Schema 可见储备：
- **积分体系深度定制 (Gamification)**：CP 值转化与徽章自动化分发。
- **付费/订阅闭环 (Purchases)**：包含活动门票支持与会员充值 (接入微信支付与 Stripe)。
- **AI 赋能**：集成 `AiChat` 功能，提供平台内容推荐、开发者结对编程协助和自动内容摘要检索等高阶能力。
