import { Hono } from "hono";
import { describe, expect, test } from "vitest";

// DEF-EVENTS-015（B3）U-3 运行时验证：participants/search 双实现同 URL
// 挂载竞态的实际命中方。本测试用真实 Hono 复现 apps/web/src/server/app.ts
// 的注册顺序——eventsRouter（内含 routes/events/participants.ts 实现，
// :91）先注册，eventProjectsRouter（其内曾有第二实现，:99）后注册；
// 断言 Hono 对同 method+path 重复注册按「先注册先命中」分发，即线上
// /api/events/:eventId/participants/search 一直由 participants.ts
// （带 zod 枚举校验 + 会话校验 + APPROVED-only 名录）服务，
// event-projects.ts 副本为被遮蔽死代码（本票已删除）。

describe("participants/search 双实现挂载竞态（U-3）", () => {
	test("同 URL 先注册的实现命中（app.ts:91 eventsRouter 先于 :99 eventProjectsRouter）", async () => {
		// participants.ts 实现的替身（带 zod 校验，同真实实现形态）
		const participantsImpl = new Hono().get("/search", async (c) =>
			c.json({ servedBy: "participants.ts" }),
		);
		const eventsRouter = new Hono().route(
			"/:eventId/participants",
			participantsImpl,
		);

		// event-projects.ts 第二实现的替身（手工解析、无 zod）
		const eventProjectsRouter = new Hono().get(
			"/events/:eventId/participants/search",
			async (c) => c.json({ servedBy: "event-projects.ts" }),
		);

		const app = new Hono()
			.route("/events", eventsRouter) // app.ts:91
			.route("/", eventProjectsRouter); // app.ts:99

		const response = await app.request(
			"/events/event-1/participants/search?scope=JUNK",
		);
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({
			servedBy: "participants.ts",
		});
	});

	test("注册顺序对调时命中方随之漂移（竞态成立的前提证明）", async () => {
		const participantsImpl = new Hono().get("/search", async (c) =>
			c.json({ servedBy: "participants.ts" }),
		);
		const eventsRouter = new Hono().route(
			"/:eventId/participants",
			participantsImpl,
		);
		const eventProjectsRouter = new Hono().get(
			"/events/:eventId/participants/search",
			async (c) => c.json({ servedBy: "event-projects.ts" }),
		);

		const app = new Hono()
			.route("/", eventProjectsRouter) // 先注册
			.route("/events", eventsRouter); // 后注册

		const response = await app.request(
			"/events/event-1/participants/search",
		);
		await expect(response.json()).resolves.toEqual({
			servedBy: "event-projects.ts",
		});
	});
});
