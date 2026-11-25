import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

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
	rmSync(
		path.join(process.cwd(), ".data", "uploads", "__tests__", testScope),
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

	it("旧桶名 PUT 直传落盘到当前桶（桶解析归一）", async () => {
		const { uploadsRouter } = await import("../uploads");

		const putKey = `${testScope}/legacy-put.png`;
		const response = await uploadsRouter.request(
			`/uploads/file/${legacyBucket}/${putKey}`,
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
