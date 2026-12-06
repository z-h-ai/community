import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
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
	type StorageObjectReference,
	deleteStoredObject,
	deleteStoredObjectIfUnreferenced,
	deleteStoredObjectsBestEffort,
	eventObjectDirPrefixes,
	findDeletableSubmissionObjectRefs,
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
	// 用例写盘在 <cwd>/.data/uploads/<bucket>/__tests__/<scope> 下
	rmSync(
		path.join(
			process.cwd(),
			".data",
			"uploads",
			"public-bucket",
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
// 对象引用清单：三条删除通道（删除作品 / 通用删除端点 / 活动照片原图清理）都以它判断「还有谁在用」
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

/** 受管列在 SQL 里的比对片段：<表>.<列> → strpos(...)。数组 / JSON 列另有写法 */
const MANAGED_COLUMN_FRAGMENTS: Record<string, string> = {
	"user.image": 'strpos(u."image"',
	"user.wechatQrCode": 'strpos(u."wechatQrCode"',
	"organization.logo": 'strpos(o."logo"',
	"organization.coverImage": 'strpos(o."coverImage"',
	"organization.memberQrCode": 'strpos(o."memberQrCode"',
	"organization.audienceQrCode": 'strpos(o."audienceQrCode"',
	"organization.description": 'strpos(o."description"',
	"organization.membershipRequirements": 'strpos(o."membershipRequirements"',
	"project_attachment.fileUrl": 'strpos(a."fileUrl"',
	"project.screenshots": "strpos(shot",
	"project.customFields": 'strpos(p."customFields"::text',
	"project.description": 'strpos(p."description"',
	"project.creationExperience": 'strpos(p."creationExperience"',
	"event_project_submission.pageSnapshotUrl": 'strpos(s."pageSnapshotUrl"',
	"event_project_submission.projectSnapshot":
		'strpos(s."projectSnapshot"::text',
	"event_project_submission.description": 'strpos(s."description"',
	"event_photo.imageUrl": 'strpos(ph."imageUrl"',
	"event_photo.watermarkedUrl": 'strpos(ph."watermarkedUrl"',
};

/**
 * 受管列所在表在 SQL 里的别名。附件行归属到作品（recordId 取关联作品的
 * p."id"，不是附件自己的 id），其余列取 <别名>."id"。
 */
const MANAGED_TABLE_ALIASES: Record<string, string> = {
	user: "u",
	organization: "o",
	project: "p",
	event_project_submission: "s",
	event_photo: "ph",
};
const recordIdOf = (label: string) =>
	`${label === "project_attachment.fileUrl" ? "p" : MANAGED_TABLE_ALIASES[label.split(".")[0]]}."id"`;

/** 取出这次引用清单查询的 SQL 文本与参数 */
function capturedQuery() {
	const query = queryRaw.mock.calls[0][0] as {
		strings: readonly string[];
		values: unknown[];
	};
	return { sql: query.strings.join("?"), values: query.values };
}

/** 某次引用清单查询里的筛选词（去掉按参数传入的列名标签） */
function queryNeedles(call: number) {
	const labels = new Set(
		STORAGE_OBJECT_REFERENCE_COLUMNS.guarded.map(
			({ table, column }) => `${table}.${column}`,
		),
	);
	const query = queryRaw.mock.calls[call][0] as { values: unknown[] };
	return [
		...new Set(query.values.filter((value) => !labels.has(String(value)))),
	];
}

describe("对象引用清单 findStorageObjectReferences", () => {
	beforeEach(() => {
		queryRaw.mockReset();
	});

	it("受管列：每一列都按真实表别名与列名比对，归属信息跟着同一行取", async () => {
		queryRaw.mockResolvedValue([]);
		await findStorageObjectReferences(NEEDLE);

		const { sql } = capturedQuery();
		expect(Object.keys(MANAGED_COLUMN_FRAGMENTS).sort()).toEqual(
			Object.keys(STORAGE_OBJECT_REFERENCE_COLUMNS.managed).sort(),
		);
		for (const [label, fragment] of Object.entries(
			MANAGED_COLUMN_FRAGMENTS,
		)) {
			expect(sql, label).toContain(`'${label}'`);
			expect(sql, label).toContain(fragment);
			// 种类与记录 id 决定「归谁管理」和删除作品时的自排除：kind 字面量后紧跟
			// 列名标签和这一行的记录 id（UNION 的后续分支省略列别名）
			const kind = STORAGE_OBJECT_REFERENCE_COLUMNS.managed[label];
			expect(sql, `${label} 的 kind / 列名 / recordId`).toMatch(
				new RegExp(
					`'${kind}'::text(?: AS "kind")?,\\s*'${label}'::text(?: AS "column")?,\\s*${recordIdOf(label)}(?: AS "recordId")?`,
				),
			);
		}
		// 归属：作品的成员、组织的 owner / admin
		expect(sql).toContain('FROM "project_member" pm');
		expect(sql).toContain('FROM "member" m');
		expect(sql).toContain(`m."role" IN ('owner', 'admin')`);
	});

	it("一律视为他人在用的列：表名列名加引号，数组列按元素比对", async () => {
		queryRaw.mockResolvedValue([]);
		await findStorageObjectReferences(NEEDLE);

		const { sql } = capturedQuery();
		for (const {
			table,
			column,
		} of STORAGE_OBJECT_REFERENCE_COLUMNS.guarded) {
			const label = `${table}.${column}`;
			expect(sql, table).toContain(`FROM "${table}" t`);
			expect(sql, label).toContain(
				STORAGE_OBJECT_REFERENCE_COLUMNS.array.has(label)
					? `unnest(t."${column}")`
					: `strpos(t."${column}"`,
			);
		}
		// 微信支付码不是存储对象，不在清单里
		expect(sql).not.toContain("event_order");
	});

	it("筛选词只以参数传入，不拼进 SQL 文本", async () => {
		queryRaw.mockResolvedValue([]);
		await findStorageObjectReferences(NEEDLE);

		const { sql, values } = capturedQuery();
		expect(sql).not.toContain(NEEDLE);
		const needles = values.filter(
			(value) =>
				typeof value !== "string" ||
				!STORAGE_OBJECT_REFERENCE_COLUMNS.guarded.some(
					({ table, column }) => `${table}.${column}` === value,
				),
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

	it("正文（Markdown / HTML）整段作为一个引用返回，不展开", async () => {
		const html = `<p>截图</p><img src="/api/uploads/file/b/${NEEDLE}">`;
		queryRaw.mockResolvedValue([
			rawRow({ column: "project.description", ref: html }),
		]);
		const references = await findStorageObjectReferences(NEEDLE);
		expect(references).toHaveLength(1);
		expect(references[0].ref).toBe(html);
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

describe("eventObjectDirPrefixes：活动对象目录", () => {
	it("活动 id 与短链 id 各一个前缀，空值与重复去掉", () => {
		expect(
			eventObjectDirPrefixes(["evt_1", "sh0rt1d", null, undefined]),
		).toEqual(["events/evt_1/", "events/sh0rt1d/"]);
		expect(eventObjectDirPrefixes(["evt_1", "evt_1"])).toEqual([
			"events/evt_1/",
		]);
	});
});

describe("findDeletableSubmissionObjectRefs（删除作品链用）", () => {
	const submission = {
		id: "sub_self",
		projectId: "proj_self",
		eventIds: ["evt_1", "sh0rt1d"],
	};
	const bucket = "public-bucket";
	const localUrl = (key: string) => `/api/uploads/file/${bucket}/${key}`;
	/** 同一对象的另一种写法（受管域名绝对地址） */
	const managed = (url: string) =>
		`https://${new URL(config.storage.endpoints.public).host}${url.replace("/api/uploads/file", "")}`;
	const mine = localUrl("events/evt_1/submissions/mine.png");

	beforeEach(() => {
		queryRaw.mockReset();
	});

	it("没有任何落在活动目录下的候选对象 → 不发引用查询", async () => {
		expect(
			await findDeletableSubmissionObjectRefs(
				{ ...submission, refs: ["https://github.com/a.png", null] },
				bucket,
			),
		).toEqual([]);
		expect(queryRaw).not.toHaveBeenCalled();
	});

	it("只查候选对象实际所在的目录；本提交自己的行（真实指向候选对象）不算引用", async () => {
		// 自排除依赖 kind + recordId：自己的两个行都指向候选对象也照常清理；
		// 换成别人的行就会保留（见下一条用例）
		queryRaw.mockResolvedValue([
			rawRow({ recordId: "proj_self", ref: managed(mine) }),
			rawRow({
				kind: "submission",
				column: "event_project_submission.projectSnapshot",
				recordId: "sub_self",
				ref: JSON.stringify({ screenshots: [managed(mine)] }),
			}),
		]);

		expect(
			await findDeletableSubmissionObjectRefs(
				{ ...submission, refs: [mine] },
				bucket,
			),
		).toEqual([mine]);
		expect(queryRaw).toHaveBeenCalledTimes(1);
		expect(queryNeedles(0)).toEqual(["events/evt_1/"]);
	});

	it("其它记录还引用着 → 保留；正文中提到的也算", async () => {
		queryRaw.mockResolvedValue([
			rawRow({ recordId: "proj_other", ref: "/other-project.png" }),
			rawRow({
				column: "project.description",
				ref: `<img src="/old-bucket/events/evt_1/submissions/mine.png">`,
			}),
		]);

		expect(
			await findDeletableSubmissionObjectRefs(
				{ ...submission, refs: [mine] },
				bucket,
			),
		).toEqual([]);
	});

	it("经短链上传的附件按短链目录查，两种目录各查一次", async () => {
		const viaShortId = localUrl("events/sh0rt1d/submissions/mine.png");
		queryRaw.mockResolvedValue([]);

		expect(
			await findDeletableSubmissionObjectRefs(
				{ ...submission, refs: [viaShortId, mine] },
				bucket,
			),
		).toEqual([viaShortId, mine]);
		expect(queryRaw).toHaveBeenCalledTimes(2);
		expect(queryNeedles(0)).toEqual(["events/sh0rt1d/"]);
		expect(queryNeedles(1)).toEqual(["events/evt_1/"]);
	});

	it("查询失败 → 返回 null 并告警，由调用方跳过物理清理", async () => {
		queryRaw.mockRejectedValue(new Error("db down"));
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(
			await findDeletableSubmissionObjectRefs(
				{ ...submission, refs: [mine] },
				bucket,
			),
		).toBeNull();
		expect(warn).toHaveBeenCalledWith(
			"Failed to look up storage references before submission cleanup",
			{ submissionId: "sub_self", error: expect.any(Error) },
		);
		warn.mockRestore();
	});
});

describe("deleteStoredObjectIfUnreferenced（活动照片原图清理用）", () => {
	const bucket = "public-bucket";
	const key = `${testScope}/photo-original.png`;

	beforeEach(() => {
		queryRaw.mockReset();
	});

	it("没有任何记录引用 → 删除对象", async () => {
		await writeLocalUpload(bucket, key, Buffer.from("original"));
		queryRaw.mockResolvedValue([]);

		expect(await deleteStoredObjectIfUnreferenced(key, { bucket })).toBe(
			true,
		);
		// 按对象的 storage path 查引用，不是按调用方可能传入的其它写法
		expect(queryNeedles(0)).toEqual([key]);
		expect(await readLocalUpload(bucket, key)).toBeNull();
	});

	it("还有记录引用（哪怕写法认不出、只是正文里提到）→ 保留", async () => {
		await writeLocalUpload(bucket, key, Buffer.from("original"));
		queryRaw.mockResolvedValue([
			rawRow({
				column: "project.description",
				ref: `<img src="/legacy-bucket/${key}">`,
			}),
		]);

		expect(await deleteStoredObjectIfUnreferenced(key, { bucket })).toBe(
			false,
		);
		expect(await readLocalUpload(bucket, key)).not.toBeNull();
	});

	it("引用查询失败 → 保留并告警", async () => {
		await writeLocalUpload(bucket, key, Buffer.from("original"));
		queryRaw.mockRejectedValue(new Error("db down"));
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(await deleteStoredObjectIfUnreferenced(key, { bucket })).toBe(
			false,
		);
		expect(await readLocalUpload(bucket, key)).not.toBeNull();
		expect(warn).toHaveBeenCalledWith(
			"Failed to clean up unreferenced stored object",
			{ storagePath: key, error: expect.any(Error) },
		);
		warn.mockRestore();
	});
});
