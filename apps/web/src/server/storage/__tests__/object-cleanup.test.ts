import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
	deleteLocalUpload,
	readLocalUpload,
	resolveUploadDriver,
	writeLocalUpload,
} from "../local-storage";
import {
	deleteStoredObject,
	deleteStoredObjectsBestEffort,
	resolveStorageReference,
	storageReferenceMatches,
} from "../object-cleanup";

// 删除链测试跑 local driver（S3 env 未配置即 local；显式声明避免外部 env 干扰）
const ORIGINAL_UPLOAD_DRIVER = process.env.UPLOAD_DRIVER;
process.env.UPLOAD_DRIVER = "local";

// 本地存储根目录是 <apps/web>/.data/uploads（模块加载时定格，vitest worker
// 不支持 chdir）。用唯一子目录隔离本文件的产物，afterAll 整目录清除；
// .data/ 已在 .gitignore，不会入库
const testScope = `__tests__/${randomUUID()}`;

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

describe("object-cleanup（DEF-SHELL-002 存储对象引用解析与删除）", () => {
	describe("resolveStorageReference", () => {
		it("S3 绝对 URL（带桶前缀）还原为对象 key", () => {
			expect(
				resolveStorageReference(
					"https://hackweek-public-1303088253.cos.ap-guangzhou.myqcloud.com/events/e1/submissions/a.png",
					"hackweek-public-1303088253",
				),
			).toBe("events/e1/submissions/a.png");
		});

		it("local driver 同源相对路径还原为对象 key", () => {
			expect(
				resolveStorageReference(
					"/api/uploads/file/public-bucket/events/e1/a.png",
					"public-bucket",
				),
			).toBe("events/e1/a.png");
		});

		it("裸 storage path 原样返回", () => {
			expect(
				resolveStorageReference("events/e1/a.png", "public-bucket"),
			).toBe("events/e1/a.png");
		});

		it("外部链接（非本站托管 endpoint）返回 null", () => {
			expect(
				resolveStorageReference(
					"https://github.com/some/repo/blob/main/a.png",
					"public-bucket",
				),
			).toBeNull();
		});

		it("空值返回 null", () => {
			expect(resolveStorageReference(null, "public-bucket")).toBeNull();
			expect(resolveStorageReference("  ", "public-bucket")).toBeNull();
		});
	});

	describe("storageReferenceMatches", () => {
		const bucket = "public-bucket";
		const storagePath = "events/e1/submissions/a.png";

		it("DB 落库的绝对 URL 与 bucket+path 匹配", () => {
			expect(
				storageReferenceMatches(
					"https://hackweek-public-1303088253.cos.ap-guangzhou.myqcloud.com/public-bucket/events/e1/submissions/a.png",
					bucket,
					storagePath,
				),
			).toBe(true);
		});

		it("local 同源相对路径与 bucket+path 匹配", () => {
			expect(
				storageReferenceMatches(
					`/api/uploads/file/${bucket}/${storagePath}`,
					bucket,
					storagePath,
				),
			).toBe(true);
		});

		it("不同路径不匹配", () => {
			expect(
				storageReferenceMatches(
					`/api/uploads/file/${bucket}/events/e1/other.png`,
					bucket,
					storagePath,
				),
			).toBe(false);
		});
	});

	describe("deleteStoredObject（local driver）", () => {
		const bucket = "public-bucket";

		it("删除已存在对象返回 true 且对象不可再读", async () => {
			expect(resolveUploadDriver()).toBe("local");
			const key = `${testScope}/cleanup-target.png`;
			const body = Buffer.from("hello orphan cleanup");
			expect(await writeLocalUpload(bucket, key, body)).not.toBeNull();
			expect(await readLocalUpload(bucket, key)).not.toBe(null);

			expect(
				await deleteStoredObject(`/api/uploads/file/${bucket}/${key}`, {
					bucket,
				}),
			).toBe(true);
			expect(await readLocalUpload(bucket, key)).toBe(null);
		});

		it("对象不存在返回 false（幂等语义）", async () => {
			expect(
				await deleteStoredObject(`${testScope}/never-existed.png`, {
					bucket,
				}),
			).toBe(false);
		});

		it("外部链接不触发删除，返回 false", async () => {
			expect(
				await deleteStoredObject("https://github.com/a/b.png", {
					bucket,
				}),
			).toBe(false);
		});

		it("deleteLocalUpload 路径非法返回 null", async () => {
			expect(await deleteLocalUpload(bucket, "../escape.png")).toBeNull();
		});
	});

	describe("deleteStoredObjectsBestEffort", () => {
		it("混合引用计数正确（删除/跳过），失败不抛错", async () => {
			const bucket = "public-bucket";
			await writeLocalUpload(
				bucket,
				`${testScope}/batch-a.png`,
				Buffer.from("a"),
			);
			await writeLocalUpload(
				bucket,
				`${testScope}/batch-b.png`,
				Buffer.from("b"),
			);

			const warnings: unknown[] = [];
			const result = await deleteStoredObjectsBestEffort(
				[
					`/api/uploads/file/${bucket}/${testScope}/batch-a.png`,
					`/api/uploads/file/${bucket}/${testScope}/batch-b.png`,
					"https://github.com/external.png",
					null,
				],
				{ bucket },
				{
					warn: (message, details) =>
						warnings.push({ message, details }),
				},
			);

			expect(result.deleted).toBe(2);
			expect(result.skipped).toBe(1);
			expect(result.failed).toBe(0);
			expect(
				await readLocalUpload(bucket, `${testScope}/batch-a.png`),
			).toBe(null);
			expect(
				await readLocalUpload(bucket, `${testScope}/batch-b.png`),
			).toBe(null);
			expect(warnings).toHaveLength(0);
		});
	});
});
