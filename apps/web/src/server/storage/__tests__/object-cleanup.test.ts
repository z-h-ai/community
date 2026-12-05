import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// 引用清单查询走 db.$queryRaw：本文件只验证 SQL 组装与结果解读，不发真实查询
const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@community/lib-server/database/prisma", () => ({
	db: { $queryRaw: queryRaw },
}));
import {
	deleteLocalUpload,
	readLocalUpload,
	resolveUploadDriver,
	writeLocalUpload,
} from "../local-storage";
import {
	STORAGE_OBJECT_REFERENCE_COLUMNS,
	deleteStoredObject,
	deleteStoredObjectsBestEffort,
	findOtherEventObjectRefs,
	findStorageObjectReferences,
	isStorageReferenceManagedBy,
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

// ---------------------------------------------------------------------------
// 对象引用清单：两条删除通道（删除作品 / 通用删除端点）都以它判断「还有谁在用」
// ---------------------------------------------------------------------------

const NEEDLE = "events/evt_1/submissions/a.png";

interface RawRow {
	kind: string;
	column: string;
	recordId: string | null;
	ref: string | null;
	ownerId: string | null;
	projectOwnerId: string | null;
	projectMembers: string | null;
	organizationAdmins: string | null;
	organizerId: string | null;
}

/** 引用清单查询返回的一行（列名 → 原始行形态） */
function rawRow(overrides: Partial<RawRow> = {}): RawRow {
	return {
		kind: "project",
		column: "project_attachment.fileUrl",
		recordId: "proj_1",
		ref: NEEDLE,
		ownerId: "user_1",
		projectOwnerId: "user_1",
		projectMembers: "user_2,user_3",
		organizationAdmins: null,
		organizerId: null,
		...overrides,
	};
}

const guardedLabels = STORAGE_OBJECT_REFERENCE_COLUMNS.guarded.map(
	({ table, column }) => `${table}.${column}`,
);

describe("对象引用清单 findStorageObjectReferences", () => {
	beforeEach(() => {
		queryRaw.mockReset();
	});

	it("查询覆盖清单里的每一列：表名列名加引号，数组列按元素比对", async () => {
		queryRaw.mockResolvedValue([]);
		await findStorageObjectReferences(NEEDLE);

		const query = queryRaw.mock.calls[0][0] as {
			strings: readonly string[];
			values: unknown[];
		};
		const sql = query.strings.join("?");
		for (const label of Object.keys(
			STORAGE_OBJECT_REFERENCE_COLUMNS.managed,
		)) {
			expect(sql, label).toContain(`'${label}'`);
		}
		for (const {
			table,
			column,
		} of STORAGE_OBJECT_REFERENCE_COLUMNS.guarded) {
			expect(sql, table).toContain(`FROM "${table}" t`);
			expect(sql, column).toContain(`t."${column}"`);
		}
		expect(sql).toContain('unnest(t."contentImages")');
		expect(sql).toContain('unnest(t."images")');
		expect(sql).toContain('unnest(p."screenshots")');
		expect(sql.match(/ strpos\(/g)).toHaveLength(
			Object.keys(STORAGE_OBJECT_REFERENCE_COLUMNS.managed).length +
				guardedLabels.length,
		);
	});

	it("筛选词只以参数传入，不拼进 SQL 文本", async () => {
		queryRaw.mockResolvedValue([]);
		await findStorageObjectReferences(NEEDLE);

		const query = queryRaw.mock.calls[0][0] as {
			strings: readonly string[];
			values: unknown[];
		};
		expect(query.strings.join("?")).not.toContain(NEEDLE);
		const needles = query.values.filter(
			(value) => !guardedLabels.includes(String(value)),
		);
		expect([...new Set(needles)]).toEqual([NEEDLE]);
	});

	it("普通列的引用原样返回，并带上属主信息", async () => {
		queryRaw.mockResolvedValue([rawRow()]);
		expect(await findStorageObjectReferences(NEEDLE)).toEqual([
			{
				kind: "project",
				column: "project_attachment.fileUrl",
				recordId: "proj_1",
				ref: NEEDLE,
				ownerId: "user_1",
				projectOwnerId: "user_1",
				projectMemberIds: ["user_2", "user_3"],
				organizationAdminIds: [],
				organizerId: null,
			},
		]);
	});

	it("JSON 列取回整段文本：展开成里面每个字符串值（任意嵌套），解析不了按整段算", async () => {
		queryRaw.mockResolvedValue([
			rawRow({
				kind: "submission",
				column: "event_project_submission.projectSnapshot",
				recordId: "sub_1",
				ref: JSON.stringify({
					title: "作品",
					extra: { files: ["https://x/a.png", { deep: "/b/b.pdf" }] },
					note: 1,
				}),
				ownerId: "user_9",
				projectOwnerId: "user_9",
				projectMembers: null,
				organizationAdmins: "org_admin",
				organizerId: "organizer",
			}),
			rawRow({
				column: "project.customFields",
				recordId: "proj_2",
				ref: "not json",
			}),
		]);

		const references = await findStorageObjectReferences(NEEDLE);

		expect(references.map((reference) => reference.ref)).toEqual([
			"作品",
			"https://x/a.png",
			"/b/b.pdf",
			"not json",
		]);
		expect(references[0]).toMatchObject({
			kind: "submission",
			organizationAdminIds: ["org_admin"],
			organizerId: "organizer",
		});
	});

	it("空引用行被丢弃；空筛选词不发查询", async () => {
		queryRaw.mockResolvedValue([rawRow({ ref: null })]);
		expect(await findStorageObjectReferences(NEEDLE)).toEqual([]);

		queryRaw.mockClear();
		expect(await findStorageObjectReferences("")).toEqual([]);
		expect(queryRaw).not.toHaveBeenCalled();
	});
});

describe("isStorageReferenceManagedBy", () => {
	const base: StorageObjectReference = {
		kind: "project",
		column: "project_attachment.fileUrl",
		recordId: "proj_1",
		ref: NEEDLE,
		ownerId: "owner",
		projectOwnerId: "owner",
		projectMemberIds: ["member"],
		organizationAdminIds: ["org_admin"],
		organizerId: "organizer",
	};

	it("user / photo：记录的直接属主", () => {
		for (const kind of ["user", "photo"] as const) {
			expect(
				isStorageReferenceManagedBy({ ...base, kind }, "owner"),
				kind,
			).toBe(true);
			expect(
				isStorageReferenceManagedBy({ ...base, kind }, "member"),
				kind,
			).toBe(false);
		}
	});

	it("organization：组织的 owner / admin", () => {
		expect(
			isStorageReferenceManagedBy(
				{ ...base, kind: "organization" },
				"org_admin",
			),
		).toBe(true);
		expect(
			isStorageReferenceManagedBy(
				{ ...base, kind: "organization" },
				"owner",
			),
		).toBe(false);
	});

	it("project：作品属主或作品成员", () => {
		expect(
			isStorageReferenceManagedBy({ ...base, kind: "project" }, "owner"),
		).toBe(true);
		expect(
			isStorageReferenceManagedBy({ ...base, kind: "project" }, "member"),
		).toBe(true);
		expect(
			isStorageReferenceManagedBy(
				{ ...base, kind: "project" },
				"org_admin",
			),
		).toBe(false);
	});

	it("submission：提交者 / 队长 / 活动组织者 / 组织 owner·admin；普通队员不算", () => {
		const submission = { ...base, kind: "submission" as const };
		for (const userId of ["owner", "organizer", "org_admin"]) {
			expect(
				isStorageReferenceManagedBy(submission, userId),
				userId,
			).toBe(true);
		}
		expect(isStorageReferenceManagedBy(submission, "member")).toBe(false);
	});

	it("guarded：一律不算（活动封面、奖项图标等不属于提交者可管理的记录）", () => {
		expect(
			isStorageReferenceManagedBy({ ...base, kind: "guarded" }, "owner"),
		).toBe(false);
	});
});

describe("findOtherEventObjectRefs（删除作品链用）", () => {
	beforeEach(() => {
		queryRaw.mockReset();
	});

	it("只返回本提交自己的 project / submission 行以外的引用原文", async () => {
		queryRaw.mockResolvedValue([
			rawRow({ recordId: "proj_self", ref: "/self-project.png" }),
			rawRow({
				kind: "submission",
				column: "event_project_submission.pageSnapshotUrl",
				recordId: "sub_self",
				ref: "/self-snapshot.png",
			}),
			rawRow({ recordId: "proj_other", ref: "/other-project.png" }),
			rawRow({
				kind: "photo",
				column: "event_photo.imageUrl",
				recordId: "photo_1",
				ref: "/other-photo.png",
			}),
		]);

		const refs = await findOtherEventObjectRefs({
			id: "sub_self",
			projectId: "proj_self",
			eventId: "evt_1",
		});

		expect(refs).toEqual(["/other-project.png", "/other-photo.png"]);
		const query = queryRaw.mock.calls[0][0] as { values: unknown[] };
		expect(query.values).toContain("events/evt_1/");
	});

	it("查询失败 → 返回 null 并告警，由调用方跳过物理清理", async () => {
		queryRaw.mockRejectedValue(new Error("db down"));
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(
			await findOtherEventObjectRefs({
				id: "sub_self",
				projectId: "proj_self",
				eventId: "evt_1",
			}),
		).toBeNull();
		expect(warn).toHaveBeenCalledWith(
			"Failed to look up storage references before submission cleanup",
			{ submissionId: "sub_self", error: expect.any(Error) },
		);
		warn.mockRestore();
	});
});
