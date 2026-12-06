import { config } from "@community/config";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyUploadToken } from "../../storage/upload-token";

/**
 * COM-3：signed-upload-url 改为按用途分配服务端 key。
 *
 * 此前 query 接受 bucket/path（客户端自报 key）：公开回读地址暴露 key，任何登
 * 录用户都能申请指向同一 key 的上传地址，原地覆盖别人文件。本文件锁定：
 * strict schema 拒绝 bucket/path 等未知字段、purpose 必填、活动用途必须带
 * eventId；local driver 下 signedUrl 是带令牌的同源 PUT 地址且 publicUrl 不带
 * query；S3 下签名请求的 key 只能是服务端分配结果，绝不含客户端字符串；密钥
 * 未配置时 local 分支 fail closed（500）。
 */

vi.mock("@community/lib-server/database/prisma", () => ({ db: {} }));

const storageMock = vi.hoisted(() => ({
	getSignedUploadUrl: vi.fn(
		async (path: string) => `https://s3.example.com/signed/${path}`,
	),
	uploadFileToS3: vi.fn(async () => undefined),
	deleteFileFromS3: vi.fn(async () => undefined),
}));

vi.mock("@community/lib-server/storage", () => storageMock);

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: "user-1" });
		await next();
	},
}));

const bucket = config.storage.bucketNames.public;

const routerP = async () => {
	const { uploadsRouter } = await import("../uploads");
	return uploadsRouter;
};

const post = async (query: Record<string, string>) => {
	const searchParams = new URLSearchParams(query);
	const router = await routerP();
	return router.request(`/uploads/signed-upload-url?${searchParams}`, {
		method: "POST",
	});
};

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("uploads signed-upload-url（COM-3 按用途分配）", () => {
	it("query 自报 bucket+path（旧 schema 合法形态，无 purpose）→ 400（客户端不再选择对象 key）", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		// 修复前端点要求 bucket+path（purpose 不存在、未知字段被忽略），攻击请求
		// 必须对旧 schema 也合法：缺 bucket/path 会被旧代码以「缺参」拒收，验不
		// 出重新接受自报 path 的回归
		const response = await post({
			bucket: bucket,
			path: "public/victim.png",
			contentType: "image/png",
		});
		expect(response.status).toBe(400);
	});

	it("query 自报 purpose+bucket+path → 400（兼容「要求 purpose 但仍听 path」的回归形态）", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const response = await post({
			purpose: "image",
			bucket: bucket,
			path: "public/victim.png",
			contentType: "image/png",
		});
		expect(response.status).toBe(400);
	});

	// bucket + path 齐全才对修复前 schema 合法：旧代码会签发指向该 path 的地址
	it("query 自报 bucket → 400（桶固定 public）", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const response = await post({
			purpose: "image",
			contentType: "image/png",
			bucket: "community-dev-public",
			path: "legacy/other-bucket.png",
		});
		expect(response.status).toBe(400);
	});

	it("缺 purpose → 400", async () => {
		const response = await post({ contentType: "image/png" });
		expect(response.status).toBe(400);
	});

	it("活动用途（event-photo）缺 eventId → 400", async () => {
		const response = await post({ purpose: "event-photo" });
		expect(response.status).toBe(400);
	});

	it("local driver：200，path 匹配用途模板，signedUrl 带令牌，publicUrl 无 query", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const response = await post({
			purpose: "image",
			contentType: "image/png",
		});
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			signedUrl: string;
			publicUrl: string;
			path: string;
		};

		expect(body.path).toMatch(
			/^public\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/,
		);
		expect(body.publicUrl).toBe(`/api/uploads/file/${bucket}/${body.path}`);
		expect(body.publicUrl.includes("?")).toBe(false);

		const [base, tokenPart] = body.signedUrl.split("?t=");
		expect(base).toBe(`/api/uploads/file/${bucket}/${body.path}`);
		// 令牌绑定会话用户（mock authMiddleware 固定 user-1）
		expect(verifyUploadToken(bucket, body.path, "user-1", tokenPart)).toBe(
			true,
		);
	});

	it("local driver：avatar 用途的 path 带会话用户 id 前缀", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const response = await post({
			purpose: "avatar",
			contentType: "image/png",
		});
		expect(response.status).toBe(200);
		const body = (await response.json()) as { path: string };
		expect(body.path.startsWith("user-1-")).toBe(true);
	});

	it("S3 driver：签名请求的 key 等于分配结果，不含任何客户端字符串", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "s3");
		vi.stubEnv("S3_ENDPOINT", "https://s3.example.com");
		vi.stubEnv("S3_ACCESS_KEY_ID", "test-access-key");
		vi.stubEnv("S3_SECRET_ACCESS_KEY", "test-secret-key");
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");

		const response = await post({
			purpose: "image",
			contentType: "image/png",
			// 客户端唯一还能影响 key 的字段是 filename（扩展名兜底）与 contentType：
			// 用 marker 断言这些字符串不会出现在分配的 key 里
			filename: "attacker-marker.webp",
		});
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			signedUrl: string;
			publicUrl: string;
			path: string;
		};

		expect(storageMock.getSignedUploadUrl).toHaveBeenCalledTimes(1);
		const [signedPath, options] = storageMock.getSignedUploadUrl.mock
			.calls[0] as [string, { bucket: string; contentType?: string }];
		expect(signedPath).toBe(body.path);
		expect(options.bucket).toBe(bucket);
		expect(signedPath).not.toContain("attacker-marker");
		// 扩展名由 contentType（image/png）决定，filename 的 .webp 不生效
		expect(signedPath).toMatch(
			/^public\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/,
		);
		expect(body.signedUrl).toBe(
			`https://s3.example.com/signed/${body.path}`,
		);
		expect(body.publicUrl).toContain(body.path);
	});

	it("local driver 无 BETTER_AUTH_SECRET → 500（fail closed，不下发无令牌地址）", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("BETTER_AUTH_SECRET", "");
		const response = await post({
			purpose: "image",
			contentType: "image/png",
		});
		expect(response.status).toBe(500);
	});
});
