import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
	LOCAL_UPLOAD_PATH_MARKER as LOCAL_MARKER,
	resolveStrictStorageReference,
} from "../../../storage/object-cleanup";

/**
 * 活动照片上传（POST /events/:id/photos）对客户端传入的原图地址的处理。
 *
 * 原图地址由客户端传：服务端会拉取它、处理，并在成功后删掉原图。地址不设限的话，
 * 任何组织者 / 已通过报名者都能借此让服务端去拉任意地址，或按别人的对象地址把
 * 对象删掉。这里逐条验证：
 * - 只接受本活动目录下、本站托管的对象；
 * - 原图只有在不被任何记录引用时才删。
 *
 * 走真实 local driver（压缩图 / 缩略图落盘到 .data/uploads 下，测后清理），只 mock
 * 图片处理（sharp / 水印）、审核、数据库与对象拉取。
 */
const ORIGINAL_UPLOAD_DRIVER = process.env.UPLOAD_DRIVER;
process.env.UPLOAD_DRIVER = "local";

const bucket = config.storage.bucketNames.public;
const EVENT_ID = `zz-photos-${randomUUID()}`;
const SHORT_ID = `zz-short-${randomUUID().slice(0, 8)}`;
const ORGANIZER = "organizer-1";
const localRoot = path.join(process.cwd(), ".data", "uploads", bucket);
const eventRoot = path.join(localRoot, "events", EVENT_ID);
const shortIdRoot = path.join(localRoot, "events", SHORT_ID);

const { getEventById, photoDb, queryRaw, ensureImageSafe, authState } =
	vi.hoisted(() => ({
		getEventById: vi.fn(),
		photoDb: {
			eventRegistration: { findFirst: vi.fn() },
			eventPhoto: { create: vi.fn() },
		},
		queryRaw: vi.fn(),
		ensureImageSafe: vi.fn(),
		authState: { user: { id: "organizer-1" } as Record<string, unknown> },
	}));

vi.mock("@community/lib-server/database", () => ({ getEventById }));
vi.mock("@community/lib-server/database/prisma/client", () => ({
	db: photoDb,
}));
vi.mock("@community/lib-server/database/prisma", () => ({
	db: { $queryRaw: queryRaw },
}));
vi.mock("@community/lib-server/content-moderation", () => ({
	ensureImageSafe,
}));
vi.mock("@community/lib-server/storage", () => ({
	uploadFileToS3: vi.fn(),
}));
vi.mock("@community/lib-server/storage/watermark", () => ({
	addWatermark: vi.fn(async (buffer: Buffer) => buffer),
}));
vi.mock("sharp", () => {
	const chain = {
		rotate: () => chain,
		resize: () => chain,
		jpeg: () => chain,
		toBuffer: async () => Buffer.from("processed"),
	};
	return { default: vi.fn(() => chain) };
});
vi.mock("../../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", authState.user);
		await next();
	},
}));

const localUrl = (key: string) => `/api/uploads/file/${bucket}/${key}`;
const physicalPath = (key: string) => path.join(localRoot, key);
const managedHost = new URL(config.storage.endpoints.public).host;

/** 这次原图清理查询用的筛选词（去掉按参数传入的列名标签） */
function lookupNeedles() {
	const query = queryRaw.mock.calls[0][0] as { values: unknown[] };
	return [
		...new Set(
			query.values.filter(
				(value) =>
					typeof value === "string" && value.startsWith("events/"),
			),
		),
	];
}

/** 落盘一个对象（对象存储里的既有文件） */
function writeObject(key: string) {
	const target = physicalPath(key);
	mkdirSync(path.dirname(target), { recursive: true });
	writeFileSync(target, Buffer.from("stored object"));
	return key;
}

/** 引用清单查询返回的一行 */
function referenceRow(
	kind: string,
	column: string,
	ref: string,
	recordId = "other-record",
) {
	return {
		kind,
		column,
		recordId,
		ref,
		ownerId: "victim",
		projectOwnerId: "victim",
		projectMembers: null,
		organizationAdmins: null,
		organizerId: null,
	};
}

let fetchMock: ReturnType<typeof vi.fn>;

async function uploadPhoto(imageUrl: string) {
	const { eventPhotosRouter } = await import("../photos");
	const response = await eventPhotosRouter.request(`/${EVENT_ID}/photos`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			origin: "http://localhost",
		},
		body: JSON.stringify({ imageUrl }),
	});
	return response.status;
}

beforeEach(() => {
	vi.clearAllMocks();
	authState.user = { id: ORGANIZER };
	getEventById.mockResolvedValue({
		id: EVENT_ID,
		shortId: SHORT_ID,
		organizerId: ORGANIZER,
		status: "PUBLISHED",
	});
	ensureImageSafe.mockResolvedValue({ isApproved: true });
	queryRaw.mockResolvedValue([]);
	photoDb.eventPhoto.create.mockResolvedValue({
		id: "photo_1",
		imageUrl: "thumb.jpg",
		watermarkedUrl: "compressed.jpg",
	});
	fetchMock = vi.fn(
		async () => new Response(Buffer.from("image"), { status: 200 }),
	);
	vi.stubGlobal("fetch", fetchMock);
});

afterAll(() => {
	vi.unstubAllGlobals();
	rmSync(eventRoot, { recursive: true, force: true });
	rmSync(shortIdRoot, { recursive: true, force: true });
	if (ORIGINAL_UPLOAD_DRIVER === undefined) {
		process.env.UPLOAD_DRIVER = undefined;
	} else {
		process.env.UPLOAD_DRIVER = ORIGINAL_UPLOAD_DRIVER;
	}
});

describe("活动照片上传：原图地址必须是本活动目录下的受管对象", () => {
	it("站内回读路径与受管域名绝对地址两种写法都认，解析出同一个 key", async () => {
		const key = `events/${EVENT_ID}/photos/original.png`;
		for (const imageUrl of [
			localUrl(key),
			`https://${managedHost}/${bucket}/${key}`,
		]) {
			expect(
				resolveStrictStorageReference(imageUrl, bucket),
				imageUrl,
			).toBe(key);
		}
	});

	it("其它写法一律拒绝：解析不出受管对象", () => {
		const key = `events/${EVENT_ID}/photos/original.png`;
		for (const imageUrl of [
			// 裸 key / 桶前缀路径：宽松解析认，严格解析不认
			key,
			`${bucket}/${key}`,
			`/${bucket}/${key}`,
			// 同源但不是上传回读路径
			`/events/${EVENT_ID}/photos/original.png`,
			"/api/admin/internal",
			"/_next/image?url=%2Fapi%2Fuploads%2Ffile%2Fx.png",
			// 路径穿越的几种写法
			`${LOCAL_MARKER}${bucket}/events/${EVENT_ID}/photos/../../../../organizations/logo.png`,
			`events/${EVENT_ID}/photos/../../../../organizations/logo.png`,
			// 查询串 / 片段 / 百分号编码 / 连续斜杠
			`${localUrl(key)}?v=2`,
			`${localUrl(key)}#frag`,
			`${LOCAL_MARKER}${bucket}/events/${EVENT_ID}/%2e%2e/photos/x.png`,
			`${LOCAL_MARKER}${bucket}//events/${EVENT_ID}/photos/x.png`,
			// 非受管主机、受管主机上的其它桶
			"https://evil.example.com/pixel.png",
			`https://${managedHost}@evil.example.com/${bucket}/${key}`,
			`https://${managedHost}/other-bucket/${key}`,
			// 空值
			"",
			"   ",
			null,
			undefined,
		]) {
			expect(
				resolveStrictStorageReference(imageUrl, bucket),
				String(imageUrl),
			).toBeNull();
		}
	});

	it("被拒绝的地址：400，且先校验后审核——不审核、不拉取、不建照片记录", async () => {
		const key = `events/${EVENT_ID}/photos/original.png`;
		writeObject(key);
		for (const imageUrl of [
			"https://evil.example.com/pixel.png",
			"http://169.254.169.254/latest/meta-data/",
			"/api/admin/internal",
			`/events/${EVENT_ID}/photos/original.png`,
			`${LOCAL_MARKER}${bucket}/events/${EVENT_ID}/photos/../../../../organizations/logo.png`,
			`${localUrl(key)}?v=2`,
			localUrl("events/evt_other/photos/original.png"),
			localUrl(`avatars/${ORGANIZER}.png`),
			`https://${managedHost}/${bucket}/events/evt_other/photos/original.png`,
		]) {
			vi.clearAllMocks();
			expect(await uploadPhoto(imageUrl), imageUrl).toBe(400);
			expect(ensureImageSafe, imageUrl).not.toHaveBeenCalled();
			expect(fetchMock, imageUrl).not.toHaveBeenCalled();
			expect(photoDb.eventPhoto.create, imageUrl).not.toHaveBeenCalled();
		}
		// 被拒绝的请求不会动已有对象
		expect(existsSync(physicalPath(key))).toBe(true);
	});

	it("本活动目录下的原图：生成照片后原图被清理，压缩图与缩略图落盘", async () => {
		const original = writeObject(`events/${EVENT_ID}/photos/original.png`);

		expect(await uploadPhoto(localUrl(original))).toBe(200);

		expect(ensureImageSafe).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(existsSync(physicalPath(original))).toBe(false);
		expect(lookupNeedles()).toEqual([original]);
		expect(photoDb.eventPhoto.create).toHaveBeenCalledTimes(1);
		const created = photoDb.eventPhoto.create.mock.calls[0][0].data;
		expect(created.imageUrl).toMatch(
			new RegExp(
				`^events/${EVENT_ID}/photos/thumb_\\d+_${ORGANIZER}\\.jpg$`,
			),
		);
		expect(existsSync(physicalPath(created.imageUrl))).toBe(true);
		expect(existsSync(physicalPath(created.watermarkedUrl))).toBe(true);
	});

	it("受管域名绝对地址写法的原图同样接受", async () => {
		const original = writeObject(`events/${EVENT_ID}/photos/original.png`);
		const absolute = `https://${managedHost}/${bucket}/${original}`;
		// 服务端拉取的是这个绝对地址
		fetchMock.mockImplementation(
			async () => new Response(Buffer.from("image"), { status: 200 }),
		);

		expect(await uploadPhoto(absolute)).toBe(200);

		expect(fetchMock.mock.calls[0][0]).toBe(absolute);
		expect(existsSync(physicalPath(original))).toBe(false);
	});

	it("经短链目录上传的原图也接受", async () => {
		const original = writeObject(`events/${SHORT_ID}/photos/original.png`);
		expect(await uploadPhoto(localUrl(original))).toBe(200);
		expect(existsSync(physicalPath(original))).toBe(false);
	});

	it("传的是别人仍在使用的图片：照片照常生成，但对象保留", async () => {
		// 受害者的附件落在本活动目录下，能通过地址校验；它仍被受害者作品引用
		const victimObject = writeObject(
			`events/${EVENT_ID}/submissions/victim-attachment.png`,
		);
		queryRaw.mockResolvedValue([
			referenceRow(
				"project",
				"project_attachment.fileUrl",
				localUrl(victimObject),
			),
		]);

		expect(await uploadPhoto(localUrl(victimObject))).toBe(200);

		// 按对象的 storage path 查引用（不是按传入的原始地址）
		expect(lookupNeedles()).toEqual([victimObject]);
		expect(existsSync(physicalPath(victimObject))).toBe(true);
		expect(photoDb.eventPhoto.create).toHaveBeenCalledTimes(1);
	});

	it("引用查询失败 → 原图保留（查不清就不删）", async () => {
		const original = writeObject(`events/${EVENT_ID}/photos/original.png`);
		queryRaw.mockRejectedValue(new Error("db down"));
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(await uploadPhoto(localUrl(original))).toBe(200);

		expect(existsSync(physicalPath(original))).toBe(true);
		warn.mockRestore();
	});

	// 放在最后：额度用尽会影响后面的用例
	it("超过额度（15 分钟 60 次 / IP）返回 429", async () => {
		let status = 400;
		for (let attempt = 0; attempt < 70 && status !== 429; attempt++) {
			// 被拒绝的地址也会计入额度
			status = await uploadPhoto("https://evil.example.com/pixel.png");
		}
		expect(status).toBe(429);
	});
});
