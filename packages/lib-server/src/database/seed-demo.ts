/**
 * Demo data seeding · 社区演示数据灌库
 *
 * 目的：本地/演示环境一键填充可视化效果所需的业务 mock 数据
 * （项目墙、动态 feed、任务大厅、贡献排行榜等匿名可见页面非空）。
 *
 * 特性：
 * - 全部 id 使用 `demo-` 前缀，可重复执行（先清后灌，幂等）
 * - 数据面向真实页面效果：中文标题/richContent 正文/本地图片路径
 * - 仅写演示数据，不触碰任何真实账号数据
 *
 * 用法（apps/web 下）：pnpm db:seed:demo
 */
import { db } from "./prisma/client";

const day = 24 * 60 * 60 * 1000;
// 固定"时钟"：以脚本运行时刻为基准向前/向后分布，保证 feed/活动排序自然
const now = Date.now();
const ago = (days: number) => new Date(now - days * day);
const ahead = (days: number) => new Date(now + days * day);

async function clean() {
	// 按 demo- 前缀删除，依赖关系从叶子到根
	await db.contribution.deleteMany({
		where: { id: { startsWith: "demo-" } },
	});
	await db.post.deleteMany({ where: { id: { startsWith: "demo-" } } });
	await db.communityTask.deleteMany({
		where: { id: { startsWith: "demo-" } },
	});
	await db.eventRegistration.deleteMany({
		where: { id: { startsWith: "demo-" } },
	});
	await db.projectLike.deleteMany({ where: { id: { startsWith: "demo-" } } });
	await db.projectBookmark.deleteMany({
		where: { id: { startsWith: "demo-" } },
	});
	await db.project.deleteMany({ where: { id: { startsWith: "demo-" } } });
	await db.event.deleteMany({ where: { id: { startsWith: "demo-" } } });
	await db.member.deleteMany({ where: { id: { startsWith: "demo-" } } });
	await db.organization.deleteMany({
		where: { id: { startsWith: "demo-" } },
	});
	await db.user.deleteMany({ where: { id: { startsWith: "demo-" } } });
}

const USERS = [
	{
		id: "demo-user-admin",
		name: "花火管理员",
		username: "huahuo-admin",
		email: "demo-admin@huahuo.dev",
		image: "/images/avatars/wechat1.jpg",
		bio: "社区运营与活动组织。",
		cpValue: 320,
	},
	{
		id: "demo-user-lin",
		name: "林川",
		username: "linchuan",
		email: "demo-lin@huahuo.dev",
		image: "/images/avatars/wechat2.jpg",
		bio: "地图与无障碍工具开发者。",
		cpValue: 265,
	},
	{
		id: "demo-user-chen",
		name: "陈曦",
		username: "chenxi",
		email: "demo-chen@huahuo.dev",
		image: "/images/avatars/wechat3.jpg",
		bio: "前端工程师，喜欢做小工具。",
		cpValue: 210,
	},
	{
		id: "demo-user-zhao",
		name: "赵云帆",
		username: "zhaoyunfan",
		email: "demo-zhao@huahuo.dev",
		image: "/images/avatars/wechat4.jpg",
		bio: "产品经理，关注社区协作。",
		cpValue: 180,
	},
	{
		id: "demo-user-zhou",
		name: "周雨桐",
		username: "zhouyutong",
		email: "demo-zhou@huahuo.dev",
		image: "/images/avatars/wechat5.jpg",
		bio: "视觉设计，画海报和图标。",
		cpValue: 150,
	},
	{
		id: "demo-user-wu",
		name: "吴倩",
		username: "wuqian",
		email: "demo-wu@huahuo.dev",
		image: "/images/avatars/wechat1.jpg",
		bio: "内容创作者，写社区专栏。",
		cpValue: 130,
	},
	{
		id: "demo-user-zheng",
		name: "郑浩",
		username: "zhenghao",
		email: "demo-zheng@huahuo.dev",
		image: "/images/avatars/wechat2.jpg",
		bio: "后端开发，数据库爱好者。",
		cpValue: 110,
	},
	{
		id: "demo-user-wang",
		name: "王思远",
		username: "wangsiyuan",
		email: "demo-wang@huahuo.dev",
		image: "/images/avatars/wechat3.jpg",
		bio: "学生开发者，正在学开源。",
		cpValue: 85,
	},
];

const ORGS = [
	{
		id: "demo-org-city",
		name: "城市共创社",
		slug: "city-co-creation",
		description: "用开源方式解决城市生活问题的工作小组。",
	},
	{
		id: "demo-org-oss",
		name: "开源工具坊",
		slug: "oss-workshop",
		description: "维护社区通用工具与模板的兴趣小组。",
	},
];

const MEMBERS = [
	{
		id: "demo-mem-1",
		organizationId: "demo-org-city",
		userId: "demo-user-admin",
		role: "admin",
	},
	{
		id: "demo-mem-2",
		organizationId: "demo-org-city",
		userId: "demo-user-lin",
		role: "member",
	},
	{
		id: "demo-mem-3",
		organizationId: "demo-org-city",
		userId: "demo-user-chen",
		role: "member",
	},
	{
		id: "demo-mem-4",
		organizationId: "demo-org-city",
		userId: "demo-user-zhou",
		role: "member",
	},
	{
		id: "demo-mem-5",
		organizationId: "demo-org-oss",
		userId: "demo-user-lin",
		role: "admin",
	},
	{
		id: "demo-mem-6",
		organizationId: "demo-org-oss",
		userId: "demo-user-zheng",
		role: "member",
	},
	{
		id: "demo-mem-7",
		organizationId: "demo-org-oss",
		userId: "demo-user-wang",
		role: "member",
	},
];

const EVENTS = [
	{
		id: "demo-ev-lab",
		shortId: "coday26",
		title: "城市开源共创日",
		organizerId: "demo-user-admin",
		organizationId: "demo-org-city",
		type: "HACKATHON" as const,
		status: "PUBLISHED" as const,
		startTime: ahead(9),
		endTime: ahead(10),
		address: "花火社区空间 · 高新区",
		shortDescription: "一天时间，围绕城市生活痛点组队做出可运行原型。",
		richContent:
			"<h2>城市开源共创日</h2><p>一天时间的 hackathon：上午组队与提案，下午开发，傍晚路演投票。</p><h3>议题方向</h3><ul><li>无障碍出行</li><li>社区旧物循环</li><li>邻里互助工具</li></ul><p>欢迎带电脑来，现场提供餐饮与导师支持。</p>",
		coverImage: "/images/events/ai00001.webp",
		featured: true,
		requireProjectSubmission: true,
		submissionsEnabled: true,
		registrationOpen: true,
		submissionsOpen: true,
		votingOpen: true,
	},
	{
		id: "demo-ev-ai",
		shortId: "aiwksp1",
		title: "AI 应用工作坊：从零搭一个 Agent",
		organizerId: "demo-user-lin",
		organizationId: "demo-org-oss",
		type: "MEETUP" as const,
		status: "PUBLISHED" as const,
		startTime: ahead(3),
		endTime: ahead(3),
		address: "线上 · 腾讯会议",
		shortDescription: "两小时动手工作坊，现场搭一个能用的社区问答机器人。",
		richContent:
			"<h2>AI 应用工作坊</h2><p>带上笔记本，两小时内从 prompt 到可部署的 Agent。</p><p>面向所有水平的参与者，会提供分步讲义。</p>",
		coverImage: "/images/events/ai00002.webp",
		isOnline: true,
		onlineUrl: "https://meeting.tencent.com/demo",
		registrationOpen: true,
	},
	{
		id: "demo-ev-summer",
		shortId: "ossummer",
		title: "开源之夏 · 分享会回顾场",
		organizerId: "demo-user-zheng",
		organizationId: "demo-org-oss",
		type: "MEETUP" as const,
		status: "COMPLETED" as const,
		startTime: ago(20),
		endTime: ago(20),
		address: "花火社区空间 · 路演厅",
		shortDescription: "三位社区成员分享开源之夏项目的完整经历。",
		richContent:
			"<h2>开源之夏分享会</h2><p>从提案到合并，三位成员复盘各自的 open source summer 经历。</p>",
		coverImage: "/images/events/ai00003.webp",
	},
];

const REGISTRATIONS = [
	{
		id: "demo-reg-1",
		eventId: "demo-ev-lab",
		userId: "demo-user-lin",
		status: "APPROVED" as const,
	},
	{
		id: "demo-reg-2",
		eventId: "demo-ev-lab",
		userId: "demo-user-chen",
		status: "APPROVED" as const,
	},
	{
		id: "demo-reg-3",
		eventId: "demo-ev-lab",
		userId: "demo-user-zhou",
		status: "PENDING" as const,
	},
	{
		id: "demo-reg-4",
		eventId: "demo-ev-ai",
		userId: "demo-user-wang",
		status: "APPROVED" as const,
	},
	{
		id: "demo-reg-5",
		eventId: "demo-ev-summer",
		userId: "demo-user-chen",
		status: "APPROVED" as const,
	},
];

const PROJECTS = [
	{
		id: "demo-prj-map",
		shortId: "accmap26",
		title: "无障碍地图",
		subtitle: "众包无障碍设施数据 · 已覆盖 3 个城区",
		userId: "demo-user-lin",
		stage: "DEVELOPMENT" as const,
		tagline: "为轮椅使用者标注全城无障碍通道的协作地图",
		featured: true,
		isRecruiting: true,
		isComplete: true,
		completionScore: 82,
		githubUrl: "https://github.com/z-h-ai/community",
		milestones: [
			"custom_想法验证完成",
			"custom_核心团队组建（4 人）",
			"custom_MVP 上线：路线查询 + 问题上报",
			"custom_覆盖 3 个城区 · 1200+ 标注点",
			"custom_下一步：接入公交地铁无障碍信息",
		],
		teamDescription:
			"寻找一位熟悉地图 SDK 的前端伙伴和一位熟悉PostGIS 的数据工程师，一起把无障碍覆盖度做到全城。",
		teamSkills: ["React", "地图 SDK", "PostGIS", "数据清洗"],
		teamSize: 2,
		contactInfo: "lin@example.com（备注：无障碍地图）",
		recruitmentTags: ["#招募前端", "#招募数据工程师"],
		screenshots: [
			"/images/events/ai00004.webp",
			"/images/events/ai00005.webp",
		],
		description:
			"## 无障碍地图\n\n众包标注无障碍设施：坡道、电梯、盲道。轮椅用户可以查路线、报问题。\n\n### 我们解决了什么\n\n- 轮椅用户出行前查不到「这条路有没有坡道」\n- 设施损坏（电梯故障）信息更新慢\n\n### 技术栈\n\n- 前端：React + 地图 SDK\n- 数据：社区众包 + 审核\n\n### 当前进度\n\n3 个城区 1200+ 标注点，周均新增 80 条。",
	},
	{
		id: "demo-prj-recipe",
		shortId: "recipe26",
		title: "社区菜谱交换",
		userId: "demo-user-chen",
		stage: "LAUNCH" as const,
		tagline: "把家里的拿手菜谱换成邻居的秘方",
		subtitle: "已接入 3 个小区 · 菜谱积分互换",
		featured: true,
		isComplete: true,
		completionScore: 74,
		screenshots: ["/images/events/ai00006.webp"],
		description:
			"## 社区菜谱交换\n\n上传菜谱获得积分，用积分换别人的秘方。已接入 3 个小区。",
	},
	{
		id: "demo-prj-market",
		shortId: "market26",
		title: "旧物改造市集",
		userId: "demo-user-zhou",
		stage: "IDEA_VALIDATION" as const,
		tagline: "旧家具改造作品的城市市集与 swap 活动",
		subtitle: "已完成 2 场快闪试点 · 招募正式主理人",
		isRecruiting: true,
		isComplete: true,
		completionScore: 40,
		milestones: [
			"custom_想法验证中：已完成 2 场小型快闪",
			"custom_意向摊主登记 40+",
		],
		recruitmentTags: ["#招募主理人", "#招募场地伙伴"],
		teamDescription:
			"需要一个能跑通「征集-筛选-市集-捐赠」全流程的主理人，以及有场地资源的伙伴。",
		teamSkills: ["活动策划", "社区运营"],
		teamSize: 3,
		contactInfo: "zhou@example.com（微信同号）",
		screenshots: ["/images/events/ai00007.webp"],
		description:
			"## 旧物改造市集\n\n征集改造达人，办一场线下 swap 市集，剩余物品捐赠。",
	},
	{
		id: "demo-prj-books",
		shortId: "bookswap",
		title: "校园二手书漂流",
		userId: "demo-user-wang",
		stage: "GROWTH" as const,
		tagline: "教材循环利用的校内漂流平台",
		subtitle: "2 所高校 · 12 个漂流点 · 累计流转 3000+ 册",
		isComplete: true,
		completionScore: 66,
		milestones: [
			"custom_MVP 上线：扫码登记 + 书架地图",
			"custom_覆盖 2 所高校 · 12 个漂流点",
			"custom_累计流转 3000+ 册",
		],
		githubUrl: "https://github.com/z-h-ai/community",
		screenshots: ["/images/events/ai00008.webp"],
		description:
			"## 校园二手书漂流\n\n扫码登记、书架漂流、到期回收。已在 2 所高校运行。",
	},
	{
		id: "demo-prj-pet",
		shortId: "petsit26",
		title: "宠物寄养互助网",
		userId: "demo-user-zhao",
		stage: "IDEA_VALIDATION" as const,
		tagline: "出差期间邻里互帮照看宠物的匹配网络",
		subtitle: "信用积分制 · 问卷验证完成 · 寻找产品伙伴",
		isRecruiting: true,
		isComplete: true,
		completionScore: 35,
		milestones: ["custom_想法验证中：问卷回收 180 份"],
		recruitmentTags: ["#招募产品伙伴"],
		teamDescription:
			"想找一位愿意从 0 到 1 做信用积分体系的产品伙伴，最好自己也养宠物。",
		teamSkills: ["产品设计", "用户调研"],
		teamSize: 1,
		contactInfo: "zhao@example.com",
		screenshots: ["/images/events/ai00009.webp"],
		description:
			"## 宠物寄养互助网\n\n信用积分制：你帮我看猫，我帮你遛狗。",
	},
	{
		id: "demo-prj-dialect",
		shortId: "dialect1",
		title: "方言保护计划",
		userId: "demo-user-wu",
		stage: "DEVELOPMENT" as const,
		tagline: "录制与归档正在消失的城市方言",
		subtitle: "60 段方言录音入库 · 方言地图原型上线",
		isComplete: true,
		completionScore: 58,
		milestones: [
			"custom_录制规范 v1 定稿",
			"custom_首批 60 段方言录音入库",
			"custom_方言地图原型上线",
		],
		githubUrl: "https://github.com/z-h-ai/community",
		screenshots: ["/images/events/ai00010.webp"],
		description:
			"## 方言保护计划\n\n录音采集 + 语音档案库 + 方言地图。欢迎方言志愿者加入。",
	},
	{
		id: "demo-prj-template",
		shortId: "evtmpl26",
		title: "开源活动模板库",
		userId: "demo-user-lin",
		stage: "COMPLETED" as const,
		tagline: "办活动可复用的开源物料与流程模板",
		subtitle: "20 套模板 · MIT 协议 · 已被 6 场活动复用",
		featured: true,
		isComplete: true,
		completionScore: 90,
		milestones: [
			"custom_20 套模板全部上线",
			"custom_以 MIT 协议开源",
			"custom_被 6 场社区活动复用",
		],
		githubUrl: "https://github.com/z-h-ai/community",
		screenshots: ["/images/events/ai00011.webp"],
		description:
			"## 开源活动模板库\n\n从招募帖到复盘报告的 20 套模板，MIT 协议。",
	},
];

const POSTS = [
	{
		id: "demo-post-01",
		daysAgo: 2,
		userId: "demo-user-lin",
		channel: "SHOWCASE" as const,
		title: "无障碍地图新版上线",
		linkedProjectId: "demo-prj-map",
		linkedEventId: "demo-ev-lab",
		content:
			"无障碍地图 v0.3 上线：\n\n- 新增电梯故障上报\n- 路线避让楼梯开关\n- 3 个新城区数据\n\n欢迎试用反馈。",
		likeCount: 18,
		viewCount: 240,
	},
	{
		id: "demo-post-02",
		daysAgo: 4,
		userId: "demo-user-chen",
		channel: "LEARNING" as const,
		title: "React Server Components 踩坑笔记",
		content:
			"最近把社区站迁到 RSC，记录三个坑：\n\n1. reset() 只重渲染缓存子树\n2. 缓存错误 payload 要 transition 归零后再清\n3. 中间件放 src/ 下不生效\n\n细节展开见正文……",
		likeCount: 24,
		viewCount: 310,
	},
	{
		id: "demo-post-03",
		daysAgo: 6,
		userId: "demo-user-zhou",
		channel: "TEAM_UP" as const,
		title: "找 1-2 位前端一起做旧物改造市集",
		linkedProjectId: "demo-prj-market",
		content:
			"需要会 Next.js 和地图组件的同学，做市集摊位地图与报名页。每周线上 sync 一次，作品署名共享。",
		likeCount: 9,
		viewCount: 120,
	},
	{
		id: "demo-post-04",
		daysAgo: 7,
		userId: "demo-user-admin",
		channel: "ANNOUNCEMENT" as const,
		title: "城市开源共创日开始报名",
		linkedEventId: "demo-ev-lab",
		content:
			"共创日定在高新区花火社区空间，一天 hackathon，餐饮与导师全包。\n\n名额 60 人，报名从速。",
		pinned: true,
		likeCount: 32,
		viewCount: 520,
	},
	{
		id: "demo-post-05",
		daysAgo: 9,
		userId: "demo-user-wu",
		channel: "SHOWCASE" as const,
		title: "方言保护计划：已采集 200 条语音",
		linkedProjectId: "demo-prj-dialect",
		content:
			"两周内采集了 200 条方言语音，覆盖 6 个区县。接下来做语音档案库的检索。",
		likeCount: 15,
		viewCount: 180,
	},
	{
		id: "demo-post-06",
		daysAgo: 12,
		userId: "demo-user-zheng",
		channel: "LEARNING" as const,
		title: "Postgres 18 的异步 IO 实测",
		content:
			"升级 PG 18 后跑了一次压测，批量读场景提升明显，整理了配置清单和注意事项。",
		likeCount: 11,
		viewCount: 150,
	},
	{
		id: "demo-post-07",
		daysAgo: 14,
		userId: "demo-user-wang",
		channel: "CHAT" as const,
		title: "第一次参加共创日，需要准备什么？",
		linkedEventId: "demo-ev-lab",
		content:
			"学生党第一次参加 hackathon，求前辈指点：需要提前组队吗？现场有插座吗？",
		likeCount: 6,
		viewCount: 90,
	},
	{
		id: "demo-post-08",
		daysAgo: 17,
		userId: "demo-user-zhao",
		channel: "SHOWCASE" as const,
		title: "宠物寄养互助网原型视频",
		linkedProjectId: "demo-prj-pet",
		content:
			"花了周末做了交互原型视频，匹配逻辑是信用积分 + 距离加权。欢迎拍砖。",
		likeCount: 13,
		viewCount: 160,
	},
	{
		id: "demo-post-09",
		daysAgo: 20,
		userId: "demo-user-chen",
		channel: "SHOWCASE" as const,
		title: "菜谱交换接入第 3 个小区",
		linkedProjectId: "demo-prj-recipe",
		content:
			"通过物业合作接入了第 3 个小区，周活跃 240 人。菜谱换积分的机制跑通了。",
		likeCount: 20,
		viewCount: 260,
	},
	{
		id: "demo-post-10",
		daysAgo: 24,
		userId: "demo-user-zhou",
		channel: "LEARNING" as const,
		title: "活动海报的配色速查表",
		content:
			"整理了一份社区活动海报配色速查（橙主色 #d97757 + 墨黑 + 纸白），附 Figma 模板链接。",
		likeCount: 17,
		viewCount: 210,
	},
	{
		id: "demo-post-11",
		daysAgo: 26,
		userId: "demo-user-lin",
		channel: "TEAM_UP" as const,
		title: "共创日缺 2 位后端队友",
		linkedEventId: "demo-ev-lab",
		linkedProjectId: "demo-prj-map",
		content: "无障碍地图队伍还差 2 位后端，方向是地理数据清洗与路线服务。",
		likeCount: 8,
		viewCount: 110,
	},
	{
		id: "demo-post-12",
		daysAgo: 28,
		userId: "demo-user-wu",
		channel: "ANNOUNCEMENT" as const,
		title: "社区专栏征稿：你与开源的故事",
		content:
			"月度专栏征稿，主题「你与开源的故事」，入选稿有 CP 奖励与周边。",
		likeCount: 10,
		viewCount: 140,
	},
];

const TASKS = [
	{
		id: "demo-task-01",
		title: "共创日现场志愿者（签到组）",
		description: "负责签到台与物料发放，9:00-12:00 一个班次。",
		category: "COMMUNITY_SERVICE" as const,
		cpReward: 30,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-admin",
		priority: "HIGH" as const,
		featured: true,
	},
	{
		id: "demo-task-02",
		title: "撰写共创日预热推文",
		description: "800 字左右，配 2 张图，发布在社区专栏。",
		category: "CONTENT_CREATION" as const,
		cpReward: 25,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-wu",
	},
	{
		id: "demo-task-03",
		title: "无障碍地图数据标注（高新区）",
		description: "标注 100 条无障碍点位，附照片与说明。",
		category: "PRODUCT_TECH" as const,
		cpReward: 40,
		status: "CLAIMED" as const,
		publisherId: "demo-user-lin",
		assigneeId: "demo-user-wang",
	},
	{
		id: "demo-task-04",
		title: "社群周报编辑（第 12 期）",
		description: "汇总本周动态与精选作品，模板已有。",
		category: "CONTENT_CREATION" as const,
		cpReward: 20,
		status: "COMPLETED" as const,
		publisherId: "demo-user-admin",
		assigneeId: "demo-user-wu",
	},
	{
		id: "demo-task-05",
		title: "线下市集场地踩点",
		description: "考察 2 个候选场地并输出对比结论。",
		category: "OPERATION_PROMOTION" as const,
		cpReward: 25,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-zhou",
	},
	{
		id: "demo-task-06",
		title: "开源模板库补 5 套流程模板",
		description: "从招募到复盘，每套含文档与检查清单。",
		category: "PRODUCT_TECH" as const,
		cpReward: 50,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-lin",
		featured: true,
	},
	{
		id: "demo-task-07",
		title: "宠物寄养互助网用户访谈 x5",
		description: "访谈 5 位养宠用户，输出需求摘要。",
		category: "COMMUNITY_SERVICE" as const,
		cpReward: 35,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-zhao",
	},
	{
		id: "demo-task-08",
		title: "设计共创日志愿者徽章",
		description: "配套勋章设计，含佩戴版与数字版。",
		category: "OTHER" as const,
		cpReward: 30,
		status: "CLAIMED" as const,
		publisherId: "demo-user-admin",
		assigneeId: "demo-user-zhou",
	},
	{
		id: "demo-task-09",
		title: "整理社区图库素材包",
		description: "归类历届活动照片并打标签。",
		category: "OPERATION_PROMOTION" as const,
		cpReward: 20,
		status: "COMPLETED" as const,
		publisherId: "demo-user-zhou",
		assigneeId: "demo-user-chen",
	},
	{
		id: "demo-task-10",
		title: "方言语料校对（第一批）",
		description: "校对 50 条转写文本，标记方言词。",
		category: "PRODUCT_TECH" as const,
		cpReward: 45,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-wu",
	},
	{
		id: "demo-task-11",
		title: "二手书漂流点巡查（本周）",
		description: "巡查 4 个书架并补充登记表。",
		category: "COMMUNITY_SERVICE" as const,
		cpReward: 15,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-wang",
	},
	{
		id: "demo-task-12",
		title: "技术分享会讲师征集",
		description: "邀请 2 位讲师排期 6 月分享。",
		category: "OPERATION_PROMOTION" as const,
		cpReward: 35,
		status: "PUBLISHED" as const,
		publisherId: "demo-user-zheng",
		priority: "HIGH" as const,
	},
];

// 贡献记录：与 user.cpValue 合计一致，让排行榜有真实分层
const CONTRIBUTIONS = [
	{
		id: "demo-con-01",
		userId: "demo-user-lin",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「无障碍地图」",
		cpValue: 60,
	},
	{
		id: "demo-con-02",
		userId: "demo-user-lin",
		type: "EVENT_ORGANIZATION" as const,
		category: "活动",
		description: "组织 AI 应用工作坊",
		cpValue: 80,
	},
	{
		id: "demo-con-03",
		userId: "demo-user-lin",
		type: "CONTENT_CREATION" as const,
		category: "内容",
		description: "发布无障碍地图 v0.3 更新",
		cpValue: 50,
	},
	{
		id: "demo-con-04",
		userId: "demo-user-lin",
		type: "VOLUNTEER_SERVICE" as const,
		category: "志愿",
		description: "开源之夏分享会志愿者",
		cpValue: 40,
	},
	{
		id: "demo-con-05",
		userId: "demo-user-lin",
		type: "OTHER" as const,
		category: "作品",
		description: "开源活动模板库维护",
		cpValue: 35,
	},
	{
		id: "demo-con-06",
		userId: "demo-user-chen",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「社区菜谱交换」",
		cpValue: 60,
	},
	{
		id: "demo-con-07",
		userId: "demo-user-chen",
		type: "COMMUNITY_SERVICE" as const,
		category: "任务",
		description: "完成图库素材包整理",
		cpValue: 50,
	},
	{
		id: "demo-con-08",
		userId: "demo-user-chen",
		type: "CONTENT_CREATION" as const,
		category: "内容",
		description: "RSC 踩坑笔记",
		cpValue: 40,
	},
	{
		id: "demo-con-09",
		userId: "demo-user-chen",
		type: "EVENT_CHECKIN" as const,
		category: "活动",
		description: "开源之夏分享会签到",
		cpValue: 20,
	},
	{
		id: "demo-con-10",
		userId: "demo-user-chen",
		type: "COMMENT_CREATION" as const,
		category: "社区",
		description: "评论互助",
		cpValue: 40,
	},
	{
		id: "demo-con-11",
		userId: "demo-user-admin",
		type: "EVENT_ORGANIZATION" as const,
		category: "活动",
		description: "主办城市开源共创日",
		cpValue: 100,
	},
	{
		id: "demo-con-12",
		userId: "demo-user-admin",
		type: "COMMUNITY_BUILDING" as const,
		category: "社区",
		description: "社区日常运营",
		cpValue: 90,
	},
	{
		id: "demo-con-13",
		userId: "demo-user-admin",
		type: "OTHER" as const,
		category: "内容",
		description: "共创日开始报名公告",
		cpValue: 50,
	},
	{
		id: "demo-con-14",
		userId: "demo-user-admin",
		type: "RESOURCE_INTRODUCTION" as const,
		category: "资源",
		description: "引入社区空间场地资源",
		cpValue: 80,
	},
	{
		id: "demo-con-15",
		userId: "demo-user-zhao",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「宠物寄养互助网」",
		cpValue: 60,
	},
	{
		id: "demo-con-16",
		userId: "demo-user-zhao",
		type: "PROJECT_UPDATE" as const,
		category: "作品",
		description: "发布原型视频",
		cpValue: 40,
	},
	{
		id: "demo-con-17",
		userId: "demo-user-zhao",
		type: "OTHER" as const,
		category: "任务",
		description: "参与用户访谈任务",
		cpValue: 40,
	},
	{
		id: "demo-con-18",
		userId: "demo-user-zhao",
		type: "COMMENT_CREATION" as const,
		category: "社区",
		description: "评论互助",
		cpValue: 40,
	},
	{
		id: "demo-con-19",
		userId: "demo-user-zhou",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「旧物改造市集」",
		cpValue: 60,
	},
	{
		id: "demo-con-20",
		userId: "demo-user-zhou",
		type: "COMMUNITY_SERVICE" as const,
		category: "任务",
		description: "志愿者徽章设计",
		cpValue: 50,
	},
	{
		id: "demo-con-21",
		userId: "demo-user-zhou",
		type: "CONTENT_CREATION" as const,
		category: "内容",
		description: "海报配色速查表",
		cpValue: 40,
	},
	{
		id: "demo-con-22",
		userId: "demo-user-wu",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「方言保护计划」",
		cpValue: 60,
	},
	{
		id: "demo-con-23",
		userId: "demo-user-wu",
		type: "CONTENT_CREATION" as const,
		category: "内容",
		description: "社区专栏撰稿",
		cpValue: 70,
	},
	{
		id: "demo-con-24",
		userId: "demo-user-zheng",
		type: "OTHER" as const,
		category: "社区",
		description: "技术答疑与评审",
		cpValue: 60,
	},
	{
		id: "demo-con-25",
		userId: "demo-user-zheng",
		type: "EVENT_ORGANIZATION" as const,
		category: "活动",
		description: "组织开源之夏分享会",
		cpValue: 50,
	},
	{
		id: "demo-con-26",
		userId: "demo-user-wang",
		type: "COMMUNITY_SERVICE" as const,
		category: "任务",
		description: "地图数据标注",
		cpValue: 45,
	},
	{
		id: "demo-con-27",
		userId: "demo-user-wang",
		type: "PROJECT_CREATION" as const,
		category: "作品",
		description: "创建作品「校园二手书漂流」",
		cpValue: 40,
	},
];

async function main() {
	console.log("Starting demo data seeding...");
	await clean();

	await db.user.createMany({
		data: USERS.map((u) => ({
			id: u.id,
			name: u.name,
			// username + profilePublic 让 /u/{username} 公开名片页有真实落点（否则活动组织者/作品作者链接 404）
			username: u.username,
			profilePublic: true,
			email: u.email,
			emailVerified: true,
			image: u.image,
			bio: u.bio,
			createdAt: ago(90),
			updatedAt: ago(1),
			cpValue: u.cpValue,
			onboardingComplete: true,
		})),
	});

	await db.organization.createMany({
		data: ORGS.map((o) => ({
			id: o.id,
			name: o.name,
			slug: o.slug,
			description: o.description,
			createdAt: ago(85),
			isPublic: true,
		})),
	});

	await db.member.createMany({
		data: MEMBERS.map((m) => ({ ...m, createdAt: ago(80) })),
	});

	await db.event.createMany({
		data: EVENTS.map((e) => ({
			...e,
			timezone: "Asia/Shanghai",
			viewCount: 120,
			createdAt: ago(30),
			updatedAt: ago(2),
		})),
	});

	await db.eventRegistration.createMany({
		data: REGISTRATIONS.map((r) => ({
			...r,
			registeredAt: ago(10),
		})),
	});

	await db.project.createMany({
		data: PROJECTS.map((p, i) => ({
			...p,
			viewCount: 50 + i * 13,
			likeCount: 12 + i * 3,
			order: i,
			createdAt: ago(45 - i * 3),
			updatedAt: ago(3),
		})),
	});

	await db.communityTask.createMany({
		data: TASKS.map((t, i) => ({
			...t,
			createdAt: ago(14 - i),
			updatedAt: ago(2),
		})),
	});

	await db.post.createMany({
		data: POSTS.map(({ daysAgo, ...p }) => ({
			...p,
			images: [],
			commentCount: 0,
			createdAt: ago(daysAgo),
			updatedAt: ago(daysAgo),
		})),
	});

	await db.contribution.createMany({
		data: CONTRIBUTIONS.map((c, i) => ({
			// 0-25 天内分布，保证总榜/月榜/周榜都非空
			...c,
			isAutomatic: false,
			status: "APPROVED" as const,
			createdAt: ago(i % 26),
			updatedAt: ago(i % 26),
		})),
	});

	// 点缀：作品点赞/收藏，让列表页互动数据非零
	await db.projectLike.create({
		data: {
			id: "demo-like-01",
			userId: "demo-user-wang",
			projectId: "demo-prj-map",
			createdAt: ago(5),
		},
	});
	await db.projectBookmark.create({
		data: {
			id: "demo-bm-01",
			userId: "demo-user-wang",
			projectId: "demo-prj-map",
			createdAt: ago(5),
		},
	});

	const [users, orgs, events, projects, posts, tasks, cons] =
		await Promise.all([
			db.user.count({ where: { id: { startsWith: "demo-" } } }),
			db.organization.count({ where: { id: { startsWith: "demo-" } } }),
			db.event.count({ where: { id: { startsWith: "demo-" } } }),
			db.project.count({ where: { id: { startsWith: "demo-" } } }),
			db.post.count({ where: { id: { startsWith: "demo-" } } }),
			db.communityTask.count({ where: { id: { startsWith: "demo-" } } }),
			db.contribution.count({ where: { id: { startsWith: "demo-" } } }),
		]);
	console.log(
		`✅ demo data: users=${users} orgs=${orgs} events=${events} projects=${projects} posts=${posts} tasks=${tasks} contributions=${cons}`,
	);
	console.log("Demo data seeding completed!");
}

main()
	.catch((e) => {
		console.error("Demo seeding failed:", e);
		process.exit(1);
	})
	.finally(async () => {
		await db.$disconnect();
	});
