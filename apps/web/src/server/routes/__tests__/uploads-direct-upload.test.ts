import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, describe, expect, it, vi } from "vitest";

/**
 * DEF-SHELL-004（B3）：direct-upload formData zod 校验单测。
 *
 * 此前 formData 为手动 as 断言（W-2 弱校验组），文件/桶/路径/类型零 schema
 * 约束直达 S3 签名层。修复后补 zod：file 必须 File 且非空、不超 MAX_FILE_SIZE；
 * bucket/path/contentType 与 signed-upload-url 对齐。
 *
 * storage/local-storage 整体 mock（不落盘），db mock（直传链不触库）。
 * MAX_FILE_SIZE 用例需在模块加载前注入 env，故用动态 import 分两档加载路由。
 */
const localStorageMock = vi.hoisted(() => ({
	resolveUploadDriver: vi.fn(() => "local" as const),
	writeLocalUpload: vi.fn(async () => "/tmp/fake"),
	localUploadUrl: vi.fn(
		(bucket: string, filePath: string) =>
			`/api/uploads/file/${bucket}/${filePath}`,
	),
	readLocalUpload: vi.fn(async () => null),
	guessLocalContentType: vi.fn(() => "application/octet-stream"),
	deleteLocalUpload: vi.fn(async () => true),
	restoreLocalPublicUrl: vi.fn(),
}));

vi.mock("@community/lib-server/database/prisma", () => ({ db: {} }));

vi.mock("../../storage/local-storage", () => localStorageMock);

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
const testScope = `__tests__/${randomUUID()}`;

afterAll(() => {
	rmSync(path.join(process.cwd(), ".data", "uploads", "__tests__"), {
		recursive: true,
		force: true,
	});
});

const buildForm = (options: {
	file?: File | null;
	path?: string;
	contentType?: string;
}) => {
	const form = new FormData();
	if (options.file !== null) {
		form.append(
			"file",
			options.file ?? new File([Buffer.from("data")], "a.png"),
		);
	}
	form.append("bucket", bucket);
	form.append("path", options.path ?? `${testScope}/a.png`);
	if (options.contentType !== undefined) {
		form.append("contentType", options.contentType);
	}
	return form;
};

describe("uploads direct-upload zod 校验（DEF-SHELL-004）", () => {
	it("既有合法请求 100% 兼容：file+bucket+path → 200 且走 local 写入", async () => {
		process.env.MAX_FILE_SIZE = "209715200";
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({}),
		});
		expect(response.status).toBe(200);
		const payload = (await response.json()) as { fileUrl?: string };
		expect(payload.fileUrl).toContain(testScope);
		expect(localStorageMock.writeLocalUpload).toHaveBeenCalledTimes(1);
	});

	it("缺少 file → 400（File is required）", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({ file: null }),
		});
		expect(response.status).toBe(400);
		expect(localStorageMock.writeLocalUpload).not.toHaveBeenCalled();
	});

	it("空文件（size=0）→ 400", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({ file: new File([Buffer.from("")], "a.png") }),
		});
		expect(response.status).toBe(400);
	});

	it("path 含路径穿越（..）→ 400", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({ path: `${testScope}/../../escape.png` }),
		});
		expect(response.status).toBe(400);
	});

	it("非法 contentType → 400", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({ contentType: "application/x-unknown-type" }),
		});
		expect(response.status).toBe(400);
	});

	it("contentType 与扩展名不匹配（image/png 配 .txt）→ 400", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({
				path: `${testScope}/a.txt`,
				contentType: "image/png",
			}),
		});
		expect(response.status).toBe(400);
	});

	it("合法 contentType（image/png）→ 200", async () => {
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({ contentType: "image/png" }),
		});
		expect(response.status).toBe(200);
	});

	it("超过 MAX_FILE_SIZE → 400（文件大小受 schema 约束）", async () => {
		vi.resetModules();
		process.env.MAX_FILE_SIZE = "16";
		const { uploadsRouter } = await import("../uploads");

		const response = await uploadsRouter.request("/uploads/direct-upload", {
			method: "POST",
			body: buildForm({
				file: new File([Buffer.alloc(32, 1)], "a.png"),
			}),
		});
		expect(response.status).toBe(400);
		expect(localStorageMock.writeLocalUpload).not.toHaveBeenCalled();
	});
});
