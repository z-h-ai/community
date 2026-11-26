import { readFileSync } from "node:fs";
import { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { REGISTRATION_STATUSES } from "@/features/event-submissions/constants";

// DEF-EVENTS-022（B4）· TC-EVENTS-024：报名状态枚举集合一致性测试。
//
// 票体断言核实：主链（routes/events/registrations.ts update/get zod 枚举）
// 与 user/registrations.ts GET 查询枚举各自手写，后者漂移缺 PENDING_PAYMENT
// （Prisma RegistrationStatus 六值之一，票种订单链 orders.ts 会写入），
// `GET /api/user/registrations?status=PENDING_PAYMENT` 会被 zod 400。
// 修复口径（禁放宽）：两处 zod 枚举统一改引共享常量 REGISTRATION_STATUSES，
// 集合 = Prisma RegistrationStatus 全集，不新增任何状态值。

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@community/lib-server/auth", () => ({
	auth: { api: { getSession } },
}));

describe("报名状态枚举集合一致性（DEF-EVENTS-022）", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		// 匿名会话：zod 查询校验通过后应落到 401（而非 400 zod 拒收）
		getSession.mockResolvedValue(null);
	});

	it("REGISTRATION_STATUSES 与 Prisma RegistrationStatus 全集完全一致", () => {
		expect([...REGISTRATION_STATUSES].sort()).toEqual(
			Object.values(RegistrationStatus).sort(),
		);
	});

	it("PENDING_PAYMENT 在全集内（此前 user/registrations 漂移缺该值）", () => {
		expect(REGISTRATION_STATUSES).toContain("PENDING_PAYMENT");
	});

	it("共享常量被两条路由引用且不再手写完整枚举字面量（防回归第三套）", () => {
		const mainRouteSource = readFileSync(
			"src/server/routes/events/registrations.ts",
			"utf8",
		);
		const userRouteSource = readFileSync(
			"src/server/routes/user/registrations.ts",
			"utf8",
		);
		expect(mainRouteSource).toContain("REGISTRATION_STATUSES");
		expect(userRouteSource).toContain("REGISTRATION_STATUSES");
		expect(mainRouteSource).not.toMatch(
			/"PENDING_PAYMENT",\s*"PENDING",\s*"APPROVED"/,
		);
		expect(userRouteSource).not.toMatch(
			/"PENDING",\s*"APPROVED",\s*"WAITLISTED"/,
		);
	});

	it("user/registrations GET ?status=PENDING_PAYMENT 通过 zod（漂移修复）", async () => {
		const { default: userRegistrationsApp } = await import(
			"../../user/registrations"
		);
		const res = await userRegistrationsApp.request(
			"/?status=PENDING_PAYMENT",
			{
				method: "GET",
			},
		);
		expect(res.status).toBe(401);
	});

	it("user/registrations GET 非法状态值仍被 zod 400（不放宽）", async () => {
		const { default: userRegistrationsApp } = await import(
			"../../user/registrations"
		);
		const res = await userRegistrationsApp.request("/?status=FOO", {
			method: "GET",
		});
		expect(res.status).toBe(400);
	});
});
