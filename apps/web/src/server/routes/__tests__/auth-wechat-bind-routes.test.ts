import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-LAUNCH-01：微信首次登录的账号绑定接口契约。
 *
 * 当前登录态必须是一个微信临时账号；凭据校验交给 better-auth 原生端点
 * （验证码登录 / 绑定手机号 / 邮箱密码登录），本文件钉死：
 * - 开关关闭 → 404；未登录 → 401；跨站 → 403；不是临时账号 → 409；
 * - 手机号只认规范写法；
 * - 手机号没账号 → 原生「绑定手机号」（updatePhoneNumber: true），不合并；
 * - 手机号已有账号 → 原生「验证码登录」校验并签发原账号会话，然后合并，
 *   Set-Cookie 必须带回；
 * - 凭据不成立 → 不合并，错误码 + 原生消息；
 * - 合并被拒（例如临时账号名下有数据）→ 仍带回原账号会话，mergeError 说明原因。
 */

const {
	getSession,
	verifyPhoneNumber,
	signInEmail,
	shouldRegister,
	mergeInto,
	dbMock,
} = vi.hoisted(() => ({
	getSession: vi.fn(),
	verifyPhoneNumber: vi.fn(),
	signInEmail: vi.fn(),
	shouldRegister: vi.fn(),
	mergeInto: vi.fn(),
	dbMock: {
		account: { findMany: vi.fn() },
		user: { findUnique: vi.fn() },
	},
}));

vi.mock("@community/lib-server/auth", () => ({
	auth: { api: { getSession, verifyPhoneNumber, signInEmail } },
}));

vi.mock("@community/lib-server/auth/lib/wechat-login-flag", () => ({
	shouldRegisterWeChatOAuth: shouldRegister,
}));

vi.mock(
	"@community/lib-server/auth/lib/wechat-account-merge",
	async (importOriginal) => ({
		...(await importOriginal<
			typeof import("@community/lib-server/auth/lib/wechat-account-merge")
		>()),
		mergeWeChatPlaceholderInto: mergeInto,
	}),
);

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));

vi.mock("@community/lib-server/logs", () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// 限流在别处已有专门测试；这里放行，避免用例之间串额度
vi.mock("@/server/middleware/rate-limit", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/server/middleware/rate-limit")
	>()),
	rateLimit: () => async (_c: unknown, next: () => Promise<void>) =>
		await next(),
}));

import { WeChatMergeError } from "@community/lib-server/auth/lib/wechat-account-merge";
import { wechatBindRouter } from "../auth/wechat-bind";

const PLACEHOLDER_ID = "user-placeholder";
const TARGET_ID = "user-target";
const PHONE = "+8613800000000";
const BIND_PHONE = "/auth/wechat/bind-phone";
const BIND_EMAIL = "/auth/wechat/bind-email";
const SESSION_COOKIE = "better-auth.session_token=tok-target; Path=/; HttpOnly";
const SAME_ORIGIN = { origin: "http://localhost" };

const placeholderSession = () => ({
	session: { token: "tok-placeholder" },
	user: {
		id: PLACEHOLDER_ID,
		email: "abc123@wechat.app",
		phoneNumber: null,
	},
});

/** 原生端点成功响应：带用户与刚签发的会话 Cookie */
const proofOk = (
	userId: string,
	cookie = SESSION_COOKIE,
	extra: Record<string, unknown> = {},
): Response =>
	new Response(
		JSON.stringify({
			status: true,
			token: "tok",
			user: { id: userId },
			...extra,
		}),
		{
			status: 200,
			headers: {
				"Content-Type": "application/json",
				"Set-Cookie": cookie,
			},
		},
	);

const post = (
	path: string,
	body: unknown,
	headers: Record<string, string> = SAME_ORIGIN,
) =>
	wechatBindRouter.request(path, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...headers },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});

const json = async (response: Response) =>
	(await response.json()) as Record<string, any>;

beforeEach(() => {
	vi.clearAllMocks();
	shouldRegister.mockReturnValue(true);
	getSession.mockResolvedValue(placeholderSession());
	dbMock.account.findMany.mockResolvedValue([
		{ providerId: "wechat-pc", accountId: "unionid-1" },
	]);
	dbMock.user.findUnique.mockResolvedValue(null);
	mergeInto.mockResolvedValue({ movedAccounts: 1 });
});

describe("入口守卫", () => {
	it.each([BIND_PHONE, BIND_EMAIL])(
		"%s：开关关闭 → 404，不读会话",
		async (path) => {
			shouldRegister.mockReturnValue(false);

			const response = await post(path, {});

			expect(response.status).toBe(404);
			expect(getSession).not.toHaveBeenCalled();
		},
	);

	it.each([BIND_PHONE, BIND_EMAIL])(
		"%s：未登录 → 401 UNAUTHENTICATED",
		async (path) => {
			getSession.mockResolvedValue(null);

			const response = await post(path, {});

			expect(response.status).toBe(401);
			expect(await json(response)).toEqual({
				status: false,
				code: "UNAUTHENTICATED",
			});
		},
	);

	it.each([BIND_PHONE, BIND_EMAIL])("%s：跨站 Origin → 403", async (path) => {
		const response = await post(
			path,
			{},
			{ origin: "https://evil.example" },
		);

		expect(response.status).toBe(403);
		expect((await json(response)).code).toBe("INVALID_REQUEST");
		expect(verifyPhoneNumber).not.toHaveBeenCalled();
		expect(signInEmail).not.toHaveBeenCalled();
	});

	it.each([
		[
			"普通邮箱的真实账号",
			{ id: TARGET_ID, email: "someone@example.com", phoneNumber: null },
		],
		[
			"已绑定手机号的账号",
			{
				id: TARGET_ID,
				email: "13800000000@sms.www.z-h-ai.com",
				phoneNumber: PHONE,
			},
		],
		[
			"占位邮箱但已经挂了手机号",
			{
				id: PLACEHOLDER_ID,
				email: "abc123@wechat.app",
				phoneNumber: PHONE,
			},
		],
	])(
		"不是临时账号（%s）→ 409 NOT_WECHAT_PLACEHOLDER",
		async (_label, user) => {
			getSession.mockResolvedValue({ session: { token: "t" }, user });

			const response = await post(BIND_PHONE, {
				phoneNumber: PHONE,
				code: "123456",
			});

			expect(response.status).toBe(409);
			expect((await json(response)).code).toBe("NOT_WECHAT_PLACEHOLDER");
		},
	);

	it("占位邮箱但另有密码登录方式 → 409", async () => {
		dbMock.account.findMany.mockResolvedValue([
			{ providerId: "wechat-pc", accountId: "unionid-1" },
			{ providerId: "credential", accountId: PLACEHOLDER_ID },
		]);

		const response = await post(BIND_EMAIL, {
			email: "a@b.com",
			password: "pw",
		});

		expect(response.status).toBe(409);
	});
});

describe("POST /auth/wechat/bind-phone", () => {
	it("请求体不合法 → 400", async () => {
		for (const body of [
			{},
			{ phoneNumber: PHONE },
			{ phoneNumber: 13800000000, code: "1" },
			"not-json",
		]) {
			const response = await post(BIND_PHONE, body);

			expect(response.status).toBe(400);
			expect((await json(response)).code).toBe("INVALID_REQUEST");
		}
		expect(verifyPhoneNumber).not.toHaveBeenCalled();
	});

	it.each([
		["不带国家码", "13800000000"],
		["带空格", "+86 138 0000 0000"],
		["不是号码的字符串", "not-a-phone"],
	])(
		"手机号 %s 不是规范写法 → 400 INVALID_PHONE_NUMBER",
		async (_label, phoneNumber) => {
			const response = await post(BIND_PHONE, {
				phoneNumber,
				code: "123456",
			});

			expect(response.status).toBe(400);
			expect((await json(response)).code).toBe("INVALID_PHONE_NUMBER");
		},
	);

	it("手机号还没有账号 → 原生「绑定手机号」挂到当前账号，不合并", async () => {
		verifyPhoneNumber.mockResolvedValue(proofOk(PLACEHOLDER_ID, "none=1"));

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "654321",
		});

		expect(await json(response)).toEqual({
			status: true,
			merged: false,
			user: { id: PLACEHOLDER_ID },
		});
		expect(verifyPhoneNumber).toHaveBeenCalledWith({
			body: {
				phoneNumber: PHONE,
				code: "654321",
				updatePhoneNumber: true,
			},
			headers: expect.any(Headers),
			asResponse: true,
		});
		expect(mergeInto).not.toHaveBeenCalled();
	});

	it("手机号已有账号 → 原生验证码登录校验，随后合并，带回原账号会话", async () => {
		dbMock.user.findUnique.mockResolvedValue({ id: TARGET_ID });
		verifyPhoneNumber.mockResolvedValue(proofOk(TARGET_ID));

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "123456",
		});

		expect(await json(response)).toEqual({
			status: true,
			merged: true,
			user: { id: TARGET_ID },
		});
		// 走的是「验证码登录」：不传 updatePhoneNumber，由原生端点给原账号签发会话
		expect(verifyPhoneNumber).toHaveBeenCalledWith({
			body: { phoneNumber: PHONE, code: "123456" },
			headers: expect.any(Headers),
			asResponse: true,
		});
		expect(mergeInto).toHaveBeenCalledWith({
			placeholderId: PLACEHOLDER_ID,
			targetUserId: TARGET_ID,
		});
		expect(response.headers.getSetCookie()).toEqual([SESSION_COOKIE]);
	});

	it.each([
		["验证码错误", 400, { message: "Invalid OTP" }],
		["验证码过期", 400, { message: "OTP expired" }],
		["次数超限", 403, { message: "Too many attempts" }],
	])("%s → 不合并，返回错误码与原生消息", async (_label, status, payload) => {
		dbMock.user.findUnique.mockResolvedValue({ id: TARGET_ID });
		verifyPhoneNumber.mockResolvedValue(Response.json(payload, { status }));

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "000000",
		});

		expect(response.status).toBe(status);
		expect(await json(response)).toEqual({
			status: false,
			code: "PROOF_REJECTED",
			reason: payload.message,
		});
		expect(mergeInto).not.toHaveBeenCalled();
	});

	it("限流：状态码 429 归类为 RATE_LIMITED，Retry-After 与 better-auth 的 X-Retry-After 均透出", async () => {
		verifyPhoneNumber.mockResolvedValueOnce(
			Response.json(
				{ message: "Too many requests" },
				{ status: 429, headers: { "X-Retry-After": "37" } },
			),
		);

		const fromBetterAuth = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "000000",
		});

		expect(fromBetterAuth.status).toBe(429);
		expect(fromBetterAuth.headers.get("Retry-After")).toBe("37");
		expect(await json(fromBetterAuth)).toEqual({
			status: false,
			code: "RATE_LIMITED",
			reason: "Too many requests",
		});

		verifyPhoneNumber.mockResolvedValueOnce(
			Response.json(
				{ message: "Too many requests" },
				{ status: 429, headers: { "Retry-After": "12" } },
			),
		);

		const fromStandardHeader = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "000000",
		});

		expect(fromStandardHeader.status).toBe(429);
		expect(fromStandardHeader.headers.get("Retry-After")).toBe("12");
		expect((await json(fromStandardHeader)).code).toBe("RATE_LIMITED");
	});

	it("原生端点抛出 APIError → 同样按凭据不成立处理", async () => {
		verifyPhoneNumber.mockRejectedValue(
			new APIError("BAD_REQUEST", { message: "Invalid OTP" }),
		);

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "000000",
		});

		expect(response.status).toBe(400);
		expect(await json(response)).toEqual({
			status: false,
			code: "PROOF_REJECTED",
			reason: "Invalid OTP",
		});
	});

	it("临时账号名下有数据、合并被拒 → 仍带回原账号会话，mergeError 说明原因", async () => {
		dbMock.user.findUnique.mockResolvedValue({ id: TARGET_ID });
		verifyPhoneNumber.mockResolvedValue(proofOk(TARGET_ID));
		mergeInto.mockRejectedValue(
			new WeChatMergeError("PLACEHOLDER_HAS_DATA"),
		);

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "123456",
		});

		expect(await json(response)).toEqual({
			status: true,
			merged: false,
			mergeError: "PLACEHOLDER_HAS_DATA",
			user: { id: TARGET_ID },
		});
		expect(response.headers.getSetCookie()).toEqual([SESSION_COOKIE]);
	});

	it("合并遇到未知异常 → mergeError=MERGE_FAILED，不影响已登录的原账号", async () => {
		dbMock.user.findUnique.mockResolvedValue({ id: TARGET_ID });
		verifyPhoneNumber.mockResolvedValue(proofOk(TARGET_ID));
		mergeInto.mockRejectedValue(new Error("db down"));

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "123456",
		});

		expect(await json(response)).toMatchObject({
			merged: false,
			mergeError: "MERGE_FAILED",
		});
		expect(response.headers.getSetCookie()).toEqual([SESSION_COOKIE]);
	});

	it("原生端点返回 2xx 但缺少 user.id → 按 PROOF_REJECTED 400 拒绝，不透传 cookie、不合并", async () => {
		const oddResponse = Response.json(
			{ ok: true },
			{
				status: 200,
				headers: {
					"Set-Cookie": "better-auth.session_token=; Max-Age=0",
				},
			},
		);
		verifyPhoneNumber.mockResolvedValue(oddResponse);

		const response = await post(BIND_PHONE, {
			phoneNumber: PHONE,
			code: "123456",
		});

		expect(response.status).toBe(400);
		expect(await json(response)).toEqual({
			status: false,
			code: "PROOF_REJECTED",
		});
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(mergeInto).not.toHaveBeenCalled();
	});
});

describe("POST /auth/wechat/bind-email", () => {
	const EMAIL = "organizer@example.com";
	const CREDENTIALS = { email: EMAIL, password: "correct horse" };

	it("请求体不合法 → 400，不调原生登录", async () => {
		for (const body of [
			{},
			{ email: EMAIL },
			{ email: "a@b.com", password: 12345 },
		]) {
			const response = await post(BIND_EMAIL, body);

			expect(response.status).toBe(400);
		}
		expect(signInEmail).not.toHaveBeenCalled();
	});

	it("邮箱密码正确 → 并入该邮箱账号，带回其会话", async () => {
		signInEmail.mockResolvedValue(proofOk(TARGET_ID));

		const response = await post(BIND_EMAIL, CREDENTIALS);

		expect(await json(response)).toEqual({
			status: true,
			merged: true,
			user: { id: TARGET_ID },
		});
		expect(signInEmail).toHaveBeenCalledWith({
			body: CREDENTIALS,
			headers: expect.any(Headers),
			asResponse: true,
		});
		expect(mergeInto).toHaveBeenCalledWith({
			placeholderId: PLACEHOLDER_ID,
			targetUserId: TARGET_ID,
		});
		expect(response.headers.getSetCookie()).toEqual([SESSION_COOKIE]);
	});

	it("邮箱或密码错误 → 不合并", async () => {
		signInEmail.mockResolvedValue(
			Response.json(
				{ message: "invalid email or password" },
				{ status: 401 },
			),
		);

		const response = await post(BIND_EMAIL, CREDENTIALS);

		expect(response.status).toBe(401);
		expect(await json(response)).toEqual({
			status: false,
			code: "PROOF_REJECTED",
			reason: "invalid email or password",
		});
		expect(mergeInto).not.toHaveBeenCalled();
	});

	it("邮箱未验证 → 不合并（沿用原生邮箱验证要求）", async () => {
		signInEmail.mockResolvedValue(
			Response.json(
				{ message: "email is not verified" },
				{ status: 403 },
			),
		);

		const response = await post(BIND_EMAIL, CREDENTIALS);

		expect(response.status).toBe(403);
		expect((await json(response)).reason).toBe("email is not verified");
		expect(mergeInto).not.toHaveBeenCalled();
	});

	it("目标账号开启了两步验证 → 409 TWO_FACTOR_REQUIRED，不透传清 cookie 的 Set-Cookie，不合并", async () => {
		// better-auth twoFactor after-hook 在邮箱密码通过后返回 {twoFactorRedirect:true}
		// 并写 Set-Cookie 清会话 cookie；这里绝不能把清 cookie 透传给浏览器（会登出当前临时会话）
		const twoFactorResponse = Response.json(
			{ twoFactorRedirect: true },
			{
				status: 200,
				headers: {
					"Set-Cookie":
						"better-auth.session_token=; Max-Age=0; Path=/; HttpOnly",
				},
			},
		);
		signInEmail.mockResolvedValue(twoFactorResponse);

		const response = await post(BIND_EMAIL, CREDENTIALS);

		expect(response.status).toBe(409);
		expect(await json(response)).toEqual({
			status: false,
			code: "TWO_FACTOR_REQUIRED",
		});
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(mergeInto).not.toHaveBeenCalled();
	});

	it("合并被拒 → 带回邮箱账号的会话 + mergeError", async () => {
		signInEmail.mockResolvedValue(proofOk(TARGET_ID));
		mergeInto.mockRejectedValue(new WeChatMergeError("PLACEHOLDER_GONE"));

		const response = await post(BIND_EMAIL, CREDENTIALS);

		expect(await json(response)).toEqual({
			status: true,
			merged: false,
			mergeError: "PLACEHOLDER_GONE",
			user: { id: TARGET_ID },
		});
		expect(response.headers.getSetCookie()).toEqual([SESSION_COOKIE]);
	});
});
