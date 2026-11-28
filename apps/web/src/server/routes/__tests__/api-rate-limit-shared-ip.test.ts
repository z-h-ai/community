import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * PERF-MEDIA-02：全站 API 限流对共用出口 IP 的口径。
 *
 * 事故（2026-11-28 活动投票时段 16:15–17:30）：会场所有人共用一个出口 IP，
 * 「每 IP 每 15 分钟 1000 次」的全站限流被正常流量打满——该 IP 两小时内
 * 5,579 次 API 请求，其中 646 次被 429（作品列表 500 次，另有报名、投票、
 * 通知、个人资料等），17:15 起的 15 分钟内四成请求失败。
 *
 * 修复口径：
 *  1. 静态文件回读（GET/HEAD /api/uploads/file/*，immutable 缓存）不计次不限流——
 *     音视频分段请求会成倍放大请求数，不应挤占业务配额；
 *  2. 总额度 1000 → 10000 / 15 分钟 / IP；
 *  3. 来源 IP 优先取 nginx 写入的 X-Real-IP（不可被客户端伪造），再退回 XFF。
 */
import {
	API_RATE_LIMIT,
	apiRateLimit,
	rateLimit,
} from "../../middleware/rate-limit";

const json = () => new Response("{}\n", { status: 200 });

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("rateLimit 中间件 skip 选项（PERF-MEDIA-02）", () => {
	const build = (skip?: (c: any) => boolean) => {
		const app = new Hono();
		app.use(
			"*",
			rateLimit({
				windowMs: 60_000,
				maxRequests: 3,
				keyGenerator: (c) => `api:${c.req.header("x-real-ip")}`,
				skip,
			}),
		);
		app.get("/api/uploads/file/:bucket/:path{.+}", (c) => c.body(json()));
		app.get("/api/events/:id/submissions", (c) => c.body(json()));
		return app;
	};

	// 计数存储是模块级全局、按 IP 分桶：每个用例用独立 IP，避免用例间串桶
	const uniqueIp = () => `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
	const headers = { "x-real-ip": "203.0.113.7" };

	it("静态回读被 skip：不计次、不限流，不挤占业务配额", async () => {
		const app = build(
			(c) =>
				(c.req.method === "GET" || c.req.method === "HEAD") &&
				c.req.path.startsWith("/api/uploads/file/"),
		);
		for (let i = 0; i < 50; i++) {
			const res = await app.request("/api/uploads/file/b/media/a.mp4", {
				headers,
			});
			expect(res.status, `static #${i}`).toBe(200);
			expect(res.headers.get("X-RateLimit-Limit")).toBeNull();
		}
		for (let i = 1; i <= 3; i++) {
			const res = await app.request("/api/events/e1/submissions", {
				headers,
			});
			expect(res.status, `api #${i}`).toBe(200);
		}
		const fourth = await app.request("/api/events/e1/submissions", {
			headers,
		});
		expect(fourth.status).toBe(429);
		expect(fourth.headers.get("Retry-After")).toBeTruthy();
	});

	it("POST 等写请求命中同一路径前缀不被 skip（只放行读）", async () => {
		const headers = { "x-real-ip": uniqueIp() };
		const app = build(
			(c) =>
				(c.req.method === "GET" || c.req.method === "HEAD") &&
				c.req.path.startsWith("/api/uploads/file/"),
		);
		app.put("/api/uploads/file/:bucket/:path{.+}", (c) => c.body(json()));
		for (let i = 0; i < 3; i++) {
			const res = await app.request("/api/uploads/file/b/media/a.bin", {
				method: "PUT",
				headers: {
					...headers,
					"content-type": "application/octet-stream",
				},
				body: "x",
			});
			expect(res.status).toBe(200);
		}
		const fourth = await app.request("/api/uploads/file/b/media/a.bin", {
			method: "PUT",
			headers: { ...headers, "content-type": "application/octet-stream" },
			body: "x",
		});
		expect(fourth.status).toBe(429);
	});

	it("未配置 skip：保持既有计数语义（回归保护）", async () => {
		const headers = { "x-real-ip": uniqueIp() };
		const app = build();
		for (let i = 1; i <= 3; i++) {
			const res = await app.request("/api/uploads/file/b/a.png", {
				headers,
			});
			expect(res.status).toBe(200);
			expect(res.headers.get("X-RateLimit-Limit")).toBe("3");
		}
		const fourth = await app.request("/api/uploads/file/b/a.png", {
			headers,
		});
		expect(fourth.status).toBe(429);
	});
});

describe("全站 API 限流额度与来源 IP（PERF-MEDIA-02）", () => {
	const buildApi = () => {
		const app = new Hono();
		app.use("*", apiRateLimit);
		app.get("/api/events/:id/submissions", (c) => c.body(json()));
		app.get("/api/uploads/file/:bucket/:path{.+}", (c) => c.body(json()));
		return app;
	};

	it("总额度 ≥ 10000 / 15 分钟（原 1000 在活动现场被正常流量打满）", () => {
		expect(API_RATE_LIMIT.windowMs).toBe(15 * 60 * 1000);
		expect(API_RATE_LIMIT.maxRequests).toBeGreaterThanOrEqual(10_000);
	});

	it("旧额度 1000 不再拦人：第 1000 次之后的请求仍放行", async () => {
		const app = buildApi();
		const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
		for (let i = 1; i <= 1100; i++) {
			const res = await app.request("/api/events/e1/submissions", {
				headers: { "x-real-ip": ip },
			});
			expect(res.status, `#${i}`).toBe(200);
		}
	});

	it("额度用尽后仍会 429 并带 Retry-After（限流本身未被取消）", async () => {
		const app = buildApi();
		const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
		let lastOk = 0;
		for (let i = 1; i <= API_RATE_LIMIT.maxRequests + 5; i++) {
			const res = await app.request("/api/events/e1/submissions", {
				headers: { "x-real-ip": ip },
			});
			if (res.status === 200) {
				lastOk = i;
			} else {
				expect(res.status).toBe(429);
				expect(res.headers.get("Retry-After")).toMatch(/^\d+$/);
				expect(res.headers.get("X-RateLimit-Limit")).toBe(
					String(API_RATE_LIMIT.maxRequests),
				);
			}
		}
		expect(lastOk).toBe(API_RATE_LIMIT.maxRequests);
	});

	it("来源 IP 取值：X-Real-IP 优先，其次 X-Forwarded-For / CF，最后 anonymous", async () => {
		const { rateLimitClientIp } = await import(
			"../../middleware/rate-limit"
		);
		const ctxOf = (headers: Record<string, string>) => ({
			req: { header: (name: string) => headers[name] },
		});
		// nginx 用 $remote_addr 覆盖写入 X-Real-IP，客户端自带的 XFF 不能换桶
		expect(
			rateLimitClientIp(
				ctxOf({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" }),
			),
		).toBe("1.1.1.1");
		// 无 X-Real-IP（未经 nginx）时退回 XFF，保持既有口径
		expect(
			rateLimitClientIp(ctxOf({ "x-forwarded-for": "9.9.9.9, 1.1.1.1" })),
		).toBe("9.9.9.9, 1.1.1.1");
		expect(
			rateLimitClientIp(ctxOf({ "cf-connecting-ip": "2.2.2.2" })),
		).toBe("2.2.2.2");
		expect(rateLimitClientIp(ctxOf({}))).toBe("anonymous");
	});
});
