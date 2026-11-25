import { describe, expect, test, vi } from "vitest";

// DEF-ACCOUNT-004（B3）：TC-ACCOUNT-008 —— wechat token 代理鉴权闸门。
// 该端点是 Better Auth genericOAuth 的 tokenUrl（服务端回环调用），匿名/
// 伪造凭据此前可借它探测/刷微信 token（SSRF/滥用面）。收紧后：
// 匿名调用 → 401 invalid_client；配置内凭据 + code → 正常交换（合法
// 流程零变化）。
vi.mock("@community/lib-server/auth", () => ({
	auth: {
		handler: vi.fn(async () => new Response("{}", { status: 200 })),
	},
}));

import { authRouter } from "../auth";

const post = (body: string) =>
	authRouter.request("/auth/wechat/token", {
		method: "POST",
		body,
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
	});

describe("/api/auth/wechat/token 凭据闸门（DEF-ACCOUNT-004）", () => {
	test("匿名调用（无凭据）→ 401 invalid_client", async () => {
		const res = await post("code=abc&grant_type=authorization_code");
		expect(res.status).toBe(401);
		const json = (await res.json()) as { error?: string };
		expect(json.error).toBe("invalid_client");
	});

	test("伪造凭据 → 401 invalid_client", async () => {
		const res = await post(
			"code=abc&client_id=attacker-appid&client_secret=attacker-secret",
		);
		expect(res.status).toBe(401);
	});

	test("配置内凭据 + code → 照常转发微信并返回标准 token 响应", async () => {
		process.env.WECHAT_WEBSITE_APP_ID = "wx-test-appid";
		process.env.WECHAT_WEBSITE_APP_SECRET = "wx-test-secret";
		const fetchMock = vi.fn(async () =>
			Response.json({
				access_token: "wx-at",
				expires_in: 7200,
				openid: "o-123",
				scope: "snsapi_login",
			}),
		);
		vi.stubGlobal("fetch", fetchMock);

		try {
			const res = await post(
				"code=good-code&client_id=wx-test-appid&client_secret=wx-test-secret",
			);
			expect(res.status).toBe(200);
			const json = (await res.json()) as {
				access_token?: string;
				scope?: string;
			};
			expect(json.access_token).toBe("wx-at");
			expect(json.scope).toContain("openid:o-123");
			const calledUrl = String(fetchMock.mock.calls[0]?.[0]);
			expect(calledUrl).toContain(
				"api.weixin.qq.com/sns/oauth2/access_token",
			);
			expect(calledUrl).toContain("appid=wx-test-appid");
		} finally {
			vi.unstubAllGlobals();
			process.env.WECHAT_WEBSITE_APP_ID = undefined;
			process.env.WECHAT_WEBSITE_APP_SECRET = undefined;
		}
	});

	test("配置内凭据但缺 code → 400（业务参数校验）", async () => {
		process.env.WECHAT_WEBSITE_APP_ID = "wx-test-appid";
		process.env.WECHAT_WEBSITE_APP_SECRET = "wx-test-secret";
		try {
			const res = await post(
				"client_id=wx-test-appid&client_secret=wx-test-secret",
			);
			expect(res.status).toBe(400);
		} finally {
			process.env.WECHAT_WEBSITE_APP_ID = undefined;
			process.env.WECHAT_WEBSITE_APP_SECRET = undefined;
		}
	});
});
