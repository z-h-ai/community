import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	UPLOAD_TOKEN_TTL_MS,
	signUploadToken,
	verifyUploadToken,
} from "../upload-token";

/**
 * COM-3：local driver 直传 PUT 的 (bucket, path, user) 绑定令牌（v2 带过期）。
 *
 * local driver 的 PUT 是同源路由，没有 S3 那样的真签名；signed-upload-url 在
 * local 分支下发 HMAC 令牌，PUT 端点验签后才落盘。令牌格式
 * `<expiresAtMs>.<mac>`，mac 覆盖 bucket/path/userId/expiresAt：泄露的令牌只在
 * 10 分钟内、只对本人这次分配的 key 有效。本文件锁定令牌的绑定性与
 * fail-closed 语义：换 bucket/换 path/换用户/过期/缺令牌/畸形令牌一律无效，
 * 密钥未配置时签发返回 null 且校验恒为 false。
 */

const SECRET = "test-upload-token-secret";
const USER_ID = "user-1";

// process.env 赋 undefined 会落成字符串 "undefined"（不是未设置），所以统一走
// stubEnv：unstubAllEnvs 会把 stub 前不存在的 key 真正删掉
beforeEach(() => {
	vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
});

afterEach(() => {
	vi.unstubAllEnvs();
});

const macOf = (parts: {
	bucket: string;
	path: string;
	userId: string;
	expiresAtMs: number;
}): string =>
	createHmac("sha256", SECRET)
		.update(
			`community-upload-token-v2\n${parts.bucket}/${parts.path}\n${parts.userId}\n${parts.expiresAtMs}`,
		)
		.digest("base64url");

describe("signUploadToken / verifyUploadToken（COM-3 直传令牌 v2）", () => {
	it("sign → verify 同 bucket 同 path 同用户通过（roundtrip）", () => {
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(token).toBeTruthy();
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, token),
		).toBe(true);
	});

	it("令牌格式 `<expiresAtMs>.<mac>`：mac 是 base64url 无 padding，过期时间 ≈ 签发时刻 + TTL", () => {
		const before = Date.now();
		const token = signUploadToken(
			"bucket-a",
			"public/1.png",
			USER_ID,
		) as string;
		const after = Date.now();

		expect(token).toMatch(/^\d+\.[A-Za-z0-9_-]+$/);
		expect(token.endsWith("=")).toBe(false);

		const dotIndex = token.indexOf(".");
		const expiresAtMs = Number(token.slice(0, dotIndex));
		expect(expiresAtMs).toBeGreaterThanOrEqual(
			before + UPLOAD_TOKEN_TTL_MS,
		);
		expect(expiresAtMs).toBeLessThanOrEqual(after + UPLOAD_TOKEN_TTL_MS);
	});

	it("令牌等于对约定输入（版本前缀 + bucket/path + userId + expiresAtMs）的 HMAC-SHA256 base64url", () => {
		const now = 1_700_000_000_000;
		const token = signUploadToken(
			"bucket-a",
			"public/1.png",
			USER_ID,
			now,
		) as string;
		const expiresAtMs = now + UPLOAD_TOKEN_TTL_MS;
		expect(token).toBe(
			`${expiresAtMs}.${macOf({
				bucket: "bucket-a",
				path: "public/1.png",
				userId: USER_ID,
				expiresAtMs,
			})}`,
		);
	});

	it("过期令牌 → false（TTL 边界：最后一毫秒仍有效，expiresAt 当刻失效）", () => {
		const now = 1_700_000_000_000;
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID, now);
		const expiresAtMs = now + UPLOAD_TOKEN_TTL_MS;
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, token, now),
		).toBe(true);
		expect(
			verifyUploadToken(
				"bucket-a",
				"public/1.png",
				USER_ID,
				token,
				expiresAtMs - 1,
			),
		).toBe(true);
		expect(
			verifyUploadToken(
				"bucket-a",
				"public/1.png",
				USER_ID,
				token,
				expiresAtMs,
			),
		).toBe(false);
	});

	it("换用户 → 校验失败（令牌绑定签发时的会话用户）", () => {
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(
			verifyUploadToken("bucket-a", "public/1.png", "user-2", token),
		).toBe(false);
	});

	it("换 path → 校验失败", () => {
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(
			verifyUploadToken("bucket-a", "public/2.png", USER_ID, token),
		).toBe(false);
	});

	it("换 bucket → 校验失败", () => {
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(
			verifyUploadToken("bucket-b", "public/1.png", USER_ID, token),
		).toBe(false);
	});

	it("undefined / 空串 / 畸形令牌（无点、非数字过期、空 mac）→ false", () => {
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, undefined),
		).toBe(false);
		expect(verifyUploadToken("bucket-a", "public/1.png", USER_ID, "")).toBe(
			false,
		);
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, "garbage"),
		).toBe(false);
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, "abc.def"),
		).toBe(false);
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, "123."),
		).toBe(false);
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, ".abc"),
		).toBe(false);
	});

	it("同一密钥下令牌确定，不同密钥下不同（密钥参与签名），跨密钥校验恒 false", () => {
		const tokenA = signUploadToken("bucket-a", "public/1.png", USER_ID);
		vi.stubEnv("BETTER_AUTH_SECRET", "another-secret");
		const tokenB = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(tokenA).not.toBe(tokenB);
		// 用 A 密钥签的令牌在 B 密钥下不可用
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, tokenA),
		).toBe(false);
	});

	it("密钥未配置（空串 / 只含空白）→ sign 返回 null 且 verify 恒为 false（fail closed）", () => {
		// 覆盖 beforeEach 的 stub：空串在密钥检查里与未设置同分支（trim 后为空）
		vi.stubEnv("BETTER_AUTH_SECRET", "");
		expect(signUploadToken("bucket-a", "public/1.png", USER_ID)).toBeNull();
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, "123.abc"),
		).toBe(false);

		// 只含空白等价于未配置
		vi.stubEnv("BETTER_AUTH_SECRET", "   ");
		expect(signUploadToken("bucket-a", "public/1.png", USER_ID)).toBeNull();
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, "123.abc"),
		).toBe(false);
	});

	it("BETTER_AUTH_SECRET 未设置时回退 AUTH_SECRET（与 better-auth 同序）", () => {
		vi.stubEnv("BETTER_AUTH_SECRET", "");
		vi.stubEnv("AUTH_SECRET", "fallback-auth-secret");
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(token).toBeTruthy();
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, token),
		).toBe(true);
	});

	it("BETTER_AUTH_SECRET 与 AUTH_SECRET 同时设置时优先 BETTER_AUTH_SECRET", () => {
		vi.stubEnv("AUTH_SECRET", "fallback-auth-secret");
		const token = signUploadToken("bucket-a", "public/1.png", USER_ID);
		expect(token).toBeTruthy();

		// 若用的是 AUTH_SECRET，切掉它后校验会失败；优先级正确时不受影响
		vi.stubEnv("AUTH_SECRET", "");
		expect(
			verifyUploadToken("bucket-a", "public/1.png", USER_ID, token),
		).toBe(true);
	});
});
