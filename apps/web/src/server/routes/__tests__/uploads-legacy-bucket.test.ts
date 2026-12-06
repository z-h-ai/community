import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { signUploadToken } from "../../storage/upload-token";

/**
 * TC-SHELL-006（DEF-SHELL-005 B3）：错位对象读取回退断言（测试桶）。
 *
 * 桶名收口后，存量对象/请求可能仍带旧桶名 community-dev-public
 * （FINAL-REPORT §五）。修复：uploads.ts 桶解析段把旧桶名作别名归一到当前桶，
 * 读取链（GET 回读 / PUT 直传 / DELETE）对旧桶名请求返回当前桶对象。
 *
 * 全链路走真实 local driver（fs 落盘到 .data/uploads，gitignore 内，测后清理），
 * 仅 mock db（路由模块导入链）与 authMiddleware。
 */
const ORIGINAL_UPLOAD_DRIVER = process.env.UPLOAD_DRIVER;
process.env.UPLOAD_DRIVER = "local";

const currentBucket = config.storage.bucketNames.public;
const legacyBucket = "community-dev-public";
const testScope = `__tests__/${randomUUID()}`;

vi.mock("@community/lib-server/database/prisma", () => ({ db: {} }));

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

afterEach(() => {
	vi.unstubAllEnvs();
});

afterAll(() => {
	// 落盘路径是 .data/uploads/<bucket>/__tests__/：清理要带上桶层（对象都写在
	// 当前桶下，含 legacy 桶名请求写直传的落盘）
	rmSync(
		path.join(
			process.cwd(),
			".data",
			"uploads",
			currentBucket,
			"__tests__",
			testScope,
		),
		{ recursive: true, force: true },
	);
	if (ORIGINAL_UPLOAD_DRIVER === undefined) {
		process.env.UPLOAD_DRIVER = undefined;
	} else {
		process.env.UPLOAD_DRIVER = ORIGINAL_UPLOAD_DRIVER;
	}
});

const objectKey = `${testScope}/legacy-compat.png`;
const objectBytes = Buffer.from("legacy bucket compat read");

const physicalPath = (bucket: string) =>
	path.join(process.cwd(), ".data", "uploads", bucket, objectKey);

describe("uploads 桶名错位兼容读取（DEF-SHELL-005 / TC-SHELL-006）", () => {
	it("旧桶名 GET 回退：community-dev-public 请求读到当前桶对象", async () => {
		const { uploadsRouter } = await import("../uploads");
		const { writeLocalUpload } = await import(
			"../../storage/local-storage"
		);

		// 对象实体在当前桶（桶收口后的唯一真实存储位置）
		expect(
			await writeLocalUpload(currentBucket, objectKey, objectBytes),
		).not.toBeNull();

		const response = await uploadsRouter.request(
			`/uploads/file/${legacyBucket}/${objectKey}`,
		);
		expect(response.status).toBe(200);
		const body = Buffer.from(await response.arrayBuffer());
		expect(body.equals(objectBytes)).toBe(true);
	});

	it("当前桶名 GET 保持原语义（不放宽不收窄）", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request(
			`/uploads/file/${currentBucket}/${objectKey}`,
		);
		expect(response.status).toBe(200);
	});

	it("旧桶名 PUT 直传落盘到当前桶（桶解析归一，令牌按解析后的桶签发）", async () => {
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const { uploadsRouter } = await import("../uploads");

		const putKey = `${testScope}/legacy-put.png`;
		// COM-3：verify 用归一后的桶名，令牌必须按当前桶签发（分配端点只下发
		// 当前桶地址，存量客户端旧桶名场景不适用直传）
		const putToken = signUploadToken(currentBucket, putKey, "user-1");
		const response = await uploadsRouter.request(
			`/uploads/file/${legacyBucket}/${putKey}?t=${putToken}`,
			{ method: "PUT", body: Buffer.from("via legacy bucket") },
		);
		expect(response.status).toBe(200);

		const writtenPath = path.join(
			process.cwd(),
			".data",
			"uploads",
			currentBucket,
			putKey,
		);
		expect(existsSync(writtenPath)).toBe(true);
		expect(readFileSync(writtenPath).toString()).toBe("via legacy bucket");
	});

	it("旧桶名 PUT：无令牌 → 403；按旧桶名签发的令牌 → 403（先归一再验签）", async () => {
		vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		const { uploadsRouter } = await import("../uploads");

		const putKey = `${testScope}/legacy-put-no-token.png`;
		const noToken = await uploadsRouter.request(
			`/uploads/file/${legacyBucket}/${putKey}`,
			{ method: "PUT", body: Buffer.from("no token") },
		);
		expect(noToken.status).toBe(403);

		const legacyNameToken = signUploadToken(legacyBucket, putKey, "user-1");
		const wrongBucketToken = await uploadsRouter.request(
			`/uploads/file/${legacyBucket}/${putKey}?t=${legacyNameToken}`,
			{ method: "PUT", body: Buffer.from("legacy name token") },
		);
		expect(wrongBucketToken.status).toBe(403);

		expect(
			existsSync(
				path.join(
					process.cwd(),
					".data",
					"uploads",
					currentBucket,
					putKey,
				),
			),
		).toBe(false);
	});

	it("未知桶名仍拒绝（白名单不放宽）", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request(
			`/uploads/file/totally-unknown-bucket/${objectKey}`,
		);
		expect(response.status).toBe(404);
	});

	it("旧桶名物理路径不落盘（别名归一后不存在旧桶目录）", async () => {
		expect(existsSync(physicalPath(legacyBucket))).toBe(false);
	});
});
