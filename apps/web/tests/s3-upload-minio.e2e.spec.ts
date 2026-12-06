import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
	BASE,
	BUCKET,
	STAMP,
	sessionCookie,
	signUp,
	solidPng,
} from "./helpers/showcase-fixture";

/**
 * S3 驱动下的上传链路（COM-3 回归 · 真实 S3 兼容存储）。
 *
 * local 驱动没有真签名，令牌、Content-Type 绑定、key 篡改这些只会在对象存储
 * 上暴露的问题它测不出来。本套用例把实例设成 UPLOAD_DRIVER=s3、指向一个
 * S3 兼容服务（本地用 MinIO），用存储自己的校验来验收服务端分配 key 的签名直传：
 * - 每种用途分配的 key 都能签名上传，并按公开地址回读；
 * - 签名不约束内容类型、地址里带着空 body 的校验和参数——两个已知缺口，
 *   用例把它们钉住（修掉后同步改用例）；
 * - 改写签名地址里的 key（指向别人的对象）被存储拒绝，他人对象字节不变；
 * - direct-upload 在 S3 驱动下由服务端写入分配的 key；
 * - 不声明 contentType 时签名不约束内容类型——已知缺口，用例把它钉住。
 *
 * 只用接口，不开浏览器。需要同时注入：
 *   E2E_BASE_URL（实例）与 E2E_S3_ENDPOINT / E2E_S3_ACCESS_KEY_ID /
 *   E2E_S3_SECRET_ACCESS_KEY（只用来读回对象做断言）；可选 E2E_S3_REGION、
 *   E2E_UPLOAD_BUCKET。未注入时整套跳过。
 */

const S3_ENDPOINT = process.env.E2E_S3_ENDPOINT?.trim();
const S3_ACCESS_KEY_ID = process.env.E2E_S3_ACCESS_KEY_ID?.trim();
const S3_SECRET_ACCESS_KEY = process.env.E2E_S3_SECRET_ACCESS_KEY?.trim();
const S3_REGION = process.env.E2E_S3_REGION?.trim() || "us-east-1";

test.skip(
	!process.env.E2E_BASE_URL ||
		!S3_ENDPOINT ||
		!S3_ACCESS_KEY_ID ||
		!S3_SECRET_ACCESS_KEY,
	"本验收需要 UPLOAD_DRIVER=s3 的实例与存储凭据：请注入 E2E_BASE_URL、E2E_S3_ENDPOINT、E2E_S3_ACCESS_KEY_ID、E2E_S3_SECRET_ACCESS_KEY 后运行",
);

type Stored = { body: Buffer; contentType?: string };

/** 用存储自己的接口读回对象（不经过应用），断言落盘结果 */
async function readFromStorage(key: string): Promise<Stored> {
	const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
	const client = new S3Client({
		endpoint: S3_ENDPOINT,
		region: S3_REGION,
		forcePathStyle: true,
		credentials: {
			accessKeyId: S3_ACCESS_KEY_ID as string,
			secretAccessKey: S3_SECRET_ACCESS_KEY as string,
		},
	});
	const out = await client.send(
		new GetObjectCommand({ Bucket: BUCKET, Key: key }),
	);
	return {
		body: Buffer.from((await out.Body?.transformToByteArray()) ?? []),
		contentType: out.ContentType,
	};
}

interface Allocation {
	signedUrl: string;
	publicUrl: string;
	path: string;
}

async function allocate(
	request: APIRequestContext,
	cookie: string,
	params: Record<string, string>,
): Promise<Allocation> {
	const res = await request.post(`${BASE}/api/uploads/signed-upload-url`, {
		params,
		headers: { cookie, origin: BASE },
	});
	expect(res.status(), `分配应成功: ${JSON.stringify(params)}`).toBe(200);
	return (await res.json()) as Allocation;
}

const putBytes = (
	request: APIRequestContext,
	url: string,
	body: Buffer,
	contentType?: string,
) =>
	request.put(url, {
		headers: contentType ? { "content-type": contentType } : undefined,
		data: body,
	});

const state = { ownerCookie: "", attackerCookie: "" };
const PNG = solidPng([10, 120, 200], 24);
const EVENT_ID = `s3evt${STAMP}`;
const ORGANIZATION_ID = `s3org${STAMP}`;

test.describe
	.serial("S3 驱动：服务端分配 key 的签名直传（真实 S3 兼容存储）", () => {
		test.beforeAll(async ({ request }) => {
			state.ownerCookie = await sessionCookie(
				request,
				await signUp(request, "s3-owner", "S3 验收属主"),
			);
			state.attackerCookie = await sessionCookie(
				request,
				await signUp(request, "s3-rival", "S3 验收攻击者"),
			);
		});

		test("每种用途分配的 key 都能签名上传，并按公开地址回读", async ({
			request,
		}) => {
			const cases: Array<{
				purpose: string;
				keyPattern: RegExp;
				extra?: Record<string, string>;
			}> = [
				{ purpose: "avatar", keyPattern: /^[^/]+\.(png)$/ },
				{
					purpose: "organization-logo",
					keyPattern: new RegExp(`^${ORGANIZATION_ID}-[^/]+\\.png$`),
					extra: { organizationId: ORGANIZATION_ID },
				},
				{
					purpose: "organization-cover",
					keyPattern: new RegExp(
						`^cover-${ORGANIZATION_ID}-[^/]+\\.png$`,
					),
					extra: { organizationId: ORGANIZATION_ID },
				},
				{ purpose: "wechat-qr", keyPattern: /^wechat-qr\/[^/]+\.png$/ },
				{
					purpose: "project-screenshot",
					keyPattern: /^public\/project-screenshots\/[^/]+\.png$/,
				},
				{ purpose: "image", keyPattern: /^public\/[^/]+\.png$/ },
				{
					purpose: "gallery-image",
					keyPattern: /^public\/event-photos\/[^/]+\.png$/,
				},
				{
					purpose: "rich-text",
					keyPattern: /^event-content\/[^/]+\.png$/,
				},
				{
					purpose: "submission-attachment",
					keyPattern: new RegExp(
						`^events/${EVENT_ID}/submissions/[^/]+\\.png$`,
					),
					extra: { eventId: EVENT_ID },
				},
				{
					purpose: "custom-field-file",
					keyPattern: new RegExp(
						`^events/${EVENT_ID}/custom-fields/${EVENT_ID}-[^/]+\\.png$`,
					),
					extra: { eventId: EVENT_ID },
				},
				{
					purpose: "page-snapshot",
					keyPattern: new RegExp(
						`^events/${EVENT_ID}/submissions/page-snapshot/${EVENT_ID}-[^/]+\\.png$`,
					),
					extra: { eventId: EVENT_ID },
				},
				{
					purpose: "event-photo",
					keyPattern: new RegExp(
						`^events/${EVENT_ID}/photos/[^/]+\\.png$`,
					),
					extra: { eventId: EVENT_ID },
				},
			];

			for (const item of cases) {
				const allocation = await allocate(request, state.ownerCookie, {
					purpose: item.purpose,
					contentType: "image/png",
					...item.extra,
				});
				expect(allocation.path, item.purpose).toMatch(item.keyPattern);

				// 签名地址指向对象存储；公开地址 = 公开端点 + 分配的 key
				const signed = new URL(allocation.signedUrl);
				expect(signed.origin + signed.pathname, item.purpose).toContain(
					BUCKET,
				);
				expect(allocation.publicUrl, item.purpose).toBe(
					`${process.env.E2E_S3_PUBLIC_ENDPOINT ?? `${S3_ENDPOINT}/${BUCKET}`}/${allocation.path}`,
				);

				const put = await putBytes(
					request,
					allocation.signedUrl,
					PNG,
					"image/png",
				);
				expect(put.status(), `${item.purpose} 签名 PUT`).toBe(200);

				const stored = await readFromStorage(allocation.path);
				expect(
					stored.body.equals(PNG),
					`${item.purpose} 落盘字节`,
				).toBe(true);
				expect(stored.contentType, `${item.purpose} 落盘类型`).toBe(
					"image/png",
				);

				const publicRes = await request.get(allocation.publicUrl);
				expect(publicRes.status(), `${item.purpose} 公开地址回读`).toBe(
					200,
				);
				expect(Buffer.from(await publicRes.body()).equals(PNG)).toBe(
					true,
				);
			}
		});

		test("【已知缺口】签名不约束内容类型：声明了 image/png 的地址也能写成 text/html", async ({
			request,
		}) => {
			// 预签名地址的 X-Amz-SignedHeaders 只有 host：content-type 不在签名里，
			// 存储放行任意类型。记在 openspec §10 的遗留项 ①（声明与否都一样）；
			// 修掉后请同步改这条用例
			const declared = await allocate(request, state.ownerCookie, {
				purpose: "image",
				contentType: "image/png",
				filename: "bound.png",
			});
			const signedQuery = new URL(declared.signedUrl).searchParams;
			expect(signedQuery.get("X-Amz-SignedHeaders")).toBe("host");

			const swapped = await putBytes(
				request,
				declared.signedUrl,
				Buffer.from("<html>not an image</html>"),
				"text/html",
			);
			expect(swapped.status()).toBe(200);
			expect(
				(await readFromStorage(declared.path)).contentType,
				"落盘类型就是客户端声明的那个",
			).toBe("text/html");

			// 不声明 contentType 时同样不约束
			const undeclared = await allocate(request, state.ownerCookie, {
				purpose: "rich-text",
				filename: "note.txt",
			});
			const plain = await putBytes(
				request,
				undeclared.signedUrl,
				Buffer.from("<html>plain text, really</html>"),
				"text/html",
			);
			expect(plain.status()).toBe(200);
			expect((await readFromStorage(undeclared.path)).contentType).toBe(
				"text/html",
			);
		});

		test("【已知隐患】预签名地址带着空 body 的校验和参数，存储仍然接受非空 body", async ({
			request,
		}) => {
			// 代码想移除的 flexibleChecksums 中间件没有移除成功：地址里带着
			// x-amz-checksum-crc32=AAAAAA==（空输入的 CRC32）。S3 兼容服务放行
			// 时上传照常；严格的实现会以 BadDigest 拒绝。修掉后请同步改这条用例
			const allocation = await allocate(request, state.ownerCookie, {
				purpose: "image",
				contentType: "image/png",
			});
			const signedQuery = new URL(allocation.signedUrl).searchParams;
			expect(signedQuery.get("x-amz-checksum-crc32")).toBe("AAAAAA==");
			const put = await putBytes(
				request,
				allocation.signedUrl,
				PNG,
				"image/png",
			);
			expect(put.status()).toBe(200);
			expect(
				(await readFromStorage(allocation.path)).body.equals(PNG),
			).toBe(true);
		});

		test("改写签名地址里的 key 指向别人的对象：存储拒绝，他人对象字节不变", async ({
			request,
		}) => {
			const victim = await allocate(request, state.ownerCookie, {
				purpose: "image",
				contentType: "image/png",
			});
			const own = await putBytes(
				request,
				victim.signedUrl,
				PNG,
				"image/png",
			);
			expect(own.status()).toBe(200);

			// 攻击者拿自己的签名地址，只把路径里的 key 换成属主的：签名覆盖
			// 请求路径，存储应当拒绝
			const rivalAllocation = await allocate(
				request,
				state.attackerCookie,
				{
					purpose: "image",
					contentType: "image/png",
				},
			);
			// 对照：攻击者自己的地址原样可用，被拒的唯一原因才是改了 key
			const rivalOwn = await putBytes(
				request,
				rivalAllocation.signedUrl,
				solidPng([0, 90, 200], 8),
				"image/png",
			);
			expect(rivalOwn.status(), "攻击者自己的签名地址应可用").toBe(200);

			const forgedUrl = new URL(rivalAllocation.signedUrl);
			forgedUrl.pathname = new URL(victim.signedUrl).pathname;

			const attack = await putBytes(
				request,
				forgedUrl.toString(),
				solidPng([200, 0, 0], 8),
				"image/png",
			);
			expect(attack.status(), "改 key 后签名失配，应被存储拒绝").toBe(
				403,
			);
			expect(await attack.text()).toContain("SignatureDoesNotMatch");
			expect(
				(await readFromStorage(victim.path)).body.equals(PNG),
				"他人对象字节应保持不变",
			).toBe(true);
		});

		test("direct-upload（S3 驱动，服务端写入）落到分配的 key", async ({
			request,
		}) => {
			const res = await request.post(
				`${BASE}/api/uploads/direct-upload`,
				{
					headers: { cookie: state.ownerCookie },
					multipart: {
						file: {
							name: "fallback.png",
							mimeType: "image/png",
							buffer: PNG,
						},
						purpose: "submission-attachment",
						contentType: "image/png",
						eventId: EVENT_ID,
					},
				},
			);
			expect(res.status()).toBe(200);
			const { publicUrl, path } = (await res.json()) as {
				publicUrl: string;
				path: string;
			};
			expect(path).toMatch(
				new RegExp(`^events/${EVENT_ID}/submissions/[^/]+\\.png$`),
			);
			const stored = await readFromStorage(path);
			expect(stored.body.equals(PNG)).toBe(true);
			expect(stored.contentType).toBe("image/png");
			expect((await request.get(publicUrl)).status()).toBe(200);
		});

		test("会被浏览器直接执行的扩展名拒收：400，不分配 key", async ({
			request,
		}) => {
			for (const filename of ["page.html", "logo.svg", "script.js"]) {
				const res = await request.post(
					`${BASE}/api/uploads/signed-upload-url`,
					{
						params: { purpose: "image", filename },
						headers: { cookie: state.ownerCookie, origin: BASE },
					},
				);
				expect(res.status(), filename).toBe(400);
			}
		});
	});
