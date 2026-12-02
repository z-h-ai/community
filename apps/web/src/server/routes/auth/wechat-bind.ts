import { rateLimit, rateLimitClientIp } from "@/server/middleware/rate-limit";
import { auth } from "@community/lib-server/auth";
import {
	WeChatMergeError,
	assessWeChatPlaceholder,
	mergeWeChatPlaceholderInto,
} from "@community/lib-server/auth/lib/wechat-account-merge";
import { shouldRegisterWeChatOAuth } from "@community/lib-server/auth/lib/wechat-login-flag";
import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";
import { normalizePhoneNumber } from "@community/lib-shared/utils/phone-format";
import { validateFullPhoneNumber } from "@community/lib-shared/utils/phone-validation";
import { APIError } from "better-auth/api";
import type { Context } from "hono";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * 微信首次登录的账号绑定接口（WX-LAUNCH-01）。
 *
 * 第一次用微信登录会先得到一个「临时账号」（占位邮箱、没有手机号），用户在
 * /auth/bind-phone 证明「我是谁」之后才能继续。两个接口都要求当前登录的正是
 * 这样一个临时账号，并用 better-auth 原生端点校验凭据：
 *
 *  POST /auth/wechat/bind-phone  { phoneNumber, code }
 *    - 手机号还没有账号：等价于原生「绑定手机号」，号码挂到临时账号上；
 *    - 手机号已有账号：原生「验证码登录」校验验证码并给原账号签发会话，
 *      再把临时账号并入原账号（见 lib/wechat-account-merge.ts）。
 *  POST /auth/wechat/bind-email  { email, password }
 *    原生「邮箱密码登录」校验后把临时账号并入该邮箱账号——给只用邮箱注册、
 *    没有手机号的老用户用。
 *
 * 校验凭据的始终是原生端点：这里不自己比对验证码或密码，原生的次数限制、
 * 邮箱验证要求、会话签发全部沿用。端点通过后响应里的 Set-Cookie 原样带回。
 */

const POST_BODY_LIMIT = 4096;

/** 错误码 → 客户端据此给文案；reason 是原生端点的英文消息，只用于区分细类 */
export type WeChatBindErrorCode =
	| "INVALID_REQUEST"
	| "INVALID_PHONE_NUMBER"
	| "UNAUTHENTICATED"
	| "NOT_WECHAT_PLACEHOLDER"
	| "TWO_FACTOR_REQUIRED"
	| "RATE_LIMITED"
	| "PROOF_REJECTED";

const httpStatusOf = (error: APIError): number => {
	if (typeof error.status === "number") {
		return error.status;
	}
	const named: Record<string, number> = {
		BAD_REQUEST: 400,
		UNAUTHORIZED: 401,
		FORBIDDEN: 403,
		NOT_FOUND: 404,
		CONFLICT: 409,
		TOO_MANY_REQUESTS: 429,
	};
	return named[String(error.status)] ?? 500;
};

type ProofOutcome =
	| { ok: true; response: Response; userId: string }
	/** 凭据不成立（非 2xx / 抛错 / 缺少 user.id） */
	| { ok: false; kind: "rejected"; response: Response }
	/** 邮箱密码已通过但原账号开了两步验证：不透传其清 cookie 响应，保留当前临时会话 */
	| { ok: false; kind: "two_factor"; response: Response };

/** 调原生端点：非 2xx 或抛错都算凭据不成立 */
const proveWithAuthEndpoint = async (
	call: () => Promise<Response>,
): Promise<ProofOutcome> => {
	let response: Response;
	try {
		response = await call();
	} catch (error) {
		if (error instanceof APIError) {
			return {
				ok: false,
				kind: "rejected",
				response: Response.json(
					{ message: error.body?.message ?? "request failed" },
					{ status: httpStatusOf(error) },
				),
			};
		}
		throw error;
	}
	if (!response.ok) {
		return { ok: false, kind: "rejected", response };
	}
	const body = (await response
		.clone()
		.json()
		.catch(() => null)) as {
		user?: { id?: unknown };
		twoFactorRedirect?: unknown;
	} | null;
	if (body?.twoFactorRedirect === true) {
		return { ok: false, kind: "two_factor", response };
	}
	const userId = body?.user?.id;
	if (typeof userId !== "string" || !userId) {
		return { ok: false, kind: "rejected", response };
	}
	return { ok: true, response, userId };
};

/** 原生端点刚签发的会话就在 proof.response 的 Set-Cookie 里，必须带回 */
const cookieHeaders = (source: Response): Headers => {
	const headers = new Headers({ "Cache-Control": "no-store" });
	for (const cookie of source.headers.getSetCookie?.() ?? []) {
		headers.append("set-cookie", cookie);
	}
	return headers;
};

/**
 * 统一的 JSON 响应：状态码由运行期决定（沿用原生端点的 4xx），默认不缓存。
 * headers 传 Headers 实例，多条 Set-Cookie 会逐条带回。
 */
const respond = (
	c: Context,
	status: number,
	payload: unknown,
	headers: Headers = new Headers({ "Cache-Control": "no-store" }),
): Response =>
	c.json(payload, { status: status as ContentfulStatusCode, headers });

const reject = (
	c: Context,
	code: WeChatBindErrorCode,
	status: number,
	extra: Record<string, unknown> = {},
): Response => respond(c, status, { status: false, code, ...extra });

/** 凭据不成立：状态码与重试秒数沿用原生响应（better-auth 发 X-Retry-After），正文统一错误码 */
const rejectProof = async (c: Context, response: Response) => {
	const data = (await response.json().catch(() => null)) as {
		message?: unknown;
	} | null;
	const reason = typeof data?.message === "string" ? data.message : "";
	const headers = new Headers({ "Cache-Control": "no-store" });
	const retryAfter =
		response.headers.get("retry-after") ??
		response.headers.get("x-retry-after");
	if (retryAfter) {
		headers.set("Retry-After", retryAfter);
	}
	const status = response.ok ? 400 : response.status;
	const code: WeChatBindErrorCode =
		status === 429 ? "RATE_LIMITED" : "PROOF_REJECTED";
	return respond(
		c,
		status,
		{
			status: false,
			code,
			...(reason ? { reason } : {}),
		},
		headers,
	);
};

const handleFailedProof = (
	c: Context,
	proof: Extract<ProofOutcome, { ok: false }>,
) =>
	proof.kind === "two_factor"
		? reject(c, "TWO_FACTOR_REQUIRED", 409)
		: rejectProof(c, proof.response);

/** 同源校验：带 Origin 的请求必须与本站 host 一致（Cookie 为 Lax，这里再兜一层） */
const isSameOriginRequest = (c: Context): boolean => {
	const origin = c.req.header("origin");
	if (!origin) {
		return true;
	}
	const forwardedHost = c.req.header("x-forwarded-host");
	const host = (
		forwardedHost
			? forwardedHost.split(",")[0]?.trim()
			: (c.req.header("host") ?? new URL(c.req.url).host)
	)?.toLowerCase();
	try {
		return Boolean(host) && new URL(origin).host.toLowerCase() === host;
	} catch {
		return false;
	}
};

const readJsonBody = async (
	c: Context,
): Promise<Record<string, unknown> | null> => {
	const raw = await c.req.text();
	if (raw.length > POST_BODY_LIMIT) {
		return null;
	}
	const parsed = JSON.parse(raw) as unknown;
	return parsed && typeof parsed === "object"
		? (parsed as Record<string, unknown>)
		: null;
};

/**
 * 当前登录用户必须是可合并的微信临时账号。
 * 开关关闭时整组接口 404（与微信 OAuth 路由同进退）。
 */
const requireWeChatPlaceholder = async (
	c: Context,
): Promise<
	{ ok: true; userId: string } | { ok: false; response: Response }
> => {
	if (!shouldRegisterWeChatOAuth()) {
		return { ok: false, response: await c.notFound() };
	}
	if (!isSameOriginRequest(c)) {
		return { ok: false, response: reject(c, "INVALID_REQUEST", 403) };
	}

	let session: {
		user?: {
			id?: string;
			email?: string | null;
			phoneNumber?: string | null;
		};
	} | null = null;
	try {
		session = await auth.api.getSession({ headers: c.req.raw.headers });
	} catch (error) {
		logger.error("[WECHAT_AUTH] bind: failed to read session", error);
	}
	const user = session?.user;
	if (!user?.id) {
		return { ok: false, response: reject(c, "UNAUTHENTICATED", 401) };
	}

	const accounts = await db.account.findMany({
		where: { userId: user.id },
		select: { providerId: true, accountId: true },
	});
	const assessment = assessWeChatPlaceholder(
		{ email: user.email ?? "", phoneNumber: user.phoneNumber ?? null },
		accounts,
	);
	if (!assessment.ok) {
		return {
			ok: false,
			response: reject(c, "NOT_WECHAT_PLACEHOLDER", 409),
		};
	}
	return { ok: true, userId: user.id };
};

const bindResult = (
	c: Context,
	payload: {
		merged: boolean;
		user: { id: string };
		mergeError?: string;
	},
	proof: Extract<ProofOutcome, { ok: true }>,
): Response =>
	respond(
		c,
		200,
		{ status: true, ...payload },
		cookieHeaders(proof.response),
	);

/**
 * 临时账号并入原账号。并入不了也不把人挡在外面：原生端点已经给原账号签发了
 * 会话，照常带回，用 mergeError 让客户端如实提示。
 */
const mergeOrReport = async (
	c: Context,
	params: { placeholderId: string; targetUserId: string },
	proof: Extract<ProofOutcome, { ok: true }>,
): Promise<Response> => {
	if (params.placeholderId === params.targetUserId) {
		return bindResult(
			c,
			{ merged: false, user: { id: params.targetUserId } },
			proof,
		);
	}
	try {
		await mergeWeChatPlaceholderInto(params);
	} catch (error) {
		if (error instanceof WeChatMergeError) {
			logger.warn(
				`[WECHAT_AUTH] bind: placeholder not merged (${error.message})`,
			);
			return bindResult(
				c,
				{
					merged: false,
					mergeError: error.code,
					user: { id: params.targetUserId },
				},
				proof,
			);
		}
		logger.error("[WECHAT_AUTH] bind: merge failed", error);
		return bindResult(
			c,
			{
				merged: false,
				mergeError: "MERGE_FAILED",
				user: { id: params.targetUserId },
			},
			proof,
		);
	}
	return bindResult(
		c,
		{ merged: true, user: { id: params.targetUserId } },
		proof,
	);
};

// 额度只拦脚本：真正的凭据校验（验证码次数、密码）在原生端点里。会场全员共用
// 出口 IP，手机号通道放宽到与原生验证接口同量级；邮箱通道是密码尝试，收紧。
const bindPhoneRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	maxRequests: 600,
	keyGenerator: (c) => `wechat-bind-phone:${rateLimitClientIp(c)}`,
});

const bindEmailRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	maxRequests: 20,
	keyGenerator: (c) => `wechat-bind-email:${rateLimitClientIp(c)}`,
});

export const wechatBindRouter = new Hono()
	.post("/auth/wechat/bind-phone", bindPhoneRateLimit, async (c) => {
		const placeholder = await requireWeChatPlaceholder(c);
		if (!placeholder.ok) {
			return placeholder.response;
		}

		const body = await readJsonBody(c).catch(() => null);
		const phoneNumber = body?.phoneNumber;
		const code = body?.code;
		if (typeof phoneNumber !== "string" || typeof code !== "string") {
			return reject(c, "INVALID_REQUEST", 400);
		}
		// 只接受规范写法（如 +8613800138000）。按原样查重：同一个号码的别的写法
		// 既查不到已有账号、也过不了原生查重，会被当成新号码挂到临时账号上。
		if (
			normalizePhoneNumber(phoneNumber) !== phoneNumber ||
			!validateFullPhoneNumber(phoneNumber).isValid
		) {
			return reject(c, "INVALID_PHONE_NUMBER", 400);
		}

		const headers = c.req.raw.headers;
		const existing = await db.user.findUnique({
			where: { phoneNumber },
			select: { id: true },
		});

		// 手机号还没有账号：沿用原生「绑定手机号」，号码挂到临时账号上
		if (!existing) {
			const proof = await proveWithAuthEndpoint(() =>
				auth.api.verifyPhoneNumber({
					body: { phoneNumber, code, updatePhoneNumber: true },
					headers,
					asResponse: true,
				}),
			);
			if (!proof.ok) {
				return handleFailedProof(c, proof);
			}
			return bindResult(
				c,
				{ merged: false, user: { id: placeholder.userId } },
				proof,
			);
		}

		// 手机号已有账号：原生「验证码登录」校验验证码并以原账号身份签发会话
		const proof = await proveWithAuthEndpoint(() =>
			auth.api.verifyPhoneNumber({
				body: { phoneNumber, code },
				headers,
				asResponse: true,
			}),
		);
		if (!proof.ok) {
			return handleFailedProof(c, proof);
		}
		return mergeOrReport(
			c,
			{ placeholderId: placeholder.userId, targetUserId: proof.userId },
			proof,
		);
	})
	.post("/auth/wechat/bind-email", bindEmailRateLimit, async (c) => {
		const placeholder = await requireWeChatPlaceholder(c);
		if (!placeholder.ok) {
			return placeholder.response;
		}

		const body = await readJsonBody(c).catch(() => null);
		const email = body?.email;
		const password = body?.password;
		if (typeof email !== "string" || typeof password !== "string") {
			return reject(c, "INVALID_REQUEST", 400);
		}

		const proof = await proveWithAuthEndpoint(() =>
			auth.api.signInEmail({
				body: { email, password },
				headers: c.req.raw.headers,
				asResponse: true,
			}),
		);
		if (!proof.ok) {
			return handleFailedProof(c, proof);
		}
		return mergeOrReport(
			c,
			{ placeholderId: placeholder.userId, targetUserId: proof.userId },
			proof,
		);
	});
