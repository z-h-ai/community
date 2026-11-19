/* QA-11 fixture 补种：非成员用户 zheng-qa11 + session（P095 申请表单态取证用） */
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Pool } = require("pg");
(async () => {
	const pool = new Pool({ connectionString: process.env.DATABASE_URL });
	const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
	const id = "usr_qa11_zheng";
	await prisma.user.upsert({
		where: { email: "zheng-qa11@example.com" },
		update: {},
		create: {
			id,
			email: "zheng-qa11@example.com",
			name: "郑拓",
			username: "zheng-qa11",
			emailVerified: true,
			onboardingComplete: true,
			membershipLevel: "NEWCOMER",
			cpValue: 0,
			profilePublic: true,
			image: null,
			bio: "郑拓 的 QA-11 fixture 简介",
			createdAt: new Date("2025-06-01T10:00:00Z"),
			updatedAt: new Date("2025-06-01T10:00:00Z"),
		},
	});
	await prisma.session.upsert({
		where: { token: "qa11-session-token-zheng" },
		update: {},
		create: {
			token: "qa11-session-token-zheng",
			userId: id,
			expiresAt: new Date("2027-01-01T00:00:00Z"),
			createdAt: new Date("2026-01-01T00:00:00Z"),
			updatedAt: new Date("2026-01-01T00:00:00Z"),
			ipAddress: "127.0.0.1",
			userAgent: "qa11-agent",
		},
	});
	const members = await prisma.member.count({ where: { userId: id } });
	console.log("zheng seeded, org memberships=", members);
	await prisma.$disconnect();
	await pool.end();
})();
