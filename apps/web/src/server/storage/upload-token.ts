/**
 * COM-3：local driver 直传 PUT 的定位令牌（v2 带过期并绑定用户）。
 *
 * S3 的 signed URL 自带签名与过期，local driver 的 PUT 只是同源路由，没有任何
 * 签名——只要通过路径校验，任何登录用户可写任意路径。分配端点（signed-upload-url）
 * 在 local 分支下发 HMAC 令牌，PUT 端点验签后才落盘。无状态、不落库：令牌
 * `<expiresAtMs>.<mac>` 的 mac 覆盖 (bucket, path, userId, expiresAt)——泄露的
 * 令牌只在 10 分钟内、只对签发用户这次分配到的 key 有效（key 是服务端刚分配的
 * 随机名，拿到令牌也只能写它自己的对象）。
 */
import { createHmac, timingSafeEqual } from "node:crypto";

// 版本前缀：换输入格式时升版本号，旧令牌自然全部失效
const UPLOAD_TOKEN_CONTEXT = "community-upload-token-v2";

/** 令牌有效期：签发后 10 分钟内可用（与 S3 预签名 URL 的时效同量级） */
export const UPLOAD_TOKEN_TTL_MS = 10 * 60 * 1000;

/**
 * 与 better-auth 同序的密钥解析：BETTER_AUTH_SECRET 优先，其次 AUTH_SECRET。
 * 每个 key 各自 trim 后为空视为未配置，落到下一个
 */
const getUploadTokenSecret = (): string | null => {
	for (const key of ["BETTER_AUTH_SECRET", "AUTH_SECRET"] as const) {
		const candidate = process.env[key]?.trim() ?? "";
		if (candidate.length > 0) {
			return candidate;
		}
	}
	return null;
};

const computeMac = (
	secret: string,
	bucket: string,
	path: string,
	userId: string,
	expiresAtMs: number,
): string =>
	createHmac("sha256", secret)
		.update(
			`${UPLOAD_TOKEN_CONTEXT}\n${bucket}/${path}\n${userId}\n${expiresAtMs}`,
		)
		.digest("base64url");

/** 令牌的 mac 部分做等长 timingSafeEqual，避免逐字节比较泄漏前缀匹配信息 */
const macEquals = (expected: string, provided: string): boolean => {
	const expectedBytes = Buffer.from(expected, "utf8");
	const providedBytes = Buffer.from(provided, "utf8");
	if (expectedBytes.length !== providedBytes.length) {
		return false;
	}
	return timingSafeEqual(expectedBytes, providedBytes);
};

/**
 * 为 (bucket, path, userId) 签发带过期的上传令牌；未配置密钥时返回 null
 * （调用方必须 fail closed，不能下发无令牌的直传地址）
 */
export const signUploadToken = (
	bucket: string,
	path: string,
	userId: string,
	now = Date.now(),
): string | null => {
	const secret = getUploadTokenSecret();
	if (!secret) {
		return null;
	}
	const expiresAtMs = now + UPLOAD_TOKEN_TTL_MS;
	return `${expiresAtMs}.${computeMac(secret, bucket, path, userId, expiresAtMs)}`;
};

/**
 * 校验直传令牌：令牌缺失/畸形/过期/不属于这个 (bucket, path, userId) 都返回
 * false。过期时间取自令牌本身并参与 mac，调用方无法只改时间戳延期
 */
export const verifyUploadToken = (
	bucket: string,
	path: string,
	userId: string,
	token: string | undefined,
	now = Date.now(),
): boolean => {
	if (!token) {
		return false;
	}
	const secret = getUploadTokenSecret();
	if (!secret) {
		return false;
	}
	const dotIndex = token.indexOf(".");
	if (dotIndex <= 0 || dotIndex === token.length - 1) {
		return false;
	}
	const expiresPart = token.slice(0, dotIndex);
	const macPart = token.slice(dotIndex + 1);
	if (!/^\d+$/.test(expiresPart)) {
		return false;
	}
	const expiresAtMs = Number(expiresPart);
	// 过期（含当刻）即拒绝；时间戳是 mac 输入之一，改数字只会让 mac 对不上
	if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= now) {
		return false;
	}
	return macEquals(
		computeMac(secret, bucket, path, userId, expiresAtMs),
		macPart,
	);
};
