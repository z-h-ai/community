import type {
	Event,
	EventProjectSubmission,
	EventRegistration,
	User,
} from "@prisma/client";
import { afterEach, describe, expect, test, vi } from "vitest";

import { generateEventRecommendations } from "@community/lib-server/services/ai-recommendation";

// DEF-EVENTS-033（B4，TC-EVENTS-035）：AI 推荐端点 profileUrl 产出可达断言。
// 公开主页真实路由是 /u/[username]（按用户名寻址），服务端此前拼接
// /profile/<id> 死路径；现在两条产出路径（AI 主路径 + AI 不可用降级路径）
// 都必须：有 username → /u/<username>，无 username → null（不产出死链）。
// 前端（DEF-EVENTS-025）只采信 /u/* 形态，null 时按 username 自行推导，
// 故后端两态均与之兼容。

const now = new Date();

function makeUser(overrides: Partial<User> & Pick<User, "id" | "name">): User {
	return {
		email: `${overrides.id}@example.com`,
		emailVerified: true,
		createdAt: now,
		updatedAt: now,
		image: null,
		username: null,
		region: null,
		userRoleString: null,
		skills: [],
		profilePublic: true,
		...overrides,
	} as unknown as User;
}

function makeRegistration(
	user: User,
	status = "APPROVED",
): EventRegistration & { user: User } {
	return {
		id: `reg-${user.id}`,
		eventId: "event-1",
		userId: user.id,
		status,
		user,
	} as unknown as EventRegistration & { user: User };
}

function makeEvent(
	registrations: (EventRegistration & { user: User })[],
): Event & {
	registrations?: (EventRegistration & { user: User })[];
	projectSubmissions?: EventProjectSubmission[];
} {
	return {
		id: "event-1",
		title: "测试活动",
		type: "HACKATHON",
		tags: [],
		shortDescription: null,
		richContent: null,
		registrations,
		projectSubmissions: [],
	} as unknown as Event & {
		registrations?: (EventRegistration & { user: User })[];
		projectSubmissions?: EventProjectSubmission[];
	};
}

// 三位 APPROVED 公开参与者（满足 ≥3 的出推荐门槛）：
// Alice/Bob 有 username，Carol 未设置 username。
const users = [
	makeUser({ id: "u-alice", name: "Alice", username: "alice" }),
	makeUser({ id: "u-bob", name: "Bob", username: "bob" }),
	makeUser({ id: "u-carol", name: "Carol" }),
];

const event = makeEvent(users.map((user) => makeRegistration(user)));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("DEF-EVENTS-033 推荐 profileUrl 产出真实 /u 路径", () => {
	test("AI 主路径：有 username → /u/<username>；无 username → null", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({
				ok: true,
				json: async () => ({
					choices: [
						{
							message: {
								content: JSON.stringify({
									people: [
										{
											userId: "u-alice",
											matchReason: "技能互补",
											matchScore: 88,
										},
										{
											userId: "u-carol",
											matchReason: "同地区",
											matchScore: 80,
										},
									],
								}),
							},
						},
					],
				}),
			}),
		);

		const result = await generateEventRecommendations(
			"UNIFIED",
			event,
			undefined,
		);

		expect(result.people).toHaveLength(2);

		const alice = result.people.find((p) => p.userId === "u-alice");
		expect(alice?.username).toBe("alice");
		expect(alice?.profileUrl).toBe("/u/alice");

		const carol = result.people.find((p) => p.userId === "u-carol");
		expect(carol?.username).toBeUndefined();
		expect(carol?.profileUrl).toBeNull();
	});

	test("降级路径（AI 不可用）：有 username → /u/x；无 username → null；全量无 /profile/ 死链", async () => {
		const errorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => {});
		vi.stubGlobal(
			"fetch",
			vi.fn().mockRejectedValue(new Error("AI unavailable")),
		);

		const result = await generateEventRecommendations(
			"UNIFIED",
			event,
			undefined,
		);

		expect(result.metadata?.generationReason).toBe("fallback");
		expect(result.people).toHaveLength(3);

		const alice = result.people.find((p) => p.userId === "u-alice");
		expect(alice?.profileUrl).toBe("/u/alice");

		const carol = result.people.find((p) => p.userId === "u-carol");
		expect(carol?.profileUrl).toBeNull();

		for (const person of result.people) {
			if (person.username) {
				expect(person.profileUrl).toBe(`/u/${person.username}`);
			} else {
				expect(person.profileUrl).toBeNull();
			}
			expect(person.profileUrl?.includes("/profile/")).toBeFalsy();
		}

		expect(errorSpy).toHaveBeenCalled();
	});
});
