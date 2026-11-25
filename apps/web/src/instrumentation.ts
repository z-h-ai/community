/**
 * 启动自愈迁移（DEF-PHONE-MSG 根因修复的部署侧兜底）。
 *
 * 背景：生产容器 CMD 仅 `node apps/web/server.js`，部署管线（CI bundle →
 * builder detached build）没有任何 `prisma migrate deploy` 步骤，生产库
 * schema 停留在旧版本。6f27c39 新增的 user.displayUsername 列（迁移
 * 20261124000000_add_display_username，DEF-CROSS-06）在生产库缺失：
 * better-auth internalAdapter 查 user 是全列 SELECT（不像业务代码走
 * select 子集），缺列 → Prisma P2021 未处理异常 → 手机验证码登录
 * /api/auth/phone-number/verify 500，且所有全列查 user 的路径同样受影响。
 *
 * 此处在应用启动时幂等补齐该缺口（DDL 与迁移文件逐字一致，可重复执行）；
 * 失败只记日志不阻塞启动。治本方案是把 `prisma migrate deploy` 纳入部署
 * 管线——在此之前，新增 user 表迁移时须同步更新此处。
 */
export async function register() {
	if (process.env.NEXT_RUNTIME !== "nodejs") return;
	try {
		const { db } = await import(
			"@community/lib-server/database/prisma/client"
		);
		await db.$executeRawUnsafe(
			`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "displayUsername" TEXT`,
		);
		await db.$executeRawUnsafe(
			`UPDATE "user" SET "displayUsername" = "username"
			 WHERE "displayUsername" IS NULL AND "username" IS NOT NULL`,
		);
		console.log("[startup-migration] user.displayUsername ensured");
	} catch (error) {
		console.error(
			"[startup-migration] ensure user.displayUsername failed:",
			error,
		);
	}
}
