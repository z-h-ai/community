import { deflateSync, inflateSync } from "node:zlib";
import type { UploadPurpose } from "@community/lib-shared/uploads/purposes";
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * 「投屏展示与网页快照」端到端验收的共用造数与工具。
 *
 * 造数全部走真实接口（注册、建活动、报名、上传、投稿），不直改数据库。
 * 运行前提：注入 E2E_BASE_URL 指向一个连着真实数据库、上传通道可用的实例。
 */

export const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8997";
export const EV = process.env.SHOWCASE_EVIDENCE_DIR ?? "/tmp/showcase-evidence";
// config.storage.bucketNames.public：实例注入 NEXT_PUBLIC_BUCKET_NAME 时派生为
// 测试桶，测试进程读不到实例的 env，用 E2E_UPLOAD_BUCKET 对齐；默认是生产桶名
export const BUCKET =
	process.env.E2E_UPLOAD_BUCKET?.trim() || "hackweek-public-1303088253";
export const STAMP = Date.now().toString(36).slice(-6);
export const PASSWORD = "Test-Showcase-Pass-2026";
export const DEMO_HOST = "showcase-demo.example.com";
export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

export interface Creds {
	email: string;
	password: string;
}

export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type Rgb = [number, number, number];

export interface SnapshotRecord {
	url: string;
	capturedAt: string | null;
	width: number | null;
	height: number | null;
	source: string | null;
}

export interface SubmissionRecord {
	id: string;
	name: string;
	demoUrl: string | null;
	status: string;
	pageSnapshot: SnapshotRecord | null;
}

export interface ApiResult<T = Record<string, unknown>> {
	status: number;
	body: T;
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type FetchOptions = NonNullable<Parameters<APIRequestContext["fetch"]>[1]>;

export async function call<T = Record<string, unknown>>(
	request: APIRequestContext,
	method: HttpMethod,
	url: string,
	cookie?: string,
	data?: unknown,
): Promise<ApiResult<T>> {
	const options: FetchOptions = {
		method,
		headers: cookie ? { origin: BASE, cookie } : { origin: BASE },
	};
	if (data !== undefined) {
		options.data = data as FetchOptions["data"];
	}
	const response = await request.fetch(
		url.startsWith("http") ? url : `${BASE}${url}`,
		options,
	);
	const text = await response.text();
	let body: unknown = null;
	if (text) {
		try {
			body = JSON.parse(text);
		} catch {
			body = { raw: text.slice(0, 500) };
		}
	}
	return { status: response.status(), body: body as T };
}

const describeResult = (result: ApiResult) =>
	`${result.status} ${JSON.stringify(result.body).slice(0, 300)}`;

export async function signUp(
	request: APIRequestContext,
	tag: string,
	name: string,
): Promise<Creds> {
	const creds: Creds = {
		email: `showcase-${tag}-${STAMP}@example.com`,
		password: PASSWORD,
	};
	const res = await call(
		request,
		"POST",
		"/api/auth/sign-up/email",
		undefined,
		{
			name,
			...creds,
		},
	);
	expect(res.status, `注册 ${tag}: ${describeResult(res)}`).toBe(200);
	return creds;
}

export async function sessionCookie(
	request: APIRequestContext,
	creds: Creds,
): Promise<string> {
	const res = await request.post(`${BASE}/api/auth/sign-in/email`, {
		data: creds,
		headers: { origin: BASE },
	});
	if (!res.ok()) {
		throw new Error(
			`登录失败 ${creds.email}: ${res.status()} ${(await res.text()).slice(0, 200)}`,
		);
	}
	return res
		.headersArray()
		.filter((header) => header.name.toLowerCase() === "set-cookie")
		.map((header) => header.value.split(";")[0])
		.join("; ");
}

/** 把接口登录拿到的会话写进浏览器上下文（等价于登录后的登录态） */
export async function addSessionCookie(
	context: BrowserContext,
	cookieHeader: string,
): Promise<void> {
	const hostname = new URL(BASE).hostname;
	await context.addCookies(
		cookieHeader.split("; ").map((pair) => {
			const index = pair.indexOf("=");
			return {
				name: pair.slice(0, index),
				value: pair.slice(index + 1),
				domain: hostname,
				path: "/",
				httpOnly: true,
				secure: false,
				sameSite: "Lax" as const,
			};
		}),
	);
}

/** 新注册用户首次进前台会弹「绑定手机号」层，先跳过再断言页面内容 */
export async function dismissPhoneBind(page: Page): Promise<void> {
	const skip = page.getByRole("button", { name: "暂时跳过" });
	if (await skip.isVisible().catch(() => false)) {
		await skip.click();
		await page.waitForLoadState("networkidle");
	}
}

/** 走真实登录页登录（提交表单等页面流程用） */
export async function uiLogin(page: Page, creds: Creds): Promise<void> {
	await page.goto("/auth/login/email");
	const emailInput = page.getByRole("textbox", { name: "邮箱" });
	await emailInput.waitFor({ state: "visible", timeout: 30000 });
	// 输入框是服务端渲染的，比水合早：等水合完成再点，否则点击会丢（WebKit / iPhone
	// 模拟下开发模式水合明显更慢）
	await page.waitForLoadState("networkidle");
	await emailInput.fill(creds.email);
	await page.getByRole("textbox", { name: "密码" }).fill(creds.password);
	await page
		.getByRole("button", { name: /登录|log ?in|sign ?in/i })
		.first()
		.click();
	// 登录成功后的跳转是客户端路由：WebKit / iPhone 模拟下比 networkidle 晚，等它离开登录页
	await page.waitForURL((url) => !url.pathname.startsWith("/auth/login"), {
		timeout: 30000,
	});
	await page.waitForLoadState("networkidle");
	await dismissPhoneBind(page);
}

export const absoluteUrl = (url: string) =>
	url.startsWith("/") ? `${BASE}${url}` : url;

/** 建一个已发布、已开放投稿与投票的黑客松活动，返回活动 id */
export async function createVotingEvent(
	request: APIRequestContext,
	organizerCookie: string,
	title: string,
): Promise<string> {
	const now = Date.now();
	const created = await call(
		request,
		"POST",
		"/api/events",
		organizerCookie,
		{
			title,
			type: "HACKATHON",
			isOnline: false,
			address: "上海市测试点",
			startTime: new Date(now + 2 * HOUR).toISOString(),
			endTime: new Date(now + 2 * DAY).toISOString(),
			registrationDeadline: new Date(now + HOUR).toISOString(),
			richContent: "<p>投屏展示与网页快照验收活动</p>",
			requireApproval: false,
			requireProjectSubmission: false,
			submissionsEnabled: true,
			submissionsOpen: true,
			status: "PUBLISHED",
			hackathonConfig: {
				voting: {
					allowPublicVoting: true,
					publicVotingScope: "ALL",
					publicVotingMode: "FIXED_QUOTA",
					publicVoteQuota: 5,
				},
			},
			tags: ["showcase-e2e"],
		},
	);
	expect(created.status, `创建活动: ${describeResult(created)}`).toBeLessThan(
		300,
	);
	const body = created.body;
	const nested = (body.event ?? body.data ?? body) as { id?: string };
	expect(nested?.id, "创建活动应返回 id").toBeTruthy();
	const eventId = String(nested?.id);
	// 投票开关创建接口不落，需要单独更新一次
	const opened = await call(
		request,
		"PUT",
		`/api/events/${eventId}`,
		organizerCookie,
		{
			votingOpen: true,
		},
	);
	expect(opened.status, `开放投票: ${describeResult(opened)}`).toBe(200);
	return eventId;
}

export async function register(
	request: APIRequestContext,
	cookie: string,
	eventId: string,
	label: string,
): Promise<void> {
	const res = await call(
		request,
		"POST",
		`/api/events/${eventId}/register`,
		cookie,
		{
			note: "投屏验收",
		},
	);
	expect(res.status, `${label}报名: ${describeResult(res)}`).toBeLessThan(
		300,
	);
}

export async function createSubmission(
	request: APIRequestContext,
	cookie: string,
	eventId: string,
	payload: Record<string, unknown>,
): Promise<string> {
	const res = await call(
		request,
		"POST",
		`/api/events/${eventId}/submissions`,
		cookie,
		{ communityUseAuthorization: true, ...payload },
	);
	expect(
		res.status,
		`投稿「${String(payload.name)}」: ${describeResult(res)}`,
	).toBeLessThan(300);
	return String((res.body as { data: { id: string } }).data.id);
}

export async function listSubmissions(
	request: APIRequestContext,
	cookie: string,
	eventId: string,
): Promise<SubmissionRecord[]> {
	const res = await call<{ data: { submissions: SubmissionRecord[] } }>(
		request,
		"GET",
		`/api/events/${eventId}/submissions`,
		cookie,
	);
	expect(res.status, `读取作品列表: ${describeResult(res)}`).toBe(200);
	return res.body.data.submissions;
}

export async function findSubmissionByName(
	request: APIRequestContext,
	cookie: string,
	eventId: string,
	name: string,
): Promise<SubmissionRecord> {
	const submissions = await listSubmissions(request, cookie, eventId);
	const found = submissions.find((submission) => submission.name === name);
	expect(found, `应能查到作品「${name}」`).toBeTruthy();
	return found as SubmissionRecord;
}

/** upload 的造数选项：声明用途，对象 key 由服务端按用途分配 */
export interface UploadOptions {
	purpose: UploadPurpose;
	eventId?: string;
	organizationId?: string;
	contentType?: string;
	/** 原文件名，只用来取扩展名；缺省时按 contentType 兜底 */
	filename?: string;
}

export interface UploadResult {
	/** 可直接访问的公开地址（local 驱动下是站内相对路径） */
	url: string;
	/** 服务端分配的对象 key */
	path: string;
}

// 未提供 filename 时按 contentType 取扩展名的兜底名（服务端只取扩展名）
const FALLBACK_FILENAME_BY_TYPE: Record<string, string> = {
	"image/png": "fixture.png",
	"image/jpeg": "fixture.jpg",
	"video/mp4": "fixture.mp4",
	"application/pdf": "fixture.pdf",
};

/** 经上传通道上传一个文件：按用途申请上传位置（服务端分配 key），再 PUT 到分配地址 */
export async function upload(
	request: APIRequestContext,
	cookie: string,
	body: Buffer,
	options: UploadOptions,
): Promise<UploadResult> {
	const params: Record<string, string> = { purpose: options.purpose };
	if (options.contentType) {
		params.contentType = options.contentType;
	}
	params.filename =
		options.filename ??
		FALLBACK_FILENAME_BY_TYPE[options.contentType ?? ""] ??
		`fixture-${STAMP}.bin`;
	if (options.eventId) {
		params.eventId = options.eventId;
	}
	if (options.organizationId) {
		params.organizationId = options.organizationId;
	}

	const signed = await request.post(`${BASE}/api/uploads/signed-upload-url`, {
		params,
		headers: { cookie, origin: BASE },
	});
	expect(
		signed.ok(),
		`signed-upload-url 应成功: ${options.purpose} ${signed.status()} ${await signed.text()}`,
	).toBeTruthy();
	const { signedUrl, publicUrl, path } = (await signed.json()) as {
		signedUrl: string;
		publicUrl: string;
		path: string;
	};
	// local 驱动下 signedUrl 是同源相对路径，PUT 需要带站点会话；对象存储是绝对地址
	const sameOrigin = signedUrl.startsWith("/");
	const headers: Record<string, string> = {};
	if (options.contentType) {
		headers["content-type"] = options.contentType;
	}
	if (sameOrigin) {
		headers.cookie = cookie;
	}
	const put = await request.put(
		sameOrigin ? `${BASE}${signedUrl}` : signedUrl,
		{ headers, data: body },
	);
	expect(put.ok(), `上传应成功: ${path} ${put.status()}`).toBeTruthy();
	return { url: publicUrl, path };
}

// ---- 图片与像素工具（无第三方依赖） ----

const crcTable = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(buf: Buffer): number {
	let c = 0xffffffff;
	for (const byte of buf) {
		c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
	}
	return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([length, body, crc]);
}

/** 生成一张按行着色的 RGB PNG（用来做颜色可区分的封面/快照素材） */
export function makePng(
	width: number,
	height: number,
	rowColor: (y: number, height: number) => Rgb,
): Buffer {
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = 2;
	const rows: Buffer[] = [];
	for (let y = 0; y < height; y++) {
		rows.push(
			Buffer.concat([
				Buffer.from([0]),
				Buffer.alloc(width * 3).fill(Buffer.from(rowColor(y, height))),
			]),
		);
	}
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk("IHDR", ihdr),
		pngChunk("IDAT", deflateSync(Buffer.concat(rows))),
		pngChunk("IEND", Buffer.alloc(0)),
	]);
}

/** 像作品网页的截图：深色导航条 + 蓝色横幅 + 浅色正文（中心是浅色） */
export const snapshotLikePng = () =>
	makePng(1280, 720, (y, height) => {
		if (y < height * 0.08) return [31, 41, 55];
		if (y < height * 0.36) return [37, 99, 235];
		return [237, 242, 247];
	});

export const solidPng = (color: Rgb, size = 600) =>
	makePng(size, size, () => color);

/** 读出 PNG 左上角像素（截图 clip 成 1×1 后取色用） */
export function pngFirstPixel(buf: Buffer): Rgb {
	const chunks: Buffer[] = [];
	for (let offset = 8; offset < buf.length; ) {
		const length = buf.readUInt32BE(offset);
		const type = buf.toString("ascii", offset + 4, offset + 8);
		if (type === "IDAT") {
			chunks.push(buf.subarray(offset + 8, offset + 8 + length));
		}
		offset += 12 + length;
	}
	const raw = inflateSync(Buffer.concat(chunks));
	// 左上角像素在各种行滤波下都等于原始字节；RGB 与 RGBA 的前三位相同
	return [raw[1], raw[2], raw[3]];
}

/** 把 RGB 归到几个颜色类别，断言「画面显示的是哪张素材」 */
export function classifyPixel([r, g, b]: Rgb): string {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const saturation = max === 0 ? 0 : delta / max;
	if (saturation < 0.2) {
		return max / 255 > 0.6 ? "light" : "dark";
	}
	let hue = 0;
	if (max === r) {
		hue = ((g - b) / delta) % 6;
	} else if (max === g) {
		hue = (b - r) / delta + 2;
	} else {
		hue = (r - g) / delta + 4;
	}
	hue *= 60;
	if (hue < 0) hue += 360;
	if (hue < 75) return "orange";
	if (hue < 170) return "green";
	if (hue < 285) return "blue";
	return "magenta";
}

/** 直接打开一张图片地址，取画面中心的颜色类别（PNG/JPEG 都适用） */
export async function imageCenterColor(
	page: Page,
	url: string,
): Promise<string> {
	await page.goto(absoluteUrl(url));
	await page.waitForLoadState("load");
	const rgb = await page.evaluate(() => {
		const image = document.querySelector("img");
		if (!(image instanceof HTMLImageElement)) {
			throw new Error("页面里没有图片");
		}
		const canvas = document.createElement("canvas");
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		const context = canvas.getContext("2d");
		if (!context) {
			throw new Error("canvas 2d 不可用");
		}
		context.drawImage(image, 0, 0);
		const pixel = context.getImageData(
			Math.floor(canvas.width / 2),
			Math.floor(canvas.height / 2),
			1,
			1,
		).data;
		return [pixel[0], pixel[1], pixel[2]];
	});
	return classifyPixel(rgb as Rgb);
}
