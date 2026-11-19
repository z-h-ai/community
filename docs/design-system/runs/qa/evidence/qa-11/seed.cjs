/* QA-11 fixture seed · community_vis_qa11 */
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const T0 = new Date("2025-01-15T09:00:00Z");

async function main() {
	const now = new Date();

	// ===== 1) 用户 =====
	const users = {};
	const defs = [
		{
			key: "lin",
			name: "林川",
			email: "lin-qa11@example.test",
			username: "lin-qa11",
			level: "CORE",
			cp: 320,
		},
		{
			key: "he",
			name: "何雨",
			email: "he-qa11@example.test",
			username: "he-qa11",
			level: "MEMBER",
			cp: 140,
		},
		{
			key: "wu",
			name: "吴临",
			email: "wu-qa11@example.test",
			username: "wu-qa11",
			level: "NEWCOMER",
			cp: 30,
		},
		{
			key: "sun",
			name: "孙启",
			email: "sun-qa11@example.test",
			username: "sun-qa11",
			level: "ACTIVE",
			cp: 210,
		},
	];
	for (const d of defs) {
		const u = await prisma.user.upsert({
			where: { email: d.email },
			update: {
				name: d.name,
				username: d.username,
				emailVerified: true,
				onboardingComplete: true,
				membershipLevel: d.level,
				cpValue: d.cp,
				profilePublic: true,
				image: null,
				bio: `${d.name} 的 QA-11 fixture 简介`,
			},
			create: {
				id: `usr_qa11_${d.key}`,
				name: d.name,
				email: d.email,
				username: d.username,
				emailVerified: true,
				onboardingComplete: true,
				membershipLevel: d.level,
				cpValue: d.cp,
				profilePublic: true,
				createdAt: T0,
				updatedAt: now,
				image: null,
				bio: `${d.name} 的 QA-11 fixture 简介`,
			},
		});
		users[d.key] = u;
	}

	// ===== 2) 组织 + 成员（B16）=====
	const org = await prisma.organization.upsert({
		where: { slug: "qa11-huahuo" },
		update: {
			name: "花火共创社",
			isPublic: true,
			summary: "QA-11 验收样板组织",
			description: "花火共创社：QA-11 全站迁移验收样板",
		},
		create: {
			id: "org_qa11_huahuo",
			name: "花火共创社",
			slug: "qa11-huahuo",
			isPublic: true,
			summary: "QA-11 验收样板组织",
			description: "花火共创社：QA-11 全站迁移验收样板",
			tags: ["开源", "社区运营"],
			createdAt: T0,
		},
	});
	const memberDefs = [
		{ id: "mbr_qa11_lin", user: "lin", role: "owner" },
		{ id: "mbr_qa11_sun", user: "sun", role: "admin" },
		{ id: "mbr_qa11_he", user: "he", role: "member" },
		{ id: "mbr_qa11_wu", user: "wu", role: "member" },
	];
	for (const m of memberDefs) {
		await prisma.member.upsert({
			where: { id: m.id },
			update: { role: m.role },
			create: {
				id: m.id,
				organizationId: org.id,
				userId: users[m.user].id,
				role: m.role,
				createdAt: T0,
			},
		});
	}

	// ===== 3) 组织活动 ×3（B16 P055 活动管理图表）=====
	const eventDefs = [
		{
			id: "evt_qa11_01",
			title: "花火共创节 2026",
			status: "PUBLISHED",
			featured: true,
		},
		{
			id: "evt_qa11_02",
			title: "双周共创夜 · 12 月场",
			status: "PUBLISHED",
			featured: false,
		},
		{
			id: "evt_qa11_03",
			title: "新人入门工作坊",
			status: "DRAFT",
			featured: false,
		},
	];
	for (const e of eventDefs) {
		const exist = await prisma.event.findUnique({ where: { id: e.id } });
		if (exist) continue;
		await prisma.event.create({
			data: {
				id: e.id,
				shortId: e.id.replace("evt_qa11_", "qa11ev"),
				title: e.title,
				shortDescription: `${e.title}：QA-11 验收活动`,
				richContent: `<p>${e.title} 的详细说明（QA-11 fixture）</p>`,
				status: e.status,
				type: "MEETUP",
				organizationId: org.id,
				organizerId: users.lin.id,
				startTime: new Date("2026-12-01T02:00:00Z"),
				endTime: new Date("2026-12-01T06:00:00Z"),
				timezone: "Asia/Shanghai",
				isOnline: true,
				onlineUrl: "https://example.test/qa11-live",
				maxAttendees: 100,
				featured: e.featured,
				tags: ["qa11", "花火"],
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 4) 邮件活动 ×5（B16 P056 邮件）=====
	const campDefs = [
		["camp_qa11_01", "花火双周报第 12 期", "DRAFT", 0],
		["camp_qa11_02", "系统维护通知", "DRAFT", 0],
		["camp_qa11_03", "共创节早鸟招募", "SENDING", 4],
		["camp_qa11_04", "十月月报", "COMPLETED", 40],
		["camp_qa11_05", "旧版通讯（已取消）", "CANCELLED", 0],
	];
	for (const [id, title, status, sent] of campDefs) {
		const exist = await prisma.emailCampaign.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.emailCampaign.create({
			data: {
				id,
				title,
				description: `${title}（QA-11 fixture）`,
				type: "NEWSLETTER",
				scope: "ORGANIZATION",
				organizationId: org.id,
				createdBy: users.lin.id,
				templateId: "tpl_qa11_default",
				subject: `【花火】${title}`,
				content: "<p>QA-11 fixture 邮件正文</p>",
				status,
				audienceConfig: {},
				recipientCount: sent,
				sentCount: sent,
				deliveredCount: sent,
				openedCount: Math.floor(sent / 2),
				clickedCount: Math.floor(sent / 4),
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 5) 作品 ×3（B17）=====
	const projDefs = [
		{
			id: "prj_qa11_01",
			shortId: "qa11-spark",
			title: "花火组件工坊",
			featured: true,
			stage: "LAUNCH",
			pricing: "FREE",
			complete: true,
			recruiting: true,
			desc: "花火设计系统的组件工坊样板作品",
		},
		{
			id: "prj_qa11_02",
			shortId: "qa11-ember",
			title: "余烬数据看板",
			featured: false,
			stage: "DEVELOPMENT",
			pricing: "PAID",
			complete: true,
			recruiting: false,
			desc: "面向社区运营的轻量数据看板",
		},
		{
			id: "prj_qa11_03",
			shortId: "qa11-tinder",
			title: "引火文档助手",
			featured: false,
			stage: "IDEA_VALIDATION",
			pricing: "FREEMIUM",
			complete: false,
			recruiting: false,
			desc: "AI 辅助的社区文档整理工具（概念期）",
		},
	];
	for (const p of projDefs) {
		const data = {
			title: p.title,
			description: p.desc,
			tagline: p.desc.slice(0, 18),
			featured: p.featured,
			stage: p.stage,
			pricingType: p.pricing,
			isComplete: p.complete,
			isRecruiting: p.recruiting,
			projectTags: ["设计系统", "开源"],
			viewCount: 12,
			likeCount: 3,
			updatedAt: now,
		};
		const exist = await prisma.project.findUnique({ where: { id: p.id } });
		if (exist) {
			await prisma.project.update({ where: { id: p.id }, data });
		} else {
			await prisma.project.create({
				data: {
					id: p.id,
					shortId: p.shortId,
					userId: users.lin.id,
					order: 0,
					createdAt: T0,
					...data,
				},
			});
		}
	}

	// ===== 6) 任务 ×4（B18）=====
	const taskDefs = [
		[
			"tsk_qa11_01",
			"整理花火值表术语对照",
			"PUBLISHED",
			null,
			"CONTENT_CREATION",
			"NORMAL",
		],
		[
			"tsk_qa11_02",
			"双周报排版校对",
			"CLAIMED",
			users.he.id,
			"OPERATION_PROMOTION",
			"HIGH",
		],
		[
			"tsk_qa11_03",
			"组件库无障碍走查",
			"PUBLISHED",
			null,
			"PRODUCT_TECH",
			"URGENT",
		],
		[
			"tsk_qa11_04",
			"新人引导手册翻译",
			"COMPLETED",
			users.wu.id,
			"COMMUNITY_SERVICE",
			"LOW",
		],
	];
	for (const [id, title, status, assignee, category, priority] of taskDefs) {
		const exist = await prisma.communityTask.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.communityTask.create({
			data: {
				id,
				title,
				description: `${title}：QA-11 验收任务描述，包含足够长度的说明文本用于渲染断言。`,
				category,
				status,
				cpReward: 20,
				publisherId: users.lin.id,
				organizationId: null,
				assigneeId: assignee,
				claimedAt: assignee ? T0 : null,
				tags: ["qa11"],
				priority,
				featured: id === "tsk_qa11_01",
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 7) 动态 ×3（B19）=====
	const postDefs = [
		[
			"post_qa11_01",
			"花火设计系统迁移手记",
			"SHOWCASE",
			"第一篇 QA-11 fixture 动态：记录全站花火迁移的过程与取舍。",
		],
		[
			"post_qa11_02",
			"值表驱动样式的三个心得",
			"LEARNING",
			"第二篇 QA-11 fixture 动态：值表驱动样式让验收有据可依。",
		],
		[
			"post_qa11_03",
			"找人一起做组件走查",
			"TEAM_UP",
			"第三篇 QA-11 fixture 动态：招募志愿者一起做无障碍走查。",
		],
	];
	for (const [id, title, channel, content] of postDefs) {
		const exist = await prisma.post.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.post.create({
			data: {
				id,
				userId: users.lin.id,
				title,
				content,
				channel,
				likeCount: 2,
				commentCount: 1,
				viewCount: 20,
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 8) 贡献 ×6（B19 leaderboard/insights）=====
	const contribDefs = [
		["con_qa11_01", "lin", "EVENT_ORGANIZATION", "组织活动策划", 40],
		["con_qa11_02", "lin", "CONTENT_CREATION", "双周报撰写", 25],
		["con_qa11_03", "he", "COMMUNITY_SERVICE", "活动签到支持", 20],
		["con_qa11_04", "sun", "OTHER", "任务审核", 18],
		["con_qa11_05", "wu", "CONTENT_CREATION", "新人手册翻译", 15],
		["con_qa11_06", "lin", "COMMUNITY_BUILDING", "社区答疑", 12],
	];
	for (const [id, u, type, description, cp] of contribDefs) {
		const exist = await prisma.contribution.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.contribution.create({
			data: {
				id,
				userId: users[u].id,
				type,
				category: "社区贡献",
				description,
				cpValue: cp,
				isAutomatic: false,
				status: "APPROVED",
				organizationId: org.id,
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 9) 职能角色 ×2 + 任命（B19 P104 roles）=====
	const roles = [
		["fr_qa11_eco", "社区生态合作负责人"],
		["fr_qa11_dev", "开发者关系负责人"],
	];
	for (const [id, name] of roles) {
		const exist = await prisma.functionalRole.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.functionalRole.create({
			data: {
				id,
				name,
				description: `${name}（QA-11 fixture）`,
				applicableScope: "ORGANIZATION",
				organizationId: org.id,
				isActive: true,
				createdAt: T0,
				updatedAt: now,
			},
		});
	}
	const raDefs = [
		["ra_qa11_01", "sun", "fr_qa11_eco"],
		["ra_qa11_02", "he", "fr_qa11_dev"],
	];
	for (const [id, u, rid] of raDefs) {
		const exist = await prisma.roleAssignment.findUnique({ where: { id } });
		if (exist) continue;
		await prisma.roleAssignment.create({
			data: {
				id,
				userId: users[u].id,
				organizationId: org.id,
				functionalRoleId: rid,
				startDate: T0,
				isActive: true,
				createdAt: T0,
				updatedAt: now,
			},
		});
	}

	// ===== 9.5) 邮件任务 ×40（B16 P055 图表数据）=====
	const jobCount = await prisma.emailJob.count();
	if (jobCount === 0) {
		const statuses = ["DELIVERED", "OPENED", "CLICKED", "SENT"];
		const jobs = [];
		for (let i = 0; i < 40; i++) {
			const dayOffset = i % 14; // 近两周分布
			const createdAt = new Date(
				Date.now() -
					dayOffset * 24 * 3600 * 1000 -
					(i % 5) * 3600 * 1000,
			);
			const st = statuses[i % statuses.length];
			jobs.push({
				id: `job_qa11_${String(i + 1).padStart(2, "0")}`,
				campaignId: "camp_qa11_04",
				recipient: `user${i + 1}@example.test`,
				userId: null,
				status: st,
				scheduledAt: createdAt,
				sentAt: st === "PENDING" ? null : createdAt,
				deliveredAt: ["DELIVERED", "OPENED", "CLICKED"].includes(st)
					? new Date(createdAt.getTime() + 60000)
					: null,
				openedAt: ["OPENED", "CLICKED"].includes(st)
					? new Date(createdAt.getTime() + 120000)
					: null,
				clickedAt:
					st === "CLICKED"
						? new Date(createdAt.getTime() + 180000)
						: null,
				context: {},
				createdAt,
				updatedAt: createdAt,
			});
		}
		await prisma.emailJob.createMany({ data: jobs });
	}

	// ===== 10) 会话（登录态）=====
	for (const key of ["lin", "he"]) {
		const token = `qa11-session-token-${key}`;
		const s = await prisma.session.findUnique({ where: { token } });
		const expires = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
		if (s) {
			await prisma.session.update({
				where: { token },
				data: { expiresAt: expires },
			});
		} else {
			await prisma.session.create({
				data: {
					id: `ses_qa11_${key}`,
					token,
					expiresAt: expires,
					userId: users[key].id,
					ipAddress: "127.0.0.1",
					userAgent: "qa11-fixture",
					createdAt: now,
					updatedAt: now,
				},
			});
		}
	}

	console.log("SEED DONE");
	const counts = {
		users: await prisma.user.count(),
		orgs: await prisma.organization.count(),
		members: await prisma.member.count(),
		events: await prisma.event.count(),
		campaigns: await prisma.emailCampaign.count(),
		projects: await prisma.project.count(),
		tasks: await prisma.communityTask.count(),
		posts: await prisma.post.count(),
		contributions: await prisma.contribution.count(),
		functionalRoles: await prisma.functionalRole.count(),
		roleAssignments: await prisma.roleAssignment.count(),
		sessions: await prisma.session.count(),
	};
	console.log(JSON.stringify(counts, null, 2));
}

main()
	.catch((e) => {
		console.error("SEED FAIL", e.message || e);
		process.exit(1);
	})
	.finally(() => prisma.$disconnect());
