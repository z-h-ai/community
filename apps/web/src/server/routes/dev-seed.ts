/**
 * Dev-only 造数大本营（`/api/dev-seed`）· T-ADMIN-V32-03 / AD-4
 *
 * 挂载在 `server/app.ts` 的「无认证组」（dev-auth 同一段）。整组 devOnly 守卫：
 * NODE_ENV === "production" 时一律 404，生产环境不可达（同 dev-auth.ts 的 devOnly、
 * ai-mock.ts 的 isAIMockEnabled 注释风格）。
 *
 * 一键生成本地演示/联调数据，全部带 `v32-admin-` 前缀，重跑幂等（存在即跳过，不堆叠）：
 * - admin fixture：v32-admin-admin@example.com / operation_admin，供 super-admin 接口复用
 * - super_admin fixture（AD-04 / 票C）：v32-admin-super@example.com / super_admin，
 *   供 /api/admin/organizations/applications 平台级组织申请审批链路复用
 *   （MANAGE_ORGANIZATIONS 仅 super_admin 持有）；同样必须建 credential account 行
 *   （票 B 实证：缺 credential 行的成员 401 登不进），密码走 better-auth hashPassword
 * - demo 成员 4 个：membershipLevel MEMBER，cpValue 50/100/150/200
 * - 任务 9 条：覆盖 PUBLISHED/CLAIMED/SUBMITTED/COMPLETED，全部带 cpReward
 * - 贡献 14 条：12 条覆盖 12 种 ContributionType（status APPROVED，金额口径用 cpValue，
 *   票面所写 rewardAmount 在代码中不存在，CommunityTask 金额字段是 cpReward）
 *   + 2 条 status PENDING（v32-admin-贡献-13/14，AD-02 补），供 /admin/contributions
 *   审批链路测试（PENDING 是 ContributionStatus 合法值，Contribution.status 默认 APPROVED）
 * - 组织 1 个：v32-admin-org-01（slug 同名），AD-04 平台级申请审批用
 * - 组织申请 2 条：PENDING OrganizationApplication，申请人挂成员 01/02，
 *   供 /admin/applications 平台审批链路测试（@@unique([organizationId,userId,status])，
 *   幂等按 (organizationId, userId) 组织内已存在任意状态申请即跳过——已审成
 *   APPROVED/REJECTED 的基线不会重置回 PENDING）
 * - 徽章 5 种：BadgeRarity 五档各一，UserBadge 挂到 demo 成员
 *
 * 返回 `{ created, skipped, totals }`：重跑时 created 应全 0、skipped 等于全量。
 */

import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";
import {
	BadgeRarity,
	ContributionStatus,
	ContributionType,
	MembershipLevel,
	TaskCategory,
	TaskPriority,
	TaskStatus,
} from "@prisma/client";
import { Hono } from "hono";

/** 所有种子数据的统一前缀（幂等识别 + totals 统计依据） */
const PREFIX = "v32-admin-";

const ADMIN_EMAIL = "v32-admin-admin@example.com";
const ADMIN_PASSWORD = "Test-v32-Admin-Pass";
const ADMIN_USER_ID = "v32-admin-user-admin";
const ADMIN_ACCOUNT_ID = "v32-admin-account-admin";
const ADMIN_NAME = "v32-admin Admin";
const ADMIN_ROLE = "operation_admin";

// AD-04（票C）：super_admin 受控测试 fixture（MANAGE_ORGANIZATIONS 仅此角色持有）
const SUPER_EMAIL = "v32-admin-super@example.com";
const SUPER_PASSWORD = "Test-v32-Super-Pass";
const SUPER_USER_ID = "v32-admin-user-super";
const SUPER_ACCOUNT_ID = "v32-admin-account-super";
const SUPER_NAME = "v32-admin Super";
const SUPER_ROLE = "super_admin";

interface MemberSeed {
	userId: string;
	email: string;
	name: string;
	cpValue: number;
}

const MEMBER_SEEDS: MemberSeed[] = [
	{
		userId: "v32-admin-user-member-1",
		email: "v32-admin-member-1@example.com",
		name: "v32-admin-成员-01",
		cpValue: 50,
	},
	{
		userId: "v32-admin-user-member-2",
		email: "v32-admin-member-2@example.com",
		name: "v32-admin-成员-02",
		cpValue: 100,
	},
	{
		userId: "v32-admin-user-member-3",
		email: "v32-admin-member-3@example.com",
		name: "v32-admin-成员-03",
		cpValue: 150,
	},
	{
		userId: "v32-admin-user-member-4",
		email: "v32-admin-member-4@example.com",
		name: "v32-admin-成员-04",
		cpValue: 200,
	},
];

const DAY_MS = 24 * 60 * 60 * 1000;
/** 正数 = 未来截止，负数 = 已过期（用于覆盖 deadline 两种形态） */
const deadlineFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

interface TaskSeed {
	title: string;
	description: string;
	category: TaskCategory;
	priority: TaskPriority;
	cpReward: number;
	status: TaskStatus;
	deadlineInDays: number;
	/** 1-4 → demo 成员（PUBLISHED 任务不挂 assignee） */
	assigneeIndex?: number;
	submissionNote?: string;
	evidenceUrl?: string;
	/** COMPLETED 任务补 admin 审核痕迹 */
	reviewed?: boolean;
}

// 状态分布：PUBLISHED 3 / CLAIMED 2 / SUBMITTED 2 / COMPLETED 2 = 9 条
const TASK_SEEDS: TaskSeed[] = [
	{
		title: "v32-admin-任务-01 整理社区花园",
		description:
			"v32-admin 演示数据：周末整理社区花园，清理杂草、补种花苗并拍照留档。",
		category: TaskCategory.COMMUNITY_SERVICE,
		priority: TaskPriority.HIGH,
		cpReward: 50,
		status: TaskStatus.PUBLISHED,
		deadlineInDays: 14,
	},
	{
		title: "v32-admin-任务-02 撰写社区月报",
		description:
			"v32-admin 演示数据：汇总本月活动、作品与志愿者动态，产出社区月报初稿。",
		category: TaskCategory.CONTENT_CREATION,
		priority: TaskPriority.NORMAL,
		cpReward: 100,
		status: TaskStatus.PUBLISHED,
		deadlineInDays: 21,
	},
	{
		title: "v32-admin-任务-03 修复活动报名页样式",
		description:
			"v32-admin 演示数据：活动报名页在移动端样式错位，需要定位并修复。",
		category: TaskCategory.PRODUCT_TECH,
		priority: TaskPriority.URGENT,
		cpReward: 500,
		status: TaskStatus.PUBLISHED,
		deadlineInDays: 7,
	},
	{
		title: "v32-admin-任务-04 运营推广志愿者招募",
		description:
			"v32-admin 演示数据：在新媒体渠道发布志愿者招募文案并跟进报名转化。",
		category: TaskCategory.OPERATION_PROMOTION,
		priority: TaskPriority.NORMAL,
		cpReward: 200,
		status: TaskStatus.CLAIMED,
		deadlineInDays: 10,
		assigneeIndex: 1,
	},
	{
		title: "v32-admin-任务-05 拍摄社区活动照片",
		description:
			"v32-admin 演示数据：跟拍本月社区活动，产出可公开使用的照片素材包。",
		category: TaskCategory.OTHER,
		priority: TaskPriority.LOW,
		cpReward: 50,
		status: TaskStatus.CLAIMED,
		deadlineInDays: 12,
		assigneeIndex: 2,
	},
	{
		title: "v32-admin-任务-06 整理志愿者手册",
		description:
			"v32-admin 演示数据：把志愿者制度、流程与常见问答整理成一份手册草稿。",
		category: TaskCategory.CONTENT_CREATION,
		priority: TaskPriority.HIGH,
		cpReward: 150,
		status: TaskStatus.SUBMITTED,
		deadlineInDays: -3,
		assigneeIndex: 3,
		submissionNote: "v32-admin 演示数据：手册草稿已完成，请审核。",
		evidenceUrl: "https://example.com/v32-admin/evidence/task-06",
	},
	{
		title: "v32-admin-任务-07 组织线上分享会",
		description:
			"v32-admin 演示数据：策划并主持一场线上分享会，覆盖选题、邀约与复盘。",
		category: TaskCategory.COMMUNITY_SERVICE,
		priority: TaskPriority.NORMAL,
		cpReward: 300,
		status: TaskStatus.SUBMITTED,
		deadlineInDays: -5,
		assigneeIndex: 4,
		submissionNote:
			"v32-admin 演示数据：分享会已结束，回放与纪要见证据链接。",
		evidenceUrl: "https://example.com/v32-admin/evidence/task-07",
	},
	{
		title: "v32-admin-任务-08 维护社区知识库",
		description:
			"v32-admin 演示数据：按月巡检社区知识库条目，修复失效链接与过期说明。",
		category: TaskCategory.PRODUCT_TECH,
		priority: TaskPriority.NORMAL,
		cpReward: 100,
		status: TaskStatus.COMPLETED,
		deadlineInDays: -10,
		assigneeIndex: 1,
		submissionNote:
			"v32-admin 演示数据：知识库巡检完成，共修复 12 处失效链接。",
		evidenceUrl: "https://example.com/v32-admin/evidence/task-08",
		reviewed: true,
	},
	{
		title: "v32-admin-任务-09 月度社区清洁日",
		description:
			"v32-admin 演示数据：组织月度清洁日，负责分区、物料与志愿者签到。",
		category: TaskCategory.COMMUNITY_SERVICE,
		priority: TaskPriority.HIGH,
		cpReward: 200,
		status: TaskStatus.COMPLETED,
		deadlineInDays: -8,
		assigneeIndex: 2,
		submissionNote: "v32-admin 演示数据：清洁日顺利完成，签到表已归档。",
		evidenceUrl: "https://example.com/v32-admin/evidence/task-09",
		reviewed: true,
	},
];

interface ContributionSeed {
	description: string;
	type: ContributionType;
	category: string;
	cpValue: number;
	/** true = 自动记录（无审核人）；false = 手动申报，补 admin 审核痕迹 */
	isAutomatic: boolean;
	/** 缺省 APPROVED；显式 PENDING 的种子供审批链路测试（AD-02 补） */
	status?: ContributionStatus;
}

// 12 条覆盖 12 种 ContributionType（票面要求至少 6 种）+ 2 条 PENDING 供审批测试
const CONTRIBUTION_SEEDS: ContributionSeed[] = [
	{
		description: "v32-admin-贡献-01 共创日现场签到",
		type: ContributionType.EVENT_CHECKIN,
		category: "活动",
		cpValue: 20,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-02 活动反馈问卷填写",
		type: ContributionType.EVENT_FEEDBACK,
		category: "活动",
		cpValue: 15,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-03 协办社区共创日",
		type: ContributionType.EVENT_ORGANIZATION,
		category: "活动",
		cpValue: 100,
		isAutomatic: false,
	},
	{
		description: "v32-admin-贡献-04 发布共享工具库作品",
		type: ContributionType.PROJECT_CREATION,
		category: "作品",
		cpValue: 80,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-05 更新作品使用文档",
		type: ContributionType.PROJECT_UPDATE,
		category: "作品",
		cpValue: 30,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-06 作品获社区点赞",
		type: ContributionType.PROJECT_LIKE,
		category: "作品",
		cpValue: 10,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-07 回复新人提问",
		type: ContributionType.COMMENT_CREATION,
		category: "内容",
		cpValue: 15,
		isAutomatic: true,
	},
	{
		description: "v32-admin-贡献-08 撰写志愿服务纪实",
		type: ContributionType.CONTENT_CREATION,
		category: "内容",
		cpValue: 60,
		isAutomatic: false,
	},
	{
		description: "v32-admin-贡献-09 参与社区清洁日服务",
		type: ContributionType.COMMUNITY_SERVICE,
		category: "社区服务",
		cpValue: 40,
		isAutomatic: false,
	},
	{
		description: "v32-admin-贡献-10 图书角志愿值班",
		type: ContributionType.VOLUNTEER_SERVICE,
		category: "志愿服务",
		cpValue: 50,
		isAutomatic: false,
	},
	{
		description: "v32-admin-贡献-11 引入公益场地资源",
		type: ContributionType.RESOURCE_INTRODUCTION,
		category: "资源",
		cpValue: 70,
		isAutomatic: false,
	},
	{
		description: "v32-admin-贡献-12 组织新人破冰活动",
		type: ContributionType.COMMUNITY_BUILDING,
		category: "社区建设",
		cpValue: 90,
		isAutomatic: false,
	},
	{
		// AD-02：PENDING 种子，供 /admin/contributions 审批链路测试（审批后为终态，
		// 幂等语义按 description 精确匹配跳过，不会重置回 PENDING）
		description:
			"v32-admin-贡献-13 待审批：社区图书角捐书申报（审批链路测试用）",
		type: ContributionType.OTHER,
		category: "手动申报",
		cpValue: 25,
		isAutomatic: false,
		status: ContributionStatus.PENDING,
	},
	{
		description:
			"v32-admin-贡献-14 待审批：新人引导志愿服务补录（审批链路测试用）",
		type: ContributionType.VOLUNTEER_SERVICE,
		category: "志愿服务",
		cpValue: 35,
		isAutomatic: false,
		status: ContributionStatus.PENDING,
	},
];

interface BadgeSeed {
	name: string;
	description: string;
	color: string;
	rarity: BadgeRarity;
}

// AD-04（票C）：平台级组织申请审批用组织 + 2 条 PENDING 申请（申请人对齐成员 fixture）
const ORG_SEED = {
	id: "v32-admin-org-01",
	name: "v32-admin-组织-01 社区共建实验组",
	slug: "v32-admin-org-01",
	summary: "v32-admin 演示数据：平台级组织申请审批链路测试用组织。",
};

interface ApplicationSeed {
	/** 1-4 → demo 成员 */
	memberIndex: number;
	reason: string;
}

const APPLICATION_SEEDS: ApplicationSeed[] = [
	{
		memberIndex: 1,
		reason: "v32-admin 演示数据：成员 01 申请加入组织，待平台审批（审批链路测试用）。",
	},
	{
		memberIndex: 2,
		reason: "v32-admin 演示数据：成员 02 申请加入组织，待平台审批（审批链路测试用）。",
	},
];

// BadgeRarity 五档各一
const BADGE_SEEDS: BadgeSeed[] = [
	{
		name: "v32-admin-徽章-见习志愿者",
		description: "v32-admin 演示数据：首次参与社区志愿服务即可获得。",
		color: "#9CA3AF",
		rarity: BadgeRarity.COMMON,
	},
	{
		name: "v32-admin-徽章-社区骨干",
		description: "v32-admin 演示数据：持续参与社区事务、可独当一面的骨干。",
		color: "#34D399",
		rarity: BadgeRarity.UNCOMMON,
	},
	{
		name: "v32-admin-徽章-贡献之星",
		description: "v32-admin 演示数据：贡献积分与记录在社区中名列前茅。",
		color: "#60A5FA",
		rarity: BadgeRarity.RARE,
	},
	{
		name: "v32-admin-徽章-社区守护者",
		description: "v32-admin 演示数据：长期守护社区秩序与氛围的核心成员。",
		color: "#A78BFA",
		rarity: BadgeRarity.EPIC,
	},
	{
		name: "v32-admin-徽章-传奇贡献者",
		description: "v32-admin 演示数据：为社区做出卓越且难以复刻的贡献。",
		color: "#F59E0B",
		rarity: BadgeRarity.LEGENDARY,
	},
];

/** dev-only 守卫：生产环境整组 404（同 dev-auth.ts 的 devOnly） */
const isDevSeedEnabled = (): boolean => process.env.NODE_ENV !== "production";

type SeedOutcome = "created" | "skipped";

interface SeedCounters {
	users: number;
	accounts: number;
	tasks: number;
	contributions: number;
	badges: number;
	userBadges: number;
	organizations: number;
	applications: number;
}

const newCounters = (): SeedCounters => ({
	users: 0,
	accounts: 0,
	tasks: 0,
	contributions: 0,
	badges: 0,
	userBadges: 0,
	organizations: 0,
	applications: 0,
});

const countOutcome = (
	counters: SeedCounters,
	key: keyof SeedCounters,
	outcome: SeedOutcome,
	skipped: SeedCounters,
) => {
	if (outcome === "created") {
		counters[key] += 1;
	} else {
		skipped[key] += 1;
	}
};

export const devSeedRouter = new Hono()
	// POST /dev-seed/s3-consumer - S3 mock（local driver）消费侧造数（dev-only，幂等）
	//
	// T-ADMIN-E2E-S3-01：后台无上传入口（调研确认），本域测 mock 形态 URL
	// （publicUrl = /api/uploads/file/<bucket>/<path> 相对路径）在后台列表/详情的
	// 回显。本端点只负责「建实体 + 绑 URL」：图片文件由调用方先走当前上传通道
	// 上传（登录态 POST /api/uploads/signed-upload-url 声明 purpose，服务端分配
	// key 并返回带令牌的 signedUrl，再 PUT 文件体到该地址），把返回的 publicUrl
	// 传进来，与上传 driver 解耦。
	//
	// 守卫：实体标识（email/slug/nickname/name）必须带 `v32s3-admin-` 前缀，
	// 防止误改非本票实体；重跑按 email / slug 幂等 upsert。
	.post("/s3-consumer", async (c) => {
		if (!isDevSeedEnabled()) {
			return c.notFound();
		}

		const body = await c.req.json().catch(() => null);
		if (!body || typeof body !== "object") {
			return c.json({ error: "invalid json body" }, 400);
		}

		const users = Array.isArray(body.users) ? body.users : [];
		const organizations = Array.isArray(body.organizations)
			? body.organizations
			: [];

		// 前缀守卫：所有标识字段必须落在 v32s3-admin- 命名空间内
		const PREFIX_S3 = "v32s3-admin-";
		const hasPrefix = (value: unknown): value is string =>
			typeof value === "string" && value.startsWith(PREFIX_S3);

		interface SeededEntity {
			id: string;
			key: string;
			imageField: string;
			imageUrl: string;
			outcome: SeedOutcome;
		}

		const seededUsers: SeededEntity[] = [];
		const seededOrganizations: SeededEntity[] = [];

		try {
			for (const item of users) {
				const email = item?.email;
				const nickname = item?.nickname;
				const imageUrl = item?.imageUrl;
				if (!hasPrefix(email) || !hasPrefix(nickname)) {
					return c.json(
						{
							error: `users[].email/nickname must start with ${PREFIX_S3}`,
						},
						400,
					);
				}
				if (typeof imageUrl !== "string" || !imageUrl.startsWith("/")) {
					return c.json(
						{ error: "users[].imageUrl must be a relative URL" },
						400,
					);
				}
				const existing = await db.user.findUnique({
					where: { email },
					select: { id: true, image: true },
				});
				if (existing) {
					await db.user.update({
						where: { id: existing.id },
						data: { name: nickname, image: imageUrl },
					});
					seededUsers.push({
						id: existing.id,
						key: email,
						imageField: "image",
						imageUrl,
						outcome: "skipped",
					});
					continue;
				}
				const createdUser = await db.user.create({
					data: {
						// id 从 email 确定性派生（跨请求重跑不同集合也不主键冲突）
						id: `v32s3-admin-user-${email
							.slice(PREFIX_S3.length)
							.replace(/[^a-zA-Z0-9-]/g, "-")}`,
						email,
						name: nickname,
						emailVerified: true,
						image: imageUrl,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				seededUsers.push({
					id: createdUser.id,
					key: email,
					imageField: "image",
					imageUrl,
					outcome: "created",
				});
			}

			for (const item of organizations) {
				const slug = item?.slug;
				const name = item?.name;
				const logoUrl = item?.logoUrl;
				if (!hasPrefix(slug) || !hasPrefix(name)) {
					return c.json(
						{
							error: `organizations[].slug/name must start with ${PREFIX_S3}`,
						},
						400,
					);
				}
				if (typeof logoUrl !== "string" || !logoUrl.startsWith("/")) {
					return c.json(
						{
							error: "organizations[].logoUrl must be a relative URL",
						},
						400,
					);
				}
				const existing = await db.organization.findUnique({
					where: { slug },
					select: { id: true },
				});
				if (existing) {
					await db.organization.update({
						where: { id: existing.id },
						data: { name, logo: logoUrl },
					});
					seededOrganizations.push({
						id: existing.id,
						key: slug,
						imageField: "logo",
						imageUrl: logoUrl,
						outcome: "skipped",
					});
					continue;
				}
				const createdOrg = await db.organization.create({
					data: {
						// id 从 slug 确定性派生（同上，防跨请求主键冲突）
						id: `v32s3-admin-org-${slug
							.slice(PREFIX_S3.length)
							.replace(/[^a-zA-Z0-9-]/g, "-")}`,
						name,
						slug,
						logo: logoUrl,
						createdAt: new Date(),
					},
				});
				seededOrganizations.push({
					id: createdOrg.id,
					key: slug,
					imageField: "logo",
					imageUrl: logoUrl,
					outcome: "created",
				});
			}

			logger.info(
				`[DEV_SEED_S3] users=${seededUsers.length} organizations=${seededOrganizations.length}`,
			);

			return c.json(
				{
					ok: true,
					note: "dev-only S3 mock 消费侧造数：实体已绑定 mock publicUrl（相对路径）",
					prefix: PREFIX_S3,
					users: seededUsers,
					organizations: seededOrganizations,
				},
				200,
				{ "Cache-Control": "no-store" },
			);
		} catch (error) {
			logger.error(`[DEV_SEED_S3] failed: ${String(error)}`);
			return c.json({ error: "dev-seed s3-consumer failed" }, 500);
		}
	})
	// POST /dev-seed - 一键造数（dev-only，重跑幂等）
	.post("/", async (c) => {
		if (!isDevSeedEnabled()) {
			return c.notFound();
		}

		const created = newCounters();
		const skipped: SeedCounters = newCounters();

		try {
			// 1. admin fixture（operation_admin，供 super-admin 接口联调复用）
			const existingAdmin = await db.user.findUnique({
				where: { email: ADMIN_EMAIL },
				select: { id: true },
			});
			if (existingAdmin) {
				skipped.users += 1;
			} else {
				await db.user.create({
					data: {
						id: ADMIN_USER_ID,
						name: ADMIN_NAME,
						email: ADMIN_EMAIL,
						emailVerified: true,
						role: ADMIN_ROLE,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				created.users += 1;
			}

			// credential account 行（better-auth 邮箱密码登录依赖，禁手搓 scrypt）
			const { hashPassword } = await import("better-auth/crypto");
			const passwordHash = await hashPassword(ADMIN_PASSWORD);
			const existingAccount = await db.account.findUnique({
				where: {
					accountId_providerId: {
						accountId: ADMIN_USER_ID,
						providerId: "credential",
					},
				},
				select: { id: true },
			});
			if (existingAccount) {
				await db.account.update({
					where: { id: existingAccount.id },
					data: { password: passwordHash },
				});
				skipped.accounts += 1;
			} else {
				await db.account.create({
					data: {
						id: ADMIN_ACCOUNT_ID,
						providerId: "credential",
						accountId: ADMIN_USER_ID,
						userId: ADMIN_USER_ID,
						password: passwordHash,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				created.accounts += 1;
			}

			// 1b. super_admin fixture（AD-04 / 票C）：写法与上方 admin fixture 完全一致
			//（user + credential account 两行都建——票 B 实证缺 credential 行 401 登不进）
			const existingSuper = await db.user.findUnique({
				where: { email: SUPER_EMAIL },
				select: { id: true },
			});
			if (existingSuper) {
				skipped.users += 1;
			} else {
				await db.user.create({
					data: {
						id: SUPER_USER_ID,
						name: SUPER_NAME,
						email: SUPER_EMAIL,
						emailVerified: true,
						role: SUPER_ROLE,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				created.users += 1;
			}

			const superPasswordHash = await hashPassword(SUPER_PASSWORD);
			const existingSuperAccount = await db.account.findUnique({
				where: {
					accountId_providerId: {
						accountId: SUPER_USER_ID,
						providerId: "credential",
					},
				},
				select: { id: true },
			});
			if (existingSuperAccount) {
				await db.account.update({
					where: { id: existingSuperAccount.id },
					data: { password: superPasswordHash },
				});
				skipped.accounts += 1;
			} else {
				await db.account.create({
					data: {
						id: SUPER_ACCOUNT_ID,
						providerId: "credential",
						accountId: SUPER_USER_ID,
						userId: SUPER_USER_ID,
						password: superPasswordHash,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				created.accounts += 1;
			}

			// 2. demo 成员 4 个（MEMBER + cpValue 50-200，按 email upsert）
			const members: { id: string }[] = [];
			for (const memberSeed of MEMBER_SEEDS) {
				const outcome = await upsertMember(memberSeed);
				countOutcome(created, "users", outcome, skipped);
				const member = await db.user.findUnique({
					where: { email: memberSeed.email },
					select: { id: true },
				});
				if (member) {
					members.push(member);
				}
			}

			// 3. 任务 9 条（按 title 精确匹配，存在即跳过）
			for (const taskSeed of TASK_SEEDS) {
				const existing = await db.communityTask.findFirst({
					where: { title: taskSeed.title },
					select: { id: true },
				});
				if (existing) {
					skipped.tasks += 1;
					continue;
				}
				const assignee =
					taskSeed.assigneeIndex !== undefined
						? members[taskSeed.assigneeIndex - 1]
						: undefined;
				const claimedAt =
					taskSeed.assigneeIndex !== undefined
						? deadlineFromNow(-1)
						: null;
				const submittedAt =
					taskSeed.status === TaskStatus.SUBMITTED ||
					taskSeed.status === TaskStatus.COMPLETED
						? deadlineFromNow(-2)
						: null;
				await db.communityTask.create({
					data: {
						title: taskSeed.title,
						description: taskSeed.description,
						category: taskSeed.category,
						priority: taskSeed.priority,
						cpReward: taskSeed.cpReward,
						status: taskSeed.status,
						deadline: deadlineFromNow(taskSeed.deadlineInDays),
						publisherId: ADMIN_USER_ID,
						assigneeId: assignee?.id ?? null,
						claimedAt,
						submittedAt,
						submissionNote: taskSeed.submissionNote ?? null,
						evidenceUrls: taskSeed.evidenceUrl
							? [taskSeed.evidenceUrl]
							: [],
						reviewedAt: taskSeed.reviewed
							? deadlineFromNow(-1)
							: null,
						reviewNote: taskSeed.reviewed
							? "v32-admin 演示数据：审核通过。"
							: null,
					},
				});
				created.tasks += 1;
			}

			// 4. 贡献 14 条（12 APPROVED + 2 PENDING 审批测试，按 description 精确匹配；
			// PENDING 种子不带审核痕迹——reviewedBy/reviewedAt/reviewNote 留空待审）
			for (const [
				index,
				contributionSeed,
			] of CONTRIBUTION_SEEDS.entries()) {
				const existing = await db.contribution.findFirst({
					where: { description: contributionSeed.description },
					select: { id: true },
				});
				if (existing) {
					skipped.contributions += 1;
					continue;
				}
				const member = members[index % members.length];
				if (!member) {
					continue;
				}
				const isPendingSeed =
					contributionSeed.status === ContributionStatus.PENDING;
				const hasReviewTrace =
					!isPendingSeed && !contributionSeed.isAutomatic;
				await db.contribution.create({
					data: {
						userId: member.id,
						type: contributionSeed.type,
						category: contributionSeed.category,
						description: contributionSeed.description,
						cpValue: contributionSeed.cpValue,
						isAutomatic: contributionSeed.isAutomatic,
						status: isPendingSeed
							? ContributionStatus.PENDING
							: "APPROVED",
						reviewedBy: hasReviewTrace ? ADMIN_USER_ID : null,
						reviewedAt: hasReviewTrace ? deadlineFromNow(-1) : null,
						reviewNote: hasReviewTrace
							? "v32-admin 演示数据：人工申报已审核通过。"
							: null,
					},
				});
				created.contributions += 1;
			}

			// 5. 徽章 5 种（BadgeRarity 五档各一，按 name 匹配；Badge.name 无唯一约束）
			const badges: { id: string }[] = [];
			for (const badgeSeed of BADGE_SEEDS) {
				const existing = await db.badge.findFirst({
					where: { name: badgeSeed.name },
					select: { id: true },
				});
				if (existing) {
					skipped.badges += 1;
					badges.push(existing);
					continue;
				}
				const badge = await db.badge.create({
					data: {
						name: badgeSeed.name,
						description: badgeSeed.description,
						color: badgeSeed.color,
						rarity: badgeSeed.rarity,
						isActive: true,
						isAutoAwarded: false,
					},
				});
				badges.push(badge);
				created.badges += 1;
			}

			// 6. UserBadge 挂 demo 成员（@@unique([userId, badgeId])，存在即跳过）
			for (const [index, badge] of badges.entries()) {
				const member = members[index % members.length];
				if (!member) {
					continue;
				}
				const existing = await db.userBadge.findFirst({
					where: { userId: member.id, badgeId: badge.id },
					select: { id: true },
				});
				if (existing) {
					skipped.userBadges += 1;
					continue;
				}
				await db.userBadge.create({
					data: {
						userId: member.id,
						badgeId: badge.id,
						awardedBy: ADMIN_USER_ID,
						reason: "v32-admin 演示数据：造数大本营自动颁发。",
					},
				});
				created.userBadges += 1;
			}

			// 7. 组织 1 个 + PENDING 申请 2 条（AD-04 / 票C，按 slug / (org,user) 幂等）
			const existingOrg = await db.organization.findUnique({
				where: { slug: ORG_SEED.slug },
				select: { id: true },
			});
			const org = existingOrg
				? existingOrg
				: await db.organization.create({
						data: {
							id: ORG_SEED.id,
							name: ORG_SEED.name,
							slug: ORG_SEED.slug,
							summary: ORG_SEED.summary,
							createdAt: new Date(),
						},
					});
			if (existingOrg) {
				skipped.organizations += 1;
			} else {
				created.organizations += 1;
			}

			for (const applicationSeed of APPLICATION_SEEDS) {
				const applicant = members[applicationSeed.memberIndex - 1];
				if (!applicant) {
					continue;
				}
				// 幂等键用 (organizationId, userId)：该组织下已存在任意状态申请
				//（含已被平台审批成 APPROVED/REJECTED 的基线）即跳过，不重置回 PENDING
				const existingApplication =
					await db.organizationApplication.findFirst({
						where: {
							organizationId: org.id,
							userId: applicant.id,
						},
						select: { id: true },
					});
				if (existingApplication) {
					skipped.applications += 1;
					continue;
				}
				await db.organizationApplication.create({
					data: {
						organizationId: org.id,
						userId: applicant.id,
						reason: applicationSeed.reason,
						status: "PENDING",
					},
				});
				created.applications += 1;
			}

			// totals：按前缀统计库内实际存在的种子数据（幂等断言依据）
			const [
				totalUsers,
				totalTasks,
				totalContributions,
				totalBadges,
				totalUserBadges,
				totalOrganizations,
				totalApplications,
			] = await Promise.all([
				db.user.count({ where: { email: { startsWith: PREFIX } } }),
				db.communityTask.count({
					where: { title: { startsWith: PREFIX } },
				}),
				db.contribution.count({
					where: { description: { startsWith: PREFIX } },
				}),
				db.badge.count({ where: { name: { startsWith: PREFIX } } }),
				db.userBadge.count({
					where: { badge: { name: { startsWith: PREFIX } } },
				}),
				db.organization.count({
					where: { slug: { startsWith: PREFIX } },
				}),
				db.organizationApplication.count({
					where: { organization: { slug: { startsWith: PREFIX } } },
				}),
			]);

			logger.info(
				`[DEV_SEED] created=${JSON.stringify(created)} skipped=${JSON.stringify(skipped)}`,
			);

			return c.json(
				{
					ok: true,
					note: "dev-only 造数大本营：重跑幂等，created 全 0 / skipped 等于全量即幂等通过",
					prefix: PREFIX,
					fixedAccounts: {
						admin: { email: ADMIN_EMAIL, role: ADMIN_ROLE },
						super: { email: SUPER_EMAIL, role: SUPER_ROLE },
						members: MEMBER_SEEDS.map((member) => member.email),
					},
					created,
					skipped,
					totals: {
						users: totalUsers,
						tasks: totalTasks,
						contributions: totalContributions,
						badges: totalBadges,
						userBadges: totalUserBadges,
						organizations: totalOrganizations,
						applications: totalApplications,
					},
				},
				200,
				{ "Cache-Control": "no-store" },
			);
		} catch (error) {
			logger.error(`[DEV_SEED] failed: ${String(error)}`);
			return c.json({ error: "dev-seed failed" }, 500);
		}
	});

/** demo 成员按 email upsert：已存在则对齐种子字段（不堆叠），返回幂等结果 */
async function upsertMember(memberSeed: MemberSeed): Promise<SeedOutcome> {
	const existing = await db.user.findUnique({
		where: { email: memberSeed.email },
		select: { id: true },
	});
	if (existing) {
		await db.user.update({
			where: { id: existing.id },
			data: {
				name: memberSeed.name,
				membershipLevel: MembershipLevel.MEMBER,
				cpValue: memberSeed.cpValue,
			},
		});
		return "skipped";
	}
	await db.user.create({
		data: {
			id: memberSeed.userId,
			name: memberSeed.name,
			email: memberSeed.email,
			emailVerified: true,
			membershipLevel: MembershipLevel.MEMBER,
			cpValue: memberSeed.cpValue,
			createdAt: new Date(),
			updatedAt: new Date(),
		},
	});
	return "created";
}
