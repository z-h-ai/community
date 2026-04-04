import { describe, it, expect } from "vitest";
import { createPrivacySettingsRouter } from "../privacy-settings";

describe("PATCH /privacy-settings", () => {
	it("should return 401 when unauthenticated", async () => {
		const router = createPrivacySettingsRouter({
			auth: async (c) => {
				return c.json({ error: "Unauthorized" }, 401);
			},
		});

		const response = await router.request("/privacy-settings", {
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				profilePublic: true,
			}),
		});

		expect(response.status).toBe(401);
	});

	it("should update privacy settings for authenticated user", async () => {
		const calls: Array<{
			userId: string;
			payload: Record<string, unknown>;
		}> = [];

		const router = createPrivacySettingsRouter({
			auth: async (c, next) => {
				c.set("session", {} as any);
				c.set("user", { id: "user-1" } as any);
				await next();
			},
			updatePrivacySettings: async (userId, payload) => {
				calls.push({
					userId,
					payload: payload as Record<string, unknown>,
				});
				return {
					profilePublic: false,
					showEmail: true,
					showWechat: false,
				};
			},
		});

		const response = await router.request("/privacy-settings", {
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				profilePublic: false,
				showEmail: true,
				showWechat: false,
			}),
		});

		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.success).toBe(true);
		expect(body.data).toEqual({
			profilePublic: false,
			showEmail: true,
			showWechat: false,
		});
		expect(calls.length).toBe(1);
		expect(calls[0]).toEqual({
			userId: "user-1",
			payload: {
				profilePublic: false,
				showEmail: true,
				showWechat: false,
			},
		});
	});
});
