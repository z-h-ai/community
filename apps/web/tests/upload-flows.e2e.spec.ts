import type { UploadPurpose } from "@community/lib-shared/uploads/purposes";
import {
	type APIRequestContext,
	type Locator,
	type Page,
	type Response as PlaywrightResponse,
	expect,
	test,
} from "@playwright/test";
import {
	BASE,
	BUCKET,
	type Creds,
	STAMP,
	absoluteUrl,
	call,
	createVotingEvent,
	dismissPhoneBind,
	register,
	sessionCookie,
	signUp,
	solidPng,
	uiLogin,
} from "./helpers/showcase-fixture";

/**
 * COM-3 · 迁移后上传入口端到端验收（真实 UI 交互，local 或 S3 driver 实例）。
 *
 * 证明：页面上每个迁移过的上传入口向 /api/uploads/signed-upload-url 只声明
 * purpose（query 带 purpose，不再带客户端自报的 bucket/path），对象 key 全部
 * 由服务端按用途分配（按用途断言 key 目录 + 断言 key 不取自所选本地文件名），
 * 上传字节能从 publicUrl 原样回读，且业务写入闭环（头像/组织字段/照片记录/
 * 富文本图片/项目截图落库），全程 /api/uploads/* 与直传 PUT 无 4xx/5xx，且
 * 没有回退到 direct-upload（签名直传一次成功）：
 * - 头像：/me/edit 裁剪确认后 purpose=avatar → ^<userId>-<uuid>.png$
 * - 组织 Logo：org settings 裁剪确认后 organization-logo → ^<orgId>-<uuid>.png$
 * - 组织封面：organization-cover → ^cover-<orgId>-<uuid>.png$
 * - 观众群二维码（ImageUpload）：purpose=image → ^public/<uuid>.png$
 * - 活动相册照片：/events/<id>/photos，event-photo → ^events/<id>/photos/<uuid>.png$
 *   （产品语义：服务端压缩加水印后按 compressed_/thumb_ 落新对象并回收原图，
 *   因此本流程不回读原图字节，改为断言压缩/缩略图产出可读 + 照片记录落库）
 * - 投稿表单富文本插图：rich-text → ^event-content/<uuid>.png$，随作品保存
 * - 项目截图：/projects/create，project-screenshot → ^public/project-screenshots/<uuid>.png$，
 *   随项目创建落库
 *
 * 运行（复用外部实例，不起 dev 进程；实例 UPLOAD_DRIVER=local 或 =s3 均可，
 * S3 下页面直传 PUT 发往对象存储，E2E_UPLOAD_BUCKET 须与实例的桶一致）：
 *   cd apps/web && E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://127.0.0.1:8998 \
 *     E2E_UPLOAD_BUCKET=community-e2e-public \
 *     ./node_modules/.bin/playwright test tests/upload-flows.e2e.spec.ts \
 *     --config=playwright.config.ts --workers=1 --retries=0 --reporter=list
 */

// 服务端分配的 uuid 部分（randomUUID 小写 8-4-4-4-12）
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SIGNED_ALLOC_PATH = "/api/uploads/signed-upload-url";
const DIRECT_UPLOAD_PATH = "/api/uploads/direct-upload";
// 直传 PUT 的地址两种 driver 都以 /<bucket>/<key> 结尾：local 是同源
// /api/uploads/file/<bucket>/<path>?t=...，S3 是对象存储上的绝对地址
// （<endpoint>/<bucket>/<key>?X-Amz-...）。按这一段识别，同一套用例两种 driver 都能跑
const UPLOAD_PUT_SEGMENT = `/${BUCKET}/`;

const escapeRegExp = (value: string) =>
	value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface UploadAllocationBody {
	signedUrl: string;
	publicUrl: string;
	path: string;
}

interface UploadTrafficRecord {
	method: string;
	url: string;
	status: number;
	/** direct-upload 的 multipart 请求体原文（其余端点为 undefined） */
	postData?: string;
}

interface PickedFile {
	name: string;
	mimeType: string;
	buffer: Buffer;
}

interface AllocationExpectation {
	purpose: UploadPurpose;
	keyRegex: RegExp;
	localFilename: string;
}

interface UploadMonitoring {
	traffic: UploadTrafficRecord[];
	/** 直传 PUT 的请求体（key = URL pathname，请求事件期同步抓取） */
	putBodies: Map<string, Buffer>;
}

/** 记录页面发出的 /api/uploads/* 流量（no-4xx 断言用）与直传 PUT 请求体 */
const attachUploadMonitoring = async (
	page: Page,
): Promise<UploadMonitoring> => {
	const traffic: UploadTrafficRecord[] = [];
	const putBodies = new Map<string, Buffer>();
	// fetch(File) 的 PUT 请求体是 blob 背书，只有开路由拦截 Playwright 才能
	// 拿到字节（纯 request 事件上 postDataBuffer() 为 null）；continue() 放行
	await page.route(`**${UPLOAD_PUT_SEGMENT}**`, async (route) => {
		const request = route.request();
		if (request.method() === "PUT") {
			const body = request.postDataBuffer();
			if (body) {
				putBodies.set(new URL(request.url()).pathname, body);
			}
		}
		await route.continue();
	});
	page.on("response", (res) => {
		const url = new URL(res.url());
		// S3 driver 的直传 PUT 发往对象存储（跨源），一并记下状态
		const isStoragePut =
			res.request().method() === "PUT" &&
			url.pathname.includes(UPLOAD_PUT_SEGMENT);
		if (!url.pathname.startsWith("/api/uploads/") && !isStoragePut) {
			return;
		}
		const request = res.request();
		const method = request.method();
		traffic.push({
			method,
			url: res.url(),
			status: res.status(),
			...(method === "POST" && url.pathname === DIRECT_UPLOAD_PATH
				? { postData: request.postData() ?? "" }
				: {}),
		});
	});
	return { traffic, putBodies };
};

/** 按分配到的 key 取回页面 PUT 的原始字节（pathname 以 key 结尾） */
const putBodyFor = (
	monitoring: UploadMonitoring,
	allocation: UploadAllocationBody,
): Buffer => {
	const pathname = [...monitoring.putBodies.keys()].find((candidate) =>
		candidate.endsWith(`/${allocation.path}`),
	);
	expect(
		pathname,
		`应捕捉到 ${allocation.path} 的直传请求体，实捕: ${[...monitoring.putBodies.keys()].join(", ") || "(无)"}`,
	).toBeTruthy();
	return monitoring.putBodies.get(pathname as string) as Buffer;
};

const expectNoUploadErrors = (records: UploadTrafficRecord[]) => {
	for (const record of records) {
		expect(
			record.status,
			`上传通道不应失败: ${record.method} ${record.url}`,
		).toBeLessThan(400);
		if (record.postData !== undefined) {
			expect(
				record.postData.includes('name="bucket"') ||
					record.postData.includes('name="path"'),
				`direct-upload 不得自报 bucket/path: ${record.url}`,
			).toBe(false);
		}
	}
	// 共享封装在签名直传失败时会回退 direct-upload：回退成功会让流程「看起来
	// 通过」，却说明签名直传坏了（例如对象存储跨源配置不对）。这里要求一次成功
	expect(
		records.some(
			(record) =>
				record.method === "POST" &&
				new URL(record.url).pathname === DIRECT_UPLOAD_PATH,
		),
		`签名直传应一次成功，不应回退到 ${DIRECT_UPLOAD_PATH}: ${records
			.map((record) => `${record.method} ${record.status} ${record.url}`)
			.join(" | ")}`,
	).toBe(false);
};

const isSignedAllocation = (res: PlaywrightResponse) =>
	res.request().method() === "POST" &&
	new URL(res.url()).pathname === SIGNED_ALLOC_PATH;

const isUploadPut = (res: PlaywrightResponse) =>
	res.request().method() === "PUT" &&
	new URL(res.url()).pathname.includes(UPLOAD_PUT_SEGMENT);

const isPostTo = (pathname: string) => (res: PlaywrightResponse) =>
	res.request().method() === "POST" &&
	new URL(res.url()).pathname === pathname;

// 业务写入既有 POST（update-user、投稿/照片提交）也有 PUT（组织更新）
const isRequestTo = (pathname: string) => (res: PlaywrightResponse) =>
	["POST", "PUT"].includes(res.request().method()) &&
	new URL(res.url()).pathname === pathname;

/**
 * 断言一次分配：只声明 purpose（无 bucket/path），key 目录匹配该用途约定，
 * 且 key 不取自本地所选文件名（服务端命名）。返回分配结果供回读/落库断言。
 */
async function expectAllocation(
	response: PlaywrightResponse,
	expected: AllocationExpectation,
): Promise<UploadAllocationBody> {
	expect(response.status(), `上传位置分配应成功: ${response.url()}`).toBe(
		200,
	);
	const url = new URL(response.url());
	expect(
		url.searchParams.get("purpose"),
		`分配请求应声明 purpose=${expected.purpose}`,
	).toBe(expected.purpose);
	expect(
		url.searchParams.has("bucket"),
		`分配请求不应携带 bucket: ${response.url()}`,
	).toBe(false);
	expect(
		url.searchParams.has("path"),
		`分配请求不应携带 path: ${response.url()}`,
	).toBe(false);
	const body = (await response.json()) as UploadAllocationBody;
	expect(body.path, `分配的 key 应匹配 ${expected.keyRegex}`).toMatch(
		expected.keyRegex,
	);
	const localStem = expected.localFilename.replace(/\.[^.]+$/, "");
	expect(
		body.path.includes(localStem),
		`key 不应取自本地文件名（应服务端命名）: ${body.path}`,
	).toBe(false);
	return body;
}

/** publicUrl 回读：200 且字节与页面 PUT 的完全一致 */
async function expectReadbackEquals(
	request: APIRequestContext,
	publicUrl: string,
	uploaded: Buffer,
) {
	const res = await request.get(absoluteUrl(publicUrl));
	expect(res.status(), `publicUrl 回读应 200: ${publicUrl}`).toBe(200);
	const readback = Buffer.from(await res.body());
	expect(
		readback.equals(uploaded),
		`回读字节应与页面 PUT 的一致: ${publicUrl}`,
	).toBe(true);
}

/**
 * 走 dropzone 选图 → 裁剪弹窗确认（Save）→ 断言分配/直传/业务写入整条链。
 * followupPathname 传业务写入请求路径（如组织 PUT、update-user）时一并等它
 * 完成并断言成功。
 */
async function uploadViaCropDialog(
	page: Page,
	input: Locator,
	file: PickedFile,
	expected: AllocationExpectation,
	followupPathname?: string,
): Promise<UploadAllocationBody> {
	await input.setInputFiles(file);
	const save = page.getByRole("dialog").getByRole("button", { name: "Save" });
	await expect(save).toBeVisible({ timeout: 30000 });
	const [allocationResponse, putResponse, followup] = await Promise.all([
		page.waitForResponse(isSignedAllocation),
		page.waitForResponse(isUploadPut),
		followupPathname
			? page.waitForResponse(isRequestTo(followupPathname))
			: Promise.resolve(null),
		save.click(),
	]);
	const allocation = await expectAllocation(allocationResponse, expected);
	expect(putResponse.status(), `直传应成功: ${allocation.path}`).toBeLessThan(
		300,
	);
	if (followup) {
		expect(
			(followup as PlaywrightResponse).status(),
			`业务写入应成功: ${followupPathname}`,
		).toBeLessThan(400);
	}
	return allocation;
}

/** 开发模式页面水合完成前不可交互：等 networkidle 并跳过绑手机引导层 */
const waitHydrated = async (page: Page) => {
	await page.waitForLoadState("networkidle");
	await dismissPhoneBind(page);
};

/** 页面上所有 <img> 的 src 拼接（断言某张图已展示用） */
const allImageSrcs = (page: Page) =>
	page.evaluate(() =>
		Array.from(document.querySelectorAll("img"))
			.map((img) => img.getAttribute("src"))
			.join(" "),
	);

test.describe("迁移后上传入口（purpose 声明 + 服务端分配 key）", () => {
	test.setTimeout(240_000);

	test("头像上传：/me/edit 裁剪确认 → avatar 目录 + 会话头像落库", async ({
		page,
		request,
	}) => {
		const creds = await signUp(request, "avatar", "头像上传E2E");
		const cookie = await sessionCookie(request, creds);
		const session = await call<{ user?: { id?: string } }>(
			request,
			"GET",
			"/api/auth/get-session",
			cookie,
		);
		expect(session.status, "get-session 应成功").toBe(200);
		const userId = session.body.user?.id;
		expect(userId, "get-session 应返回用户 id").toBeTruthy();

		const monitoring = await attachUploadMonitoring(page);
		await uiLogin(page, creds);
		await page.goto("/me/edit");
		await waitHydrated(page);

		const localFile = "avatar-original-upload-e2e.png";
		const allocation = await uploadViaCropDialog(
			page,
			page.locator("input[type=file]").first(),
			{
				name: localFile,
				mimeType: "image/png",
				buffer: solidPng([10, 160, 90]),
			},
			{
				purpose: "avatar",
				keyRegex: new RegExp(
					`^${escapeRegExp(userId as string)}-${UUID}\\.png$`,
				),
				localFilename: localFile,
			},
			"/api/auth/update-user",
		);
		await expectReadbackEquals(
			request,
			allocation.publicUrl,
			putBodyFor(monitoring, allocation),
		);

		// 业务写入：updateUser + reloadSession 后头像组件展示新图
		await expect
			.poll(() => allImageSrcs(page), { timeout: 30000 })
			.toContain(allocation.path);
		// 重新登录取全新会话（旧会话的 cookie 缓存里 user.image 是旧值）
		const freshCookie = await sessionCookie(request, creds);
		const sessionAfter = await call<{ user?: { image?: string } }>(
			request,
			"GET",
			"/api/auth/get-session",
			freshCookie,
		);
		expect(
			sessionAfter.body.user?.image ?? "",
			"会话 user.image 应落服务端分配的 publicUrl",
		).toContain(allocation.path);

		expectNoUploadErrors(monitoring.traffic);
	});

	test("组织 Logo + 封面 + 观众群二维码：settings 三入口按用途分配并随组织保存", async ({
		page,
		request,
	}) => {
		// 创建组织需要社区成员资格（新朋友门槛）：dev mock 用户直接置 MEMBER
		const memberLogin = await request.post(
			`${BASE}/api/dev-auth/wechat-mock/login`,
			{
				data: {
					nickname: `上传E2E-${STAMP}`,
					membershipLevel: "MEMBER",
				},
				headers: { origin: BASE },
			},
		);
		expect(memberLogin.ok(), "dev mock 登录应成功").toBeTruthy();
		const memberCookie = memberLogin
			.headersArray()
			.filter((h) => h.name.toLowerCase() === "set-cookie")
			.map((h) => h.value.split(";")[0])
			.join("; ");
		const memberCreds: Creds = {
			email: "wechat-dev@wechat.mock",
			password: "wechat-dev-password",
		};

		const created = await call<{ id: string; slug: string }>(
			request,
			"POST",
			"/api/organizations/create",
			memberCookie,
			{
				name: `上传E2E组织-${STAMP}`,
				summary: "上传链路验收组织",
				description: "验证组织上传入口走服务端分配 key 的端到端链路",
				location: "上海市",
				tags: ["e2e"],
				logo: "",
				coverImage: "",
				audienceQrCode: "",
				membershipRequirements: "",
			},
		);
		expect(
			created.status,
			`创建组织: ${JSON.stringify(created.body).slice(0, 200)}`,
		).toBeLessThan(300);
		const orgId = created.body.id;
		const orgSlug = created.body.slug;
		const orgUpdatePath = `/api/organizations/${orgId}`;
		const readOrg = async () => {
			const res = await call<{
				logo?: string | null;
				coverImage?: string | null;
				audienceQrCode?: string | null;
			}>(request, "GET", `/api/organizations/by-slug/${orgSlug}`);
			expect(res.status, "组织 by-slug 读取应成功").toBe(200);
			return res.body;
		};

		const monitoring = await attachUploadMonitoring(page);
		await uiLogin(page, memberCreds);
		await page.goto(`/orgs/${orgSlug}/settings/general`);
		await waitHydrated(page);

		// ── Logo（organization-logo → ^<orgId>-<uuid>.png$）──
		const logoLocalFile = "logo-original-upload-e2e.png";
		const logo = await uploadViaCropDialog(
			page,
			page.locator("div.size-24.shrink-0").locator("input[type=file]"),
			{
				name: logoLocalFile,
				mimeType: "image/png",
				buffer: solidPng([200, 120, 30]),
			},
			{
				purpose: "organization-logo",
				keyRegex: new RegExp(`^${escapeRegExp(orgId)}-${UUID}\\.png$`),
				localFilename: logoLocalFile,
			},
			orgUpdatePath,
		);
		await expectReadbackEquals(
			request,
			logo.publicUrl,
			putBodyFor(monitoring, logo),
		);
		await expect
			.poll(async () => (await readOrg()).logo ?? "", { timeout: 30000 })
			.toContain(logo.path);

		// ── 封面（organization-cover → ^cover-<orgId>-<uuid>.png$）──
		const coverLocalFile = "cover-original-upload-e2e.png";
		const cover = await uploadViaCropDialog(
			page,
			page.locator('div[class*="aspect-"]').locator("input[type=file]"),
			{
				name: coverLocalFile,
				mimeType: "image/png",
				buffer: solidPng([30, 90, 200]),
			},
			{
				purpose: "organization-cover",
				keyRegex: new RegExp(
					`^cover-${escapeRegExp(orgId)}-${UUID}\\.png$`,
				),
				localFilename: coverLocalFile,
			},
			orgUpdatePath,
		);
		await expectReadbackEquals(
			request,
			cover.publicUrl,
			putBodyFor(monitoring, cover),
		);
		await expect
			.poll(async () => (await readOrg()).coverImage ?? "", {
				timeout: 30000,
			})
			.toContain(cover.path);

		// ── 观众群二维码（ImageUpload，purpose=image → ^public/<uuid>.png$）──
		const qrLocalFile = "audience-qr-original-upload-e2e.png";
		const [qrAllocationResponse, qrPut] = await Promise.all([
			page.waitForResponse(isSignedAllocation),
			page.waitForResponse(isUploadPut),
			page
				.locator("div.space-y-2")
				.filter({ hasText: "观众群二维码" })
				.locator("input[type=file]")
				.setInputFiles({
					name: qrLocalFile,
					mimeType: "image/png",
					buffer: solidPng([90, 20, 160]),
				}),
		]);
		const qr = await expectAllocation(qrAllocationResponse, {
			purpose: "image",
			keyRegex: new RegExp(`^public/${UUID}\\.png$`),
			localFilename: qrLocalFile,
		});
		expect(qrPut.status(), `二维码直传应成功: ${qr.path}`).toBeLessThan(
			300,
		);
		await expectReadbackEquals(
			request,
			qr.publicUrl,
			putBodyFor(monitoring, qr),
		);
		// 上传成功后表单变脏，「保存设置」可点，落库 audienceQrCode
		const saveOrg = page.getByRole("button", { name: "保存设置" });
		await expect(saveOrg).toBeEnabled({ timeout: 30000 });
		const [qrUpdate] = await Promise.all([
			page.waitForResponse(isRequestTo(orgUpdatePath)),
			saveOrg.click(),
		]);
		expect(qrUpdate.status(), "组织设置保存应成功").toBeLessThan(400);
		await expect
			.poll(async () => (await readOrg()).audienceQrCode ?? "", {
				timeout: 30000,
			})
			.toContain(qr.path);

		expectNoUploadErrors(monitoring.traffic);
	});

	test("活动相册照片：报名用户经 /events/<id>/photos 上传 → 照片记录落库且压缩图可读", async ({
		page,
		request,
	}) => {
		const organizer = await signUp(request, "photo-org", "相册组织者E2E");
		const organizerCookie = await sessionCookie(request, organizer);
		const eventId = await createVotingEvent(
			request,
			organizerCookie,
			`上传E2E相册活动-${STAMP}`,
		);
		const participant = await signUp(request, "photo-up", "相册上传者E2E");
		const participantCookie = await sessionCookie(request, participant);
		await register(request, participantCookie, eventId, "照片上传者");

		const monitoring = await attachUploadMonitoring(page);
		await uiLogin(page, participant);
		await page.goto(`/events/${eventId}/photos`);
		await waitHydrated(page);

		// 报名校验通过才出现上传按钮
		const uploadButton = page.getByRole("button", { name: "上传照片" });
		await expect(uploadButton).toBeVisible({ timeout: 30000 });
		await uploadButton.click();
		const dialog = page.getByRole("dialog");
		await expect(dialog.getByText("从相册上传")).toBeVisible();

		const localFile = "photo-original-upload-e2e.png";
		const [allocationResponse, putResponse, photoPost] = await Promise.all([
			page.waitForResponse(isSignedAllocation),
			page.waitForResponse(isUploadPut),
			page.waitForResponse(isPostTo(`/api/events/${eventId}/photos`)),
			dialog.locator("input[type=file]").setInputFiles({
				name: localFile,
				mimeType: "image/png",
				buffer: solidPng([15, 140, 60]),
			}),
		]);
		const allocation = await expectAllocation(allocationResponse, {
			purpose: "event-photo",
			keyRegex: new RegExp(
				`^events/${escapeRegExp(eventId)}/photos/${UUID}\\.png$`,
			),
			localFilename: localFile,
		});
		expect(
			new URL(allocationResponse.url()).searchParams.get("eventId"),
			"event-photo 分配应携带活动 id",
		).toBe(eventId);
		expect(
			putResponse.status(),
			`原图直传应成功: ${allocation.path}`,
		).toBeLessThan(300);
		expect(photoPost.status(), "照片业务提交应成功").toBeLessThan(300);

		// 业务写入：photo 记录创建。产品语义：服务端压缩加水印后落
		// compressed_/thumb_ 新对象并回收未引用原图，故不回读原图字节，
		// 改为断言记录落在活动照片目录 + 压缩/缩略图产出可公开回读。
		await expect
			.poll(
				async () => {
					const res = await call<{
						data: {
							photos: Array<{
								imageUrl: string;
								thumbnailUrl?: string;
							}>;
						};
					}>(
						request,
						"GET",
						`/api/events/${eventId}/photos`,
						participantCookie,
					);
					if (res.status !== 200) {
						return false;
					}
					const photos = res.body.data.photos;
					return (
						photos.length > 0 &&
						photos.every(
							(photo) =>
								photo.imageUrl.includes(
									`events/${eventId}/photos/`,
								) && photo.imageUrl.includes("compressed_"),
						)
					);
				},
				{ timeout: 60000 },
			)
			.toBe(true);
		const list = await call<{
			data: {
				photos: Array<{ imageUrl: string; thumbnailUrl?: string }>;
			};
		}>(request, "GET", `/api/events/${eventId}/photos`, participantCookie);
		const first = list.body.data.photos[0];
		const thumb = await request.get(absoluteUrl(first.thumbnailUrl ?? ""));
		expect(thumb.status(), `缩略图应可读: ${first.thumbnailUrl}`).toBe(200);
		expect(thumb.headers()["content-type"] ?? "").toContain("image/");
		// 相册页应展示刚上传的照片（网格用缩略图，next/image 地址含 thumb_ 文件名）
		await expect
			.poll(() => allImageSrcs(page), { timeout: 30000 })
			.toContain("thumb_");

		expectNoUploadErrors(monitoring.traffic);
	});

	test("投稿表单富文本插图：插入图片 → rich-text 目录 + 随作品描述保存", async ({
		page,
		request,
	}) => {
		const organizer = await signUp(request, "rich-org", "投稿组织者E2E");
		const organizerCookie = await sessionCookie(request, organizer);
		const eventId = await createVotingEvent(
			request,
			organizerCookie,
			`上传E2E投稿活动-${STAMP}`,
		);
		const participant = await signUp(request, "rich-up", "投稿上传者E2E");
		const participantCookie = await sessionCookie(request, participant);
		await register(request, participantCookie, eventId, "投稿上传者");

		const monitoring = await attachUploadMonitoring(page);
		await uiLogin(page, participant);
		await page.goto(`/events/${eventId}/submissions/new`);
		const submit = page.getByRole("button", { name: "提交作品" });
		await expect(submit).toBeVisible({ timeout: 30000 });
		await waitHydrated(page);

		// 富文本编辑器工具栏「插入图片」按钮 → 系统文件选择框
		const localFile = "rich-desc-original-upload-e2e.png";
		const [chooser] = await Promise.all([
			page.waitForEvent("filechooser"),
			page.locator('button[title="插入图片"]').click(),
		]);
		const [allocationResponse, putResponse] = await Promise.all([
			page.waitForResponse(isSignedAllocation),
			page.waitForResponse(isUploadPut),
			chooser.setFiles({
				name: localFile,
				mimeType: "image/png",
				buffer: solidPng([190, 40, 40]),
			}),
		]);
		const allocation = await expectAllocation(allocationResponse, {
			purpose: "rich-text",
			keyRegex: new RegExp(`^event-content/${UUID}\\.png$`),
			localFilename: localFile,
		});
		expect(
			putResponse.status(),
			`富文本图片直传应成功: ${allocation.path}`,
		).toBeLessThan(300);
		await expectReadbackEquals(
			request,
			allocation.publicUrl,
			putBodyFor(monitoring, allocation),
		);

		// 编辑器应插入指向分配 key 的 <img>（编辑器还有 tiptap 内部的
		// ProseMirror-separator <img>，用 [src] 排除）
		const editorImage = page.locator(".tiptap img[src]");
		await expect(editorImage).toHaveCount(1, { timeout: 30000 });
		await expect(editorImage).toHaveAttribute(
			"src",
			new RegExp(escapeRegExp(allocation.path)),
		);

		// 随作品保存：提交后描述里应带服务端分配的图片
		const name = `富文本插图作品-${STAMP}`;
		const demoUrl = `https://upload-e2e.example.com/rich-${STAMP}`;
		await page.getByLabel("作品名称").fill(name);
		await page.getByLabel("项目链接").fill(demoUrl);
		await submit.click();
		await page.waitForURL(
			(url) => url.pathname === `/events/${eventId}/submissions`,
			{ timeout: 30000 },
		);
		const submissions = await call<{
			data: {
				submissions: Array<{
					name: string;
					description?: string | null;
				}>;
			};
		}>(
			request,
			"GET",
			`/api/events/${eventId}/submissions`,
			organizerCookie,
		);
		expect(submissions.status, "作品列表应可读").toBe(200);
		const created = submissions.body.data.submissions.find(
			(item) => item.name === name,
		);
		expect(created, "应能查到刚提交的作品").toBeTruthy();
		expect(
			created?.description ?? "",
			"作品描述应包含富文本插入的分配 key",
		).toContain(allocation.path);

		expectNoUploadErrors(monitoring.traffic);
	});

	test("项目截图：/projects/create 上传 → project-screenshots 目录 + 随项目创建落库", async ({
		page,
		request,
	}) => {
		const creds = await signUp(request, "proj", "项目截图E2E");
		const cookie = await sessionCookie(request, creds);

		const monitoring = await attachUploadMonitoring(page);
		await uiLogin(page, creds);
		await page.goto("/projects/create");
		await waitHydrated(page);

		await page.getByLabel("作品名称").fill(`截图项目-${STAMP}`);
		await page.getByLabel("一句话介绍").fill(`验证截图上传链路 ${STAMP}`);
		await page
			.getByLabel("作品描述")
			.fill("验证项目截图走服务端分配 key 的端到端链路。");

		const localFile = "screenshot-original-upload-e2e.png";
		const [allocationResponse, putResponse] = await Promise.all([
			page.waitForResponse(isSignedAllocation),
			page.waitForResponse(isUploadPut),
			page
				.locator("input[type=file]")
				.first()
				.setInputFiles({
					name: localFile,
					mimeType: "image/png",
					buffer: solidPng([240, 150, 20]),
				}),
		]);
		const allocation = await expectAllocation(allocationResponse, {
			purpose: "project-screenshot",
			keyRegex: new RegExp(`^public/project-screenshots/${UUID}\\.png$`),
			localFilename: localFile,
		});
		expect(
			putResponse.status(),
			`截图直传应成功: ${allocation.path}`,
		).toBeLessThan(300);
		await expectReadbackEquals(
			request,
			allocation.publicUrl,
			putBodyFor(monitoring, allocation),
		);

		// 表单预览立即展示刚上传的截图
		await expect
			.poll(() => allImageSrcs(page), { timeout: 30000 })
			.toContain(allocation.path);

		await page
			.getByLabel("作品链接")
			.fill(`https://upload-e2e.example.com/proj-${STAMP}`);
		// 创建成功跳回项目列表（waitForURL 超时即失败）
		await Promise.all([
			page.waitForURL((url) => url.pathname === "/projects", {
				timeout: 30000,
			}),
			page.getByRole("button", { name: "创建作品" }).first().click(),
		]);
		const projects = await call<{
			projects: Array<{ title: string; screenshots: string[] }>;
		}>(request, "GET", "/api/projects", cookie);
		expect(projects.status, "项目列表应可读").toBe(200);
		const created = projects.body.projects.find(
			(item) => item.title === `截图项目-${STAMP}`,
		);
		expect(created, "应能查到刚创建的项目").toBeTruthy();
		expect(
			created?.screenshots[0] ?? "",
			"项目 screenshots 应落服务端分配的 publicUrl",
		).toContain(allocation.path);

		expectNoUploadErrors(monitoring.traffic);
	});
});
