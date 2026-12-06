import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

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
const eventRoot = path.join(
	process.cwd(),
	".data",
	"uploads",
	bucket,
	"events",
	EVENT_ID,
);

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
const physicalPath = (key: string) =>
	path.join(process.cwd(), ".data", "uploads", bucket, key);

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
	if (ORIGINAL_UPLOAD_DRIVER === undefined) {
		process.env.UPLOAD_DRIVER = undefined;
	} else {
		process.env.UPLOAD_DRIVER = ORIGINAL_UPLOAD_DRIVER;
	}
});

describe("活动照片上传：原图地址必须是本活动目录下的受管对象", () => {
	it("外部地址 → 400，服务端不去拉取，也不建照片记录", async () => {
		for (const imageUrl of [
			"https://evil.example.com/pixel.png",
			"http://169.254.169.254/latest/meta-data/",
			"/api/admin/internal",
		]) {
			expect(await uploadPhoto(imageUrl), imageUrl).toBe(400);
		}
		expect(fetchMock).not.toHaveBeenCalled();
		expect(photoDb.eventPhoto.create).not.toHaveBeenCalled();
	});

	it("别的活动的对象、活动目录外的对象 → 400", async () => {
		for (const imageUrl of [
			localUrl("events/evt_other/photos/original.png"),
			localUrl(`avatars/${ORGANIZER}.png`),
			`https://${new URL(config.storage.endpoints.public).host}/${bucket}/events/evt_other/photos/original.png`,
		]) {
			expect(await uploadPhoto(imageUrl), imageUrl).toBe(400);
		}
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("本活动目录下的原图：生成照片后原图被清理，压缩图与缩略图落盘", async () => {
		const original = writeObject(`events/${EVENT_ID}/photos/original.png`);

		expect(await uploadPhoto(localUrl(original))).toBe(200);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(existsSync(physicalPath(original))).toBe(false);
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
});
