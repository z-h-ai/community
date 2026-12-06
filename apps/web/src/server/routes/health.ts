import { db } from "@community/lib-server/database/prisma";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import packageJson from "../../../package.json";

/**
 * Health check endpoint for Zhihui API
 *
 * Used by:
 * - Load balancers for readiness probes
 * - Monitoring systems for uptime checks (云拨测 / Uptime Kuma)
 * - DevOps for deployment verification
 *
 * Returns 503 when any dependency check fails so external monitors can
 * alert on real degradation instead of mere process liveness.
 */

const BUILD_VERSION =
	process.env.BUILD_VERSION ??
	process.env.NEXT_PUBLIC_BUILD_VERSION ??
	packageJson.version;

export const healthRouter = new Hono().get(
	"/health",
	describeRoute({
		tags: ["System"],
		summary: "API health check",
		description:
			"Returns 200 OK when the server and its dependencies (database) are healthy; 503 otherwise.",
		responses: {
			200: { description: "Server is healthy and operational" },
			503: { description: "A dependency check failed" },
		},
	}),
	async (ctx) => {
		const checks: Record<string, { ok: boolean; detail?: string }> = {};

		// 数据库连通性：一条最轻量的查询即可暴露连接池/凭据/网络问题
		const startedAt = Date.now();
		try {
			await db.$queryRaw`SELECT 1`;
			checks.database = { ok: true };
		} catch (error) {
			checks.database = {
				ok: false,
				detail:
					error instanceof Error
						? error.message.slice(0, 200)
						: "unknown error",
			};
		}
		const dbLatencyMs = Date.now() - startedAt;

		const healthy = Object.values(checks).every((check) => check.ok);
		const payload = {
			ok: healthy,
			version: BUILD_VERSION,
			checks,
			dbLatencyMs,
			timestamp: new Date().toISOString(),
		};

		return ctx.json(payload, healthy ? 200 : 503);
	},
);
