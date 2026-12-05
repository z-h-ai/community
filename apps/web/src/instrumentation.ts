/**
 * 启动自愈迁移表（DDL 与迁移文件逐句一致，可重复执行）。
 *
 * 背景：生产容器 CMD 仅 `node apps/web/server.js`，部署管线（CI bundle →
 * builder detached build）没有任何 `prisma migrate deploy` 步骤。新增 schema 列
 * 只在 migrations/ 登记不会在生产生效，必须同时在 register() 启动时幂等补齐。
 * 每项：name = 启动日志里的标识；migration = 对应迁移目录名；
 * statements = 与 migration.sql 逐字一致的 DDL/DML（不得各写一份）。
 *
 * 一致性由 apps/web/src/__tests__/instrumentation.test.ts 逐句比对保证。
 */
export const STARTUP_MIGRATIONS = [
	{
		// DEF-PHONE-MSG 根因修复的部署侧兜底：6f27c39 新增的 user.displayUsername 列
		//（迁移 20261124000000_add_display_username，DEF-CROSS-06）在生产库缺失。
		// better-auth username 插件（dist/plugins/username）在 /sign-up/email 与
		// /update-user 路径向前端 body 注入 displayUsername 字段，Prisma user 表缺列
		// → PrismaClientValidationError → HTTP 500；且 better-auth internalAdapter
		// 查 user 是全列 SELECT，缺列 → Prisma P2021 → 手机验证码登录
		// /api/auth/phone-number/verify 500。补 nullable 列保留插件语义；
		// 回填仅填 NULL 行，可重复执行（幂等）。
		name: "user.displayUsername",
		migration: "20261124000000_add_display_username",
		statements: [
			`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "displayUsername" TEXT`,
			`UPDATE "user" SET "displayUsername" = "username"
			 WHERE "displayUsername" IS NULL AND "username" IS NOT NULL`,
		],
	},
	{
		// TEAM-QR-01：队伍二维码邀请入队——扫码入队令牌列（NULL = 未创建/已关闭
		// 邀请）。提交 id 公开出现在 URL 里不能当令牌用，故独立随机列 + 唯一索引。
		name: "event_project_submission.teamJoinToken",
		migration: "20261128100000_add_team_join_token",
		statements: [
			`ALTER TABLE "event_project_submission" ADD COLUMN IF NOT EXISTS "teamJoinToken" TEXT`,
			`CREATE UNIQUE INDEX IF NOT EXISTS "event_project_submission_teamJoinToken_key" ON "event_project_submission"("teamJoinToken")`,
		],
	},
	{
		// add-event-submission-showcase §8：活动作品提交的网页快照列（浏览器截取
		// 或上传的作品页面截图）。公开作品查询序列化 pageSnapshot 读取这 5 列，
		// 缺列会导致生产上所有作品查询报错（Prisma P2021），故启动时幂等补齐。
		// 均可空，NULL = 没有快照，不影响现有数据。
		name: "event_project_submission.pageSnapshot",
		migration: "20261205100000_add_submission_page_snapshot",
		statements: [
			`ALTER TABLE "event_project_submission" ADD COLUMN IF NOT EXISTS "pageSnapshotUrl" TEXT, ADD COLUMN IF NOT EXISTS "pageSnapshotCapturedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "pageSnapshotWidth" INTEGER, ADD COLUMN IF NOT EXISTS "pageSnapshotHeight" INTEGER, ADD COLUMN IF NOT EXISTS "pageSnapshotSource" TEXT`,
		],
	},
] as const;

/**
 * 治本方案是把 `prisma migrate deploy` 纳入部署管线——在此之前，新增 schema
 * 迁移时须同步登记到 STARTUP_MIGRATIONS。单项迁移内某条语句失败即停（后续
 * 语句依赖它，如缺列时建索引必败），但不影响其它迁移；失败只记日志不阻塞启动。
 */
export async function register() {
	if (process.env.NEXT_RUNTIME !== "nodejs") return;

	try {
		const { db } = await import(
			"@community/lib-server/database/prisma/client"
		);

		for (const migration of STARTUP_MIGRATIONS) {
			try {
				for (const statement of migration.statements) {
					await db.$executeRawUnsafe(statement);
				}
				console.log(`[startup-migration] ${migration.name} ensured`);
			} catch (error) {
				console.error(
					`[startup-migration] ensure ${migration.name} failed:`,
					error,
				);
			}
		}
	} catch (error) {
		// Prisma client 自身加载失败（构建产物缺失等）：同样只记日志
		console.error("[startup-migration] prisma client unavailable:", error);
	}
}
