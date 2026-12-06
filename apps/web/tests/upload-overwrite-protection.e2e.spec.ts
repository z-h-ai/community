import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
	BASE,
	BUCKET,
	STAMP,
	absoluteUrl,
	sessionCookie,
	signUp,
	solidPng,
	upload,
} from "./helpers/showcase-fixture";

/**
 * 上传通道不越权（服务端分配 key）：任何登录用户都不能指定 path 拿到指向
 * 他人已有对象的上传地址，也不能绕过令牌直写别人的 key（COM-3 修复回归）。
 *
 * 全部走真实 HTTP（chromium · 真实后端 + 数据库 · local 驱动）：
 * - signed-upload-url / direct-upload 只收用途声明，bucket/path 自报一律 400；
 * - local 驱动的同源 PUT 地址带 key 绑定令牌：无令牌 403，令牌换 key 重放 403；
 * - 合法用途照常可上传、可回读（正向对照）。
 *
 * 只用接口，不开浏览器。只在显式注入 E2E_BASE_URL 时运行。
 * 运行（cwd = apps/web，复用已启动的实例）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://127.0.0.1:8997 \
 *   ./node_modules/.bin/playwright test upload-overwrite-protection \
 *     --config=playwright.config.ts --workers=1 --retries=0
 */

test.skip(
	!process.env.E2E_BASE_URL,
	"本验收需要真实后端与数据库：请注入 E2E_BASE_URL 后运行",
);

const state = {
	ownerCookie: "",
	attackerCookie: "",
	/** 受害者上传的对象（publicUrl 站内回读路径 + 服务端分配的 key） */
	victimUrl: "",
	victimKey: "",
	victimBytes: null as Buffer | null,
};

/** 读回对象字节（local 驱动的公开回读路由） */
async function readObject(
	request: APIRequestContext,
	url: string,
): Promise<{ status: number; body: Buffer }> {
	const res = await request.get(absoluteUrl(url));
	return { status: res.status(), body: Buffer.from(await res.body()) };
}

/** 越权尝试后属主对象必须原样还在：200 且字节与上传时一致 */
async function expectVictimIntact(request: APIRequestContext): Promise<void> {
	const victimBytes = state.victimBytes;
	expect(victimBytes, "beforeAll 应已记录属主对象字节").not.toBeNull();
	// expect 不做类型收窄：显式判空后 Buffer.equals 才是非空安全的
	if (!victimBytes) {
		throw new Error("属主对象字节未记录（beforeAll 缺失或失败）");
	}
	const after = await readObject(request, state.victimUrl);
	expect(after.status, "他人对象仍可回读").toBe(200);
	expect(after.body.equals(victimBytes), "他人对象字节应保持不变").toBe(true);
}

/** local 驱动的 PUT 地址是同源路径，令牌在查询串里；把它搬到另一个 key 上重放 */
const sameOriginPutUrl = (path: string, signedUrl: string): string => {
	const query = signedUrl.includes("?")
		? signedUrl.slice(signedUrl.indexOf("?"))
		: "";
	return `${BASE}/api/uploads/file/${BUCKET}/${path}${query}`;
};

test.describe
	.serial("上传通道不越权（服务端分配 key）", () => {
		test.beforeAll(async ({ request }) => {
			const owner = await signUp(request, "up-owner", "覆盖验收属主");
			const attacker = await signUp(
				request,
				"up-rival",
				"覆盖验收攻击者",
			);
			state.ownerCookie = await sessionCookie(request, owner);
			state.attackerCookie = await sessionCookie(request, attacker);

			// 属主先上传一个对象，记录 key 与原始字节（后续所有越权尝试都以它为靶）
			const uploaded = await upload(
				request,
				state.ownerCookie,
				solidPng([90, 20, 20], 64),
				{
					purpose: "image",
					contentType: "image/png",
					filename: `victim-${STAMP}.png`,
				},
			);
			state.victimUrl = uploaded.url;
			state.victimKey = uploaded.path;
			const own = await readObject(request, state.victimUrl);
			expect(own.status, "属主对象应可回读").toBe(200);
			state.victimBytes = own.body;
		});

		test("signed-upload-url 自报 bucket/path：400，不签发指向他人对象的地址", async ({
			request,
		}) => {
			// 带上合法 purpose：让「自报 path」成为被拒的唯一原因（缺 purpose 的
			// 纯旧版请求也会 400，但那验不出服务端是否重新接受了 path）
			const raw = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						purpose: "image",
						bucket: BUCKET,
						path: state.victimKey,
					},
					headers: { cookie: state.attackerCookie, origin: BASE },
				},
			);
			expect(raw.status(), "自报 bucket/path 应被拒收: 400").toBe(400);
			await expectVictimIntact(request);
		});

		test("direct-upload 自报 path：400，他人对象字节不变", async ({
			request,
		}) => {
			// 修复前端点要求 file+bucket+path（contentType 可选、未知字段忽略），
			// 攻击请求必须对旧 schema 也合法，否则旧代码会因缺 bucket 拒收——
			// 验不出「重新接受自报 path」这类回归；同时带 purpose，兼容
			// 「要求 purpose 但仍听 path」的中间回归形态
			const res = await request.post(
				`${BASE}/api/uploads/direct-upload`,
				{
					headers: { cookie: state.attackerCookie },
					multipart: {
						file: {
							name: "evil.png",
							mimeType: "image/png",
							buffer: solidPng([0, 0, 0], 8),
						},
						purpose: "image",
						bucket: BUCKET,
						path: state.victimKey,
						contentType: "image/png",
					},
				},
			);
			expect(res.status(), "direct-upload 自报 path 应 400").toBe(400);
			await expectVictimIntact(request);
		});

		test("无令牌直 PUT 他人 key：403，字节不变", async ({ request }) => {
			const res = await request.put(
				`${BASE}/api/uploads/file/${BUCKET}/${state.victimKey}`,
				{
					headers: {
						cookie: state.attackerCookie,
						"content-type": "image/png",
					},
					data: solidPng([0, 0, 0], 8),
				},
			);
			expect(res.status(), "无令牌 PUT 应 403").toBe(403);
			await expectVictimIntact(request);
		});

		test("自己的令牌重放到他人 key：403（令牌绑定单一 key），字节不变", async ({
			request,
		}) => {
			// 攻击者为自己申请一个合法上传位置，取回带令牌的同源 PUT 地址
			const signed = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						purpose: "image",
						contentType: "image/png",
						filename: `attacker-${STAMP}.png`,
					},
					headers: { cookie: state.attackerCookie, origin: BASE },
				},
			);
			expect(signed.ok(), "攻击者申请自己的上传位置应成功").toBeTruthy();
			const { signedUrl } = (await signed.json()) as {
				signedUrl: string;
			};
			expect(
				signedUrl.startsWith("/"),
				"local 驱动的 signedUrl 应为同源相对路径",
			).toBe(true);

			// 把令牌原样搬到属主的 key 上重放
			const replay = await request.put(
				sameOriginPutUrl(state.victimKey, signedUrl),
				{
					headers: {
						cookie: state.attackerCookie,
						"content-type": "image/png",
					},
					data: solidPng([0, 0, 0], 8),
				},
			);
			expect(replay.status(), "令牌重放到他人 key 应 403").toBe(403);
			await expectVictimIntact(request);
		});

		test("合法用途照常可上传：signed 链路 200 可回读、direct 链路 key 在 public/ 下", async ({
			request,
		}) => {
			// signed 链路：申请 → PUT 到分配地址 → publicUrl 回读
			const signed = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						purpose: "image",
						contentType: "image/png",
						filename: `legit-${STAMP}.png`,
					},
					headers: { cookie: state.attackerCookie, origin: BASE },
				},
			);
			expect(signed.ok(), "合法申请应 200").toBeTruthy();
			const allocation = (await signed.json()) as {
				signedUrl: string;
				publicUrl: string;
				path: string;
			};
			expect(
				allocation.path.startsWith("public/"),
				`image 用途分配的 key 应在 public/ 下: ${allocation.path}`,
			).toBe(true);

			const legitBody = solidPng([10, 160, 90], 64);
			const sameOrigin = allocation.signedUrl.startsWith("/");
			const put = await request.put(
				sameOrigin
					? `${BASE}${allocation.signedUrl}`
					: allocation.signedUrl,
				{
					headers: {
						"content-type": "image/png",
						...(sameOrigin ? { cookie: state.attackerCookie } : {}),
					},
					data: legitBody,
				},
			);
			expect(put.status(), "PUT 到自己的分配地址应 200").toBe(200);
			const readback = await readObject(request, allocation.publicUrl);
			expect(readback.status, "publicUrl 回读应 200").toBe(200);
			expect(readback.body.equals(legitBody), "回读字节应一致").toBe(
				true,
			);

			// direct 链路：purpose 表单直传
			const direct = await request.post(
				`${BASE}/api/uploads/direct-upload`,
				{
					headers: { cookie: state.attackerCookie },
					multipart: {
						file: {
							name: `legit-direct-${STAMP}.png`,
							mimeType: "image/png",
							buffer: legitBody,
						},
						purpose: "image",
						contentType: "image/png",
						filename: `legit-direct-${STAMP}.png`,
					},
				},
			);
			expect(direct.status(), "direct-upload 合法请求应 200").toBe(200);
			const directBody = (await direct.json()) as {
				fileUrl: string;
				publicUrl: string;
				path: string;
			};
			expect(
				directBody.path.startsWith("public/"),
				`direct-upload 分配的 key 应在 public/ 下: ${directBody.path}`,
			).toBe(true);
		});

		test("缺 purpose：400；活动用途缺 eventId：400", async ({
			request,
		}) => {
			const missingPurpose = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: { contentType: "image/png", filename: "x.png" },
					headers: { cookie: state.attackerCookie, origin: BASE },
				},
			);
			expect(missingPurpose.status(), "缺 purpose 应 400").toBe(400);

			const missingEventId = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						purpose: "event-photo",
						contentType: "image/png",
						filename: "x.png",
					},
					headers: { cookie: state.attackerCookie, origin: BASE },
				},
			);
			expect(missingEventId.status(), "活动用途缺 eventId 应 400").toBe(
				400,
			);
		});

		test("匿名请求：401（先鉴权后校验）", async ({ request }) => {
			const signed = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: { purpose: "image" },
					headers: { origin: BASE },
				},
			);
			expect(signed.status(), "匿名 signed-upload-url 应 401").toBe(401);
			const direct = await request.post(
				`${BASE}/api/uploads/direct-upload`,
				{
					headers: { origin: BASE },
					multipart: {
						file: {
							name: "anon.png",
							mimeType: "image/png",
							buffer: solidPng([0, 0, 0], 8),
						},
						purpose: "image",
					},
				},
			);
			expect(direct.status(), "匿名 direct-upload 应 401").toBe(401);
		});
	});
