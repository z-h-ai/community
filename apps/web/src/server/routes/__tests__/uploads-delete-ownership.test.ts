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
	// 用例写盘在 <cwd>/.data/uploads/<bucket>/<testScope> 下（testScope 自带 __tests__/ 前缀）
	rmSync(path.join(process.cwd(), ".data", "uploads", bucket, testScope), {
		recursive: true,
		force: true,
	});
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

const MANAGED_HOST = new URL(config.storage.endpoints.public).host;

/** 落盘一个对象；返回对象 key */
async function writeObject(name: string) {
	const key = `${testScope}/${name}.png`;
	expect(
		await writeLocalUpload(bucket, key, Buffer.from(name)),
		"对象应落盘",
	).not.toBeNull();
	return key;
}

/** 落盘一个对象并准备「以站内路径引用它」的行；返回对象 key */
async function seedObject(
	name: string,
	...referencing: Array<ReturnType<typeof reference>>
) {
	const key = await writeObject(name);
	const url = localUploadUrl(bucket, key);
	queryRaw.mockResolvedValue(
		referencing.map((row) => ({ ...row, ref: url })),
	);
	return key;
}

const localUrl = (key: string) => `/api/uploads/file/${bucket}/${key}`;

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

	it("自己是作品成员 → 作品附件 / 截图的引用都构成属主证明，文件被删", async () => {
		for (const [name, column] of [
			["member-attachment", "project_attachment.fileUrl"],
			["member-screenshot", "project.screenshots"],
		] as const) {
			const key = await seedObject(
				name,
				reference("project", column, {
					ownerId: "captain",
					projectOwnerId: "captain",
					projectMembers: ME,
				}),
			);

			expect(await deleteObject(key), column).toBe(200);
			expect(existsSync(physicalPath(key)), column).toBe(false);
		}
	});

	it("引用的写法不同（受管域名绝对地址 / 裸 path）也能证明属主", async () => {
		for (const [name, ref] of [
			[
				"managed-absolute",
				`https://${MANAGED_HOST}/${bucket}/PLACEHOLDER`,
			],
			["bare-path", "PLACEHOLDER"],
			["bucket-prefixed", `/${bucket}/PLACEHOLDER`],
		] as const) {
			const key = await writeObject(name);
			queryRaw.mockResolvedValue([
				reference("project", "project_attachment.fileUrl", {
					ownerId: ME,
					projectOwnerId: ME,
					ref: ref.replace("PLACEHOLDER", key),
				}),
			]);

			expect(await deleteObject(key), name).toBe(200);
			expect(existsSync(physicalPath(key)), name).toBe(false);
		}
	});

	it("认不出写法的引用（旧桶名路径）也算他人在用 → 403，文件仍在", async () => {
		const key = await writeObject("legacy-bucket-ref");
		queryRaw.mockResolvedValue([
			reference("project", "project_attachment.fileUrl", {
				ownerId: "victim",
				projectOwnerId: "victim",
				ref: `/api/uploads/file/community-dev-public/${key}`,
			}),
		]);

		expect(await deleteObject(key)).toBe(403);
		expect(existsSync(physicalPath(key))).toBe(true);
	});

	it("正文里内嵌的地址也算引用：他人作品描述里的图片删不掉，自己的不拦", async () => {
		const victimKey = await writeObject("in-victim-description");
		queryRaw.mockResolvedValue([
			reference("project", "project.description", {
				ownerId: "victim",
				projectOwnerId: "victim",
				ref: `<p>说明</p><img src="${localUploadUrl(bucket, victimKey)}">`,
			}),
		]);
		expect(await deleteObject(victimKey)).toBe(403);
		expect(existsSync(physicalPath(victimKey))).toBe(true);

		const mineKey = await writeObject("in-my-description");
		const mineUrl = localUploadUrl(bucket, mineKey);
		// 属主证明仍要有一条「就是这个对象」的引用；自己正文里的内嵌不算他人在用
		queryRaw.mockResolvedValue([
			reference("project", "project_attachment.fileUrl", {
				ownerId: ME,
				projectOwnerId: ME,
				ref: mineUrl,
			}),
			reference("project", "project.description", {
				ownerId: ME,
				projectOwnerId: ME,
				ref: `![截图](${mineUrl})`,
			}),
		]);
		expect(await deleteObject(mineKey)).toBe(200);
		expect(existsSync(physicalPath(mineKey))).toBe(false);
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

	it("自己伪造一条精确引用也删不掉：受害者正文里 / 旧桶名路径里还引用着 → 403，文件仍在", async () => {
		// 旧判定只看「精确等于这个对象的引用」是否都归自己：这两条会放行并删掉文件
		for (const [name, victimRow] of [
			[
				"stakeholder-in-description",
				(key: string) =>
					reference("project", "project.description", {
						ownerId: "victim",
						projectOwnerId: "victim",
						ref: `<img src="${localUrl(key)}">`,
					}),
			],
			[
				"stakeholder-legacy-bucket",
				(key: string) =>
					reference("project", "project_attachment.fileUrl", {
						ownerId: "victim",
						projectOwnerId: "victim",
						ref: `/api/uploads/file/community-dev-public/${key}`,
					}),
			],
		] as const) {
			const key = await writeObject(name);
			queryRaw.mockResolvedValue([
				reference("project", "project_attachment.fileUrl", {
					recordId: "my-project",
					ownerId: ME,
					projectOwnerId: ME,
					ref: localUrl(key),
				}),
				victimRow(key),
			]);

			expect(await deleteObject(key), name).toBe(403);
			expect(existsSync(physicalPath(key)), name).toBe(true);
		}
	});

	// 放在最后：额度用尽会影响后面的用例
	it("超过额度（15 分钟 30 次 / IP）返回 429", async () => {
		const key = await writeObject("rate-limited");
		queryRaw.mockResolvedValue([]);
		let status = 200;
		for (let attempt = 0; attempt < 40 && status !== 429; attempt++) {
			status = await deleteObject(key);
		}
		expect(status).toBe(429);
		expect(existsSync(physicalPath(key))).toBe(true);
	});
});
