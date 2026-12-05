import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { localUploadUrl, writeLocalUpload } from "../../storage/local-storage";

/**
 * 通用对象删除端点 DELETE /uploads/file/:bucket/:path 的属主证明。
 *
 * 引用值（附件地址、头像等）是客户端可写字段：请求者可以把自己的记录改成指向
 * 别人的对象，所以「我管理的某条记录引用了它」不足以证明属主——必须引用它的
 * 记录全部归请求者管理。这里用伪造引用的场景逐条验证。
 *
 * 走真实 local driver（fs 落盘到 .data/uploads/__tests__ 下，测后清理），只 mock
 * 引用清单查询与 authMiddleware。
 */
const ORIGINAL_UPLOAD_DRIVER = process.env.UPLOAD_DRIVER;
process.env.UPLOAD_DRIVER = "local";

const bucket = config.storage.bucketNames.public;
const testScope = `__tests__/${randomUUID()}`;

const { queryRaw, authState } = vi.hoisted(() => ({
	queryRaw: vi.fn(),
	authState: { user: { id: "user-1" } as Record<string, unknown> },
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: { $queryRaw: queryRaw },
}));

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", authState.user);
		await next();
	},
}));

afterAll(() => {
	rmSync(
		path.join(
			process.cwd(),
			".data",
			"uploads",
			bucket,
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

const ME = "user-1";

/** 引用清单查询返回的一行 */
function reference(
	kind: string,
	column: string,
	overrides: Record<string, unknown> = {},
) {
	return {
		kind,
		column,
		recordId: "record-1",
		ref: "",
		ownerId: "someone-else",
		projectOwnerId: null,
		projectMembers: null,
		organizationAdmins: null,
		organizerId: null,
		...overrides,
	};
}

/** 落盘一个对象并准备「引用它」的行；返回对象 key */
async function seedObject(
	name: string,
	...referencing: Array<ReturnType<typeof reference>>
) {
	const key = `${testScope}/${name}.png`;
	expect(
		await writeLocalUpload(bucket, key, Buffer.from(name)),
		"对象应落盘",
	).not.toBeNull();
	const url = localUploadUrl(bucket, key);
	queryRaw.mockResolvedValue(
		referencing.map((row) => ({ ...row, ref: url })),
	);
	return key;
}

const physicalPath = (key: string) =>
	path.join(process.cwd(), ".data", "uploads", bucket, key);

async function deleteObject(key: string) {
	const { uploadsRouter } = await import("../uploads");
	const response = await uploadsRouter.request(
		`/uploads/file/${bucket}/${key}`,
		{ method: "DELETE" },
	);
	return response.status;
}

describe("uploads DELETE 属主证明：引用它的记录必须全部归请求者管理", () => {
	beforeEach(() => {
		queryRaw.mockReset();
		authState.user = { id: ME };
	});

	it("无任何记录引用 → 403，文件仍在", async () => {
		const key = await seedObject("unreferenced");

		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);
	});

	it("只被自己作品附件引用 → 200，文件被删", async () => {
		const key = await seedObject(
			"own-attachment",
			reference("project", "project_attachment.fileUrl", {
				ownerId: ME,
				projectOwnerId: ME,
			}),
		);

		expect(await deleteObject(key)).toBe(200);
		expect(existsSync(physicalPath(key))).toBe(false);
	});

	it("自己是作品成员 → 作品附件引用构成属主证明", async () => {
		const key = await seedObject(
			"member-attachment",
			reference("project", "project.screenshots", {
				ownerId: "captain",
				projectOwnerId: "captain",
				projectMembers: ME,
			}),
		);

		expect(await deleteObject(key)).toBe(200);
	});

	it("自己伪造的引用 + 他人作品也引用 → 403，文件仍在", async () => {
		const key = await seedObject(
			"crafted",
			reference("project", "project_attachment.fileUrl", {
				recordId: "my-project",
				ownerId: ME,
				projectOwnerId: ME,
			}),
			reference("project", "project_attachment.fileUrl", {
				recordId: "victim-project",
				ownerId: "victim",
				projectOwnerId: "victim",
			}),
		);

		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);
	});

	it("被活动封面这类记录引用 → 即使自己的记录也引用，仍 403", async () => {
		const key = await seedObject(
			"event-cover",
			reference("guarded", "event.coverImage"),
			reference("project", "project_attachment.fileUrl", {
				ownerId: ME,
				projectOwnerId: ME,
			}),
		);

		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);
	});

	it("他人的活动照片 / 头像还引用着 → 403", async () => {
		const photoKey = await seedObject(
			"other-photo",
			reference("photo", "event_photo.imageUrl", { ownerId: "victim" }),
		);
		expect(await deleteObject(photoKey)).toBe(403);
		expect(existsSync(physicalPath(photoKey))).toBe(true);

		const avatarKey = await seedObject(
			"other-avatar",
			reference("user", "user.image", { ownerId: "victim" }),
		);
		expect(await deleteObject(avatarKey)).toBe(403);
		expect(existsSync(physicalPath(avatarKey))).toBe(true);
	});

	it("提交的管理者不含普通队员：队长本人的引用才算证明", async () => {
		const key = await seedObject(
			"submission-snapshot",
			reference(
				"submission",
				"event_project_submission.pageSnapshotUrl",
				{
					ownerId: "captain",
					projectOwnerId: "captain",
					organizerId: "organizer",
				},
			),
		);
		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);

		authState.user = { id: "captain" };
		expect(await deleteObject(key)).toBe(200);
		expect(existsSync(physicalPath(key))).toBe(false);
	});

	it("平台管理员是孤儿回收通道：无引用也可删", async () => {
		const key = await seedObject("orphan");
		authState.user = { id: "admin-1", role: "admin" };

		expect(await deleteObject(key)).toBe(200);
		expect(queryRaw).not.toHaveBeenCalled();
		expect(existsSync(physicalPath(key))).toBe(false);
	});

	it("引用查询失败 → 查不清就不删（403），文件仍在", async () => {
		const key = `${testScope}/lookup-failed.png`;
		expect(
			await writeLocalUpload(bucket, key, Buffer.from("x")),
		).not.toBeNull();
		queryRaw.mockRejectedValue(new Error("db down"));

		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);
	});
});
