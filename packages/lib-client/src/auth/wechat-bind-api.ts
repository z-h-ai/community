/**
 * 微信首次登录的账号绑定请求（WX-LAUNCH-01）。
 *
 * 对接 apps/web/src/server/routes/auth/wechat-bind.ts。请求用原生 fetch（同源、
 * 带_cookie），这里只负责：超时兜底、把服务端的响应归一成 { data | error }、
 * 把原生端点的英文错误消息归类成稳定的错误码供页面选文案。
 */

export const WECHAT_BIND_PHONE_PATH = "/api/auth/wechat/bind-phone";
export const WECHAT_BIND_EMAIL_PATH = "/api/auth/wechat/bind-email";

/**
 * MERGE_* 与服务端 lib/wechat-account-merge.ts 的 WeChatMergeErrorCode 一致；
 * MERGE_FAILED 是接口对未知异常的统称。
 */
export const WECHAT_BIND_MERGE_ERROR_CODES = [
	"NOT_PLACEHOLDER",
	"PLACEHOLDER_HAS_PHONE",
	"PLACEHOLDER_HAS_NO_WECHAT_ACCOUNT",
	"PLACEHOLDER_HAS_OTHER_LOGIN_METHODS",
	"SAME_ACCOUNT",
	"PLACEHOLDER_GONE",
	"TARGET_NOT_FOUND",
	"PLACEHOLDER_HAS_DATA",
	"MERGE_FAILED",
] as const;

export type WeChatBindMergeErrorCode =
	(typeof WECHAT_BIND_MERGE_ERROR_CODES)[number];

export type WeChatBindErrorCode =
	/** 请求体不合法 / 跨站 / 手机号不是规范写法 */
	| "INVALID_REQUEST"
	| "INVALID_PHONE_NUMBER"
	/** 当前没有登录态 */
	| "UNAUTHENTICATED"
	/** 当前登录的不是微信临时账号（已经绑过，或在别处完成了绑定） */
	| "NOT_WECHAT_PLACEHOLDER"
	| "INVALID_OTP"
	| "OTP_EXPIRED"
	| "TOO_MANY_ATTEMPTS"
	| "INVALID_CREDENTIALS"
	| "EMAIL_NOT_VERIFIED"
	| "TWO_FACTOR_REQUIRED"
	| "RATE_LIMITED"
	| "TIMEOUT"
	| "NETWORK_ERROR"
	| "PROOF_REJECTED"
	| "UNKNOWN";

export interface WeChatBindSuccess {
	/** true = 微信已并入已有账号；false = 号码挂到了当前账号上 */
	merged: boolean;
	/** 绑定完成后浏览器登录的账号 */
	userId: string;
	/** 有值表示已经登录原账号、但临时账号没能并入 */
	mergeError?: WeChatBindMergeErrorCode;
}

export interface WeChatBindError {
	code: WeChatBindErrorCode;
	message: string;
	retryAfter?: number;
}

export type WeChatBindResult =
	| { data: WeChatBindSuccess }
	| { error: WeChatBindError };

const BIND_TIMEOUT_MS = 15000;

/**
 * 原生端点的英文消息 → 细分错误码（消息文本取自 better-auth 1.4.18 的
 * PHONE_NUMBER_ERROR_CODES / BASE_ERROR_CODES，按小写包含匹配）。
 */
export function classifyProofRejection(
	reason: string | undefined,
	httpStatus: number,
): WeChatBindErrorCode {
	const text = (reason ?? "").toLowerCase();
	if (text.includes("otp expired")) return "OTP_EXPIRED";
	if (text.includes("too many attempts")) return "TOO_MANY_ATTEMPTS";
	if (text.includes("invalid otp") || text.includes("otp not found")) {
		return "INVALID_OTP";
	}
	if (text.includes("not verified")) return "EMAIL_NOT_VERIFIED";
	if (
		text.includes("invalid email or password") ||
		text.includes("user not found") ||
		text.includes("credential account not found") ||
		text.includes("failed to create session")
	) {
		return "INVALID_CREDENTIALS";
	}
	if (text) return "PROOF_REJECTED";
	return httpStatus === 401 ? "INVALID_CREDENTIALS" : "PROOF_REJECTED";
}

const isMergeErrorCode = (value: unknown): value is WeChatBindMergeErrorCode =>
	typeof value === "string" &&
	(WECHAT_BIND_MERGE_ERROR_CODES as readonly string[]).includes(value);

interface BindResponse {
	status?: unknown;
	code?: unknown;
	reason?: unknown;
	merged?: unknown;
	user?: { id?: unknown };
	mergeError?: unknown;
}

/** 把接口响应归一成 { data | error }；响应形状不符合约定一律按 UNKNOWN */
export function parseWeChatBindResponse(
	response: {
		ok: boolean;
		status: number;
		headers: { get(name: string): string | null };
	},
	body: BindResponse | null,
): WeChatBindResult {
	const retryAfterHeader =
		response.headers.get("retry-after") ??
		response.headers.get("x-retry-after");
	const retryAfter = retryAfterHeader
		? Number.parseInt(retryAfterHeader, 10)
		: Number.NaN;

	if (
		response.ok &&
		body?.status === true &&
		typeof body.user?.id === "string" &&
		body.user.id
	) {
		const mergeError = body.mergeError;
		return {
			data: {
				merged: body.merged === true,
				userId: body.user.id,
				mergeError: mergeError
					? isMergeErrorCode(mergeError)
						? mergeError
						: "MERGE_FAILED"
					: undefined,
			},
		};
	}

	const code = body?.code;
	if (response.status === 429 || code === "RATE_LIMITED") {
		return {
			error: {
				code: "RATE_LIMITED",
				message:
					typeof body?.reason === "string" && body.reason
						? body.reason
						: "too many requests",
				...(Number.isFinite(retryAfter) ? { retryAfter } : {}),
			},
		};
	}
	if (code === "PROOF_REJECTED") {
		const classified = classifyProofRejection(
			typeof body?.reason === "string" ? body.reason : undefined,
			response.status,
		);
		return {
			error: {
				code: classified,
				message:
					typeof body?.reason === "string"
						? body.reason
						: "proof rejected",
				...(Number.isFinite(retryAfter) ? { retryAfter } : {}),
			},
		};
	}
	const passthrough: WeChatBindErrorCode[] = [
		"INVALID_REQUEST",
		"INVALID_PHONE_NUMBER",
		"UNAUTHENTICATED",
		"NOT_WECHAT_PLACEHOLDER",
		"TWO_FACTOR_REQUIRED",
	];
	return {
		error: {
			code: passthrough.includes(code as WeChatBindErrorCode)
				? (code as WeChatBindErrorCode)
				: "UNKNOWN",
			message:
				typeof code === "string" ? code : `HTTP ${response.status}`,
		},
	};
}

const postBind = async (
	path: string,
	payload: Record<string, unknown>,
): Promise<WeChatBindResult> => {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), BIND_TIMEOUT_MS);
	try {
		const response = await fetch(path, {
			method: "POST",
			credentials: "same-origin",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: controller.signal,
		});
		const body = (await response
			.json()
			.catch(() => null)) as BindResponse | null;
		return parseWeChatBindResponse(response, body);
	} catch (error) {
		if (controller.signal.aborted) {
			return { error: { code: "TIMEOUT", message: "request timed out" } };
		}
		return {
			error: {
				code: "NETWORK_ERROR",
				message:
					error instanceof Error ? error.message : "network error",
			},
		};
	} finally {
		clearTimeout(timer);
	}
};

/** 手机号验证码绑定：号码没账号 → 挂到当前账号；已有账号 → 并入该账号 */
export const bindWeChatPlaceholderByPhone = (input: {
	phoneNumber: string;
	code: string;
}): Promise<WeChatBindResult> => postBind(WECHAT_BIND_PHONE_PATH, input);

/** 邮箱密码绑定：并入该邮箱账号（给只用邮箱注册、没有手机号的老用户） */
export const bindWeChatPlaceholderByEmail = (input: {
	email: string;
	password: string;
}): Promise<WeChatBindResult> => postBind(WECHAT_BIND_EMAIL_PATH, input);
