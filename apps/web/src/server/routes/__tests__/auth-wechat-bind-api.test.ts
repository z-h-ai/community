import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-LAUNCH-01：微信首次登录绑定接口的客户端封装。
 *
 * 纯函数部分（响应归一、原生错误消息归类）直接断言；请求部分用替身 fetch
 * 断言路径、方法、带 cookie 的同源请求与 JSON 正文，以及超时 / 断网时的兜底。
 */

import {
	WECHAT_BIND_EMAIL_PATH,
	WECHAT_BIND_MERGE_ERROR_CODES,
	WECHAT_BIND_PHONE_PATH,
	type WeChatBindResult,
	bindWeChatPlaceholderByEmail,
	bindWeChatPlaceholderByPhone,
	classifyProofRejection,
	parseWeChatBindResponse,
} from "@community/lib-client/auth/wechat-bind-api";

const jsonResponse = (
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", ...headers },
	});

describe("classifyProofRejection（原生消息 → 错误码）", () => {
	it.each([
		["Invalid OTP", 400, "INVALID_OTP"],
		["OTP not found", 400, "INVALID_OTP"],
		["OTP expired", 400, "OTP_EXPIRED"],
		["Too many attempts", 403, "TOO_MANY_ATTEMPTS"],
		["invalid email or password", 401, "INVALID_CREDENTIALS"],
		["Credential account not found", 401, "INVALID_CREDENTIALS"],
		["email is not verified", 403, "EMAIL_NOT_VERIFIED"],
		["something new", 400, "PROOF_REJECTED"],
		[undefined, 401, "INVALID_CREDENTIALS"],
		[undefined, 500, "PROOF_REJECTED"],
		["", 500, "PROOF_REJECTED"],
	])("%j (HTTP %i) → %s", (reason, status, expected) => {
		expect(classifyProofRejection(reason, status)).toBe(expected);
	});
});

describe("parseWeChatBindResponse（响应归一）", () => {
	it("合并成功", () => {
		const result = parseWeChatBindResponse(
			jsonResponse(200, {
				status: true,
				merged: true,
				user: { id: "user-x" },
			}),
			{ status: true, merged: true, user: { id: "user-x" } },
		);

		expect(result).toEqual({
			data: { merged: true, userId: "user-x", mergeError: undefined },
		});
	});

	it("号码挂到当前账号（未合并）", () => {
		const response = jsonResponse(200, {
			status: true,
			merged: false,
			user: { id: "user-p" },
		});

		expect(
			parseWeChatBindResponse(response, {
				status: true,
				merged: false,
				user: { id: "user-p" },
			}),
		).toEqual({
			data: { merged: false, userId: "user-p", mergeError: undefined },
		});
	});

	it("已登录原账号但合并未完成：mergeError 原样带回；未知取值归一为 MERGE_FAILED", () => {
		const body = (mergeError: string) => ({
			status: true,
			merged: false,
			mergeError,
			user: { id: "user-x" },
		});

		expect(
			parseWeChatBindResponse(
				jsonResponse(200, body("PLACEHOLDER_HAS_DATA")),
				body("PLACEHOLDER_HAS_DATA"),
			),
		).toEqual({
			data: {
				merged: false,
				userId: "user-x",
				mergeError: "PLACEHOLDER_HAS_DATA",
			},
		});
		expect(
			parseWeChatBindResponse(
				jsonResponse(200, body("SOMETHING_NEW")),
				body("SOMETHING_NEW"),
			),
		).toEqual({
			data: {
				merged: false,
				userId: "user-x",
				mergeError: "MERGE_FAILED",
			},
		});
	});

	it("凭据不成立：细分错误码 + 原生消息", () => {
		const body = {
			status: false,
			code: "PROOF_REJECTED",
			reason: "OTP expired",
		};

		expect(parseWeChatBindResponse(jsonResponse(400, body), body)).toEqual({
			error: { code: "OTP_EXPIRED", message: "OTP expired" },
		});
	});

	it("限流：无论服务端给 RATE_LIMITED 还是 PROOF_REJECTED，429 一律归类为 RATE_LIMITED 并保留等待秒数", () => {
		const rateLimitedBody = {
			status: false,
			code: "RATE_LIMITED",
			reason: "Too many requests",
		};
		expect(
			parseWeChatBindResponse(
				jsonResponse(429, rateLimitedBody, { "Retry-After": "42" }),
				rateLimitedBody,
			),
		).toEqual({
			error: {
				code: "RATE_LIMITED",
				message: "Too many requests",
				retryAfter: 42,
			},
		});

		const legacyProofBody = {
			status: false,
			code: "PROOF_REJECTED",
			reason: "Too many requests",
		};
		expect(
			parseWeChatBindResponse(
				jsonResponse(429, legacyProofBody, { "X-Retry-After": "19" }),
				legacyProofBody,
			),
		).toEqual({
			error: {
				code: "RATE_LIMITED",
				message: "Too many requests",
				retryAfter: 19,
			},
		});

		expect(
			parseWeChatBindResponse(jsonResponse(429, { error: "slow down" }), {
				error: "slow down",
			}),
		).toEqual({
			error: { code: "RATE_LIMITED", message: "too many requests" },
		});
	});

	it.each([
		"INVALID_REQUEST",
		"INVALID_PHONE_NUMBER",
		"UNAUTHENTICATED",
		"NOT_WECHAT_PLACEHOLDER",
		"TWO_FACTOR_REQUIRED",
	])("入口错误 %s 原样透出", (code) => {
		const body = { status: false, code };

		expect(parseWeChatBindResponse(jsonResponse(409, body), body)).toEqual({
			error: { code, message: code },
		});
	});

	it("响应不符合约定（非 JSON / 未知码）→ UNKNOWN，不抛错", () => {
		expect(
			parseWeChatBindResponse(
				new Response("<html>bad gateway</html>", { status: 502 }),
				null,
			),
		).toEqual({ error: { code: "UNKNOWN", message: "HTTP 502" } });
		expect(
			parseWeChatBindResponse(
				jsonResponse(500, { status: false, code: "WEIRD" }),
				{
					status: false,
					code: "WEIRD",
				},
			),
		).toEqual({ error: { code: "UNKNOWN", message: "WEIRD" } });
	});

	it("2xx 但缺用户 → 按未知处理（不把残缺响应当成功）", () => {
		expect(
			parseWeChatBindResponse(
				jsonResponse(200, { status: true, merged: true }),
				{ status: true, merged: true },
			),
		).toMatchObject({ error: { code: "UNKNOWN" } });
	});
});

describe("请求封装", () => {
	const fetchMock = vi.fn();

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
		fetchMock.mockReset();
	});

	const stubFetch = () => vi.stubGlobal("fetch", fetchMock);

	it("手机号绑定：POST /api/auth/wechat/bind-phone，同源带 cookie，JSON 正文", async () => {
		stubFetch();
		fetchMock.mockResolvedValue(
			jsonResponse(200, {
				status: true,
				merged: true,
				user: { id: "user-x" },
			}),
		);

		const result = await bindWeChatPlaceholderByPhone({
			phoneNumber: "+8613800000000",
			code: "123456",
		});

		expect(result).toEqual({
			data: { merged: true, userId: "user-x", mergeError: undefined },
		});
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe(WECHAT_BIND_PHONE_PATH);
		expect(WECHAT_BIND_PHONE_PATH).toBe("/api/auth/wechat/bind-phone");
		expect(init.method).toBe("POST");
		expect(init.credentials).toBe("same-origin");
		expect(JSON.parse(init.body as string)).toEqual({
			phoneNumber: "+8613800000000",
			code: "123456",
		});
	});

	it("邮箱绑定：POST /api/auth/wechat/bind-email", async () => {
		stubFetch();
		fetchMock.mockResolvedValue(
			jsonResponse(200, {
				status: true,
				merged: false,
				mergeError: "PLACEHOLDER_HAS_DATA",
				user: { id: "user-x" },
			}),
		);

		const result = await bindWeChatPlaceholderByEmail({
			email: "a@example.com",
			password: "pw",
		});

		expect(result).toEqual({
			data: {
				merged: false,
				userId: "user-x",
				mergeError: "PLACEHOLDER_HAS_DATA",
			},
		});
		expect(fetchMock.mock.calls[0][0]).toBe(WECHAT_BIND_EMAIL_PATH);
	});

	it("断网 → NETWORK_ERROR", async () => {
		stubFetch();
		fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

		const result: WeChatBindResult = await bindWeChatPlaceholderByPhone({
			phoneNumber: "+8613800000000",
			code: "123456",
		});

		expect(result).toEqual({
			error: { code: "NETWORK_ERROR", message: "Failed to fetch" },
		});
	});

	it("15 秒没有响应 → TIMEOUT，底层请求被取消", async () => {
		vi.useFakeTimers();
		stubFetch();
		fetchMock.mockImplementation(
			(_url: string, init: RequestInit) =>
				new Promise<Response>((_resolve, reject) => {
					init.signal?.addEventListener("abort", () =>
						reject(
							new DOMException(
								"The operation was aborted.",
								"AbortError",
							),
						),
					);
				}),
		);

		const pending = bindWeChatPlaceholderByPhone({
			phoneNumber: "+8613800000000",
			code: "123456",
		});
		await vi.advanceTimersByTimeAsync(15_000);

		await expect(pending).resolves.toEqual({
			error: { code: "TIMEOUT", message: "request timed out" },
		});
	});

	it("合并错误码清单与服务端一致（含 MERGE_FAILED）", () => {
		expect([...WECHAT_BIND_MERGE_ERROR_CODES]).toEqual([
			"NOT_PLACEHOLDER",
			"PLACEHOLDER_HAS_PHONE",
			"PLACEHOLDER_HAS_NO_WECHAT_ACCOUNT",
			"PLACEHOLDER_HAS_OTHER_LOGIN_METHODS",
			"SAME_ACCOUNT",
			"PLACEHOLDER_GONE",
			"TARGET_NOT_FOUND",
			"PLACEHOLDER_HAS_DATA",
			"MERGE_FAILED",
		]);
	});
});
