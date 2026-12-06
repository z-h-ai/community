import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
	BUCKET,
	STAMP,
	absoluteUrl,
	call,
	createSubmission,
	createVotingEvent,
	register,
	sessionCookie,
	signUp,
	solidPng,
	upload,
} from "./helpers/showcase-fixture";

/**
 * 存储对象删除不越权（真实后端 + 数据库 + 上传通道）。
 *
 * 附件地址是客户端可写字段：同活动的队长可以把自己作品的附件改成别人的附件
 * 地址。两条删除通道都必须挡住这种「伪造引用」：
 * - 删除作品：只物理删除挂在本提交记录上、且不再被其它记录引用的对象；
 * - 通用对象删除端点 DELETE /api/uploads/file/<bucket>/<path>：属主证明是
 *   「请求者管理的记录引用了它」，自己伪造的引用也满足这个条件，所以还要求
 *   引用它的记录全部归请求者管理。
 *
 * 攻击者作品挂上：自己上传的对象（可清理）；他人作品的附件、他人动态字段文件
 * （存于作品 customFields JSON）、他人提交的网页快照——并换成另一种写法
 * （/<bucket>/<key>），应全部保留。
 *
 * 只用接口，不开浏览器。只在显式注入 E2E_BASE_URL 时运行。
 * 运行（cwd = apps/web，复用已启动的实例）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://127.0.0.1:8997 \
 *   E2E_UPLOAD_BUCKET=<实例的公开桶> \
 *   ./node_modules/.bin/playwright test submission-delete-cleanup \
 *     --config=playwright.config.ts --workers=1 --retries=0
 */

test.skip(
	!process.env.E2E_BASE_URL,
	"本验收需要真实后端与数据库：请注入 E2E_BASE_URL 后运行",
);

const LOCAL_PREFIX = `/api/uploads/file/${BUCKET}/`;

const state = {
	eventId: "",
	victimCookie: "",
	attackerCookie: "",
	victimSubmissionId: "",
	/** 攻击者作品甲：走「删除作品」通道 */
	attackerSubmissionAId: "",
	/** 攻击者作品乙：走通用对象删除端点 */
	attackerSubmissionBId: "",
	/** 攻击者作品丙：挂着组织者上传的活动封面 */
	attackerSubmissionCId: "",
	/** 组织者上传并设为活动封面的对象（不属于任何提交者可管理的记录） */
	eventCover: "",
	/** 受害者的对象（站内回读路径） */
	victimAttachment: "",
	victimFieldFile: "",
	victimSnapshot: "",
	/** 受害者作品描述里内嵌的图片（编辑器图片落在 event-content/） */
	victimInText: "",
	/** 受害者用旧桶名路径引用的附件（历史数据写法） */
	victimLegacy: "",
	/** 攻击者自己的对象 */
	attackerOwnA: "",
	attackerOwnB: "",
};

/** 对象是否还在存储里：local 驱动下走公开回读路由，200 = 在，404 = 已删 */
async function objectStatus(
	request: APIRequestContext,
	url: string,
): Promise<number> {
	const res = await request.get(absoluteUrl(url));
	return res.status();
}

/** 同一个对象的另一种写法：/<bucket>/<key>（与站内回读路径字符串不同） */
function crafted(url: string) {
	expect(url.startsWith(LOCAL_PREFIX)).toBe(true);
	return `/${BUCKET}/${url.slice(LOCAL_PREFIX.length)}`;
}

const attachment = (fileName: string, fileUrl: string, order: number) => ({
	fileName,
	fileUrl,
	fileType: "image",
	mimeType: "image/png",
	fileSize: 1024,
	order,
});

/** 经通用对象删除端点删除一个对象，返回状态码 */
async function deleteObject(
	request: APIRequestContext,
	cookie: string,
	url: string,
): Promise<number> {
	expect(url.startsWith(LOCAL_PREFIX)).toBe(true);
	const res = await call(
		request,
		"DELETE",
		`/api/uploads/file/${BUCKET}/${url.slice(LOCAL_PREFIX.length)}`,
		cookie,
	);
	return res.status;
}

test.describe
	.serial("存储对象删除不越权", () => {
		test.beforeAll(async ({ request }) => {
			const organizer = await signUp(request, "dc-org", "清理验收组织者");
			const victim = await signUp(request, "dc-victim", "清理验收受害者");
			const attacker = await signUp(
				request,
				"dc-attacker",
				"清理验收攻击者",
			);
			const organizerCookie = await sessionCookie(request, organizer);
			state.victimCookie = await sessionCookie(request, victim);
			state.attackerCookie = await sessionCookie(request, attacker);
			const eventId = await createVotingEvent(
				request,
				organizerCookie,
				`清理验收黑客松-${STAMP}`,
			);
			state.eventId = eventId;
			await register(request, state.victimCookie, eventId, "受害者");
			await register(request, state.attackerCookie, eventId, "攻击者");

			// 全部按用途申请上传位置（key 由服务端分配）：作品素材走
			// submission-attachment（活动附件目录），正文内嵌图走 rich-text
			const png = solidPng([20, 160, 90]);
			const attachmentUpload = (
				cookie: string,
				filename: string,
				body: Buffer,
				contentType = "image/png",
			) =>
				upload(request, cookie, body, {
					purpose: "submission-attachment",
					eventId,
					contentType,
					filename,
				});
			state.victimAttachment = (
				await attachmentUpload(
					state.victimCookie,
					`victim-attachment-${STAMP}.png`,
					png,
				)
			).url;
			state.victimFieldFile = (
				await attachmentUpload(
					state.victimCookie,
					`victim-field-${STAMP}.pdf`,
					Buffer.from("%PDF-1.4 victim field file"),
					"application/pdf",
				)
			).url;
			state.victimSnapshot = (
				await attachmentUpload(
					state.victimCookie,
					`victim-snapshot-${STAMP}.png`,
					png,
				)
			).url;
			state.attackerOwnA = (
				await attachmentUpload(
					state.attackerCookie,
					`attacker-own-a-${STAMP}.png`,
					png,
				)
			).url;
			state.attackerOwnB = (
				await attachmentUpload(
					state.attackerCookie,
					`attacker-own-b-${STAMP}.png`,
					png,
				)
			).url;
			state.eventCover = (
				await attachmentUpload(
					organizerCookie,
					`event-cover-${STAMP}.png`,
					solidPng([220, 60, 60]),
				)
			).url;
			state.victimInText = (
				await upload(request, state.victimCookie, png, {
					purpose: "rich-text",
					contentType: "image/png",
					filename: `victim-in-text-${STAMP}.png`,
				})
			).url;
			state.victimLegacy = (
				await attachmentUpload(
					state.victimCookie,
					`victim-legacy-${STAMP}.png`,
					png,
				)
			).url;

			const covered = await call(
				request,
				"PUT",
				`/api/events/${eventId}`,
				organizerCookie,
				{ coverImage: state.eventCover },
			);
			expect(
				covered.status,
				`设置活动封面: ${JSON.stringify(covered.body).slice(0, 200)}`,
			).toBe(200);

			// 受害者作品：附件 + 动态字段文件 + 网页快照，分别落在附件表、作品
			// customFields JSON、提交的 pageSnapshotUrl
			state.victimSubmissionId = await createSubmission(
				request,
				state.victimCookie,
				eventId,
				{
					name: `清理验收-受害者作品-${STAMP}`,
					demoUrl: "https://showcase-demo.example.com/victim",
					pageSnapshot: {
						url: state.victimSnapshot,
						capturedAt: new Date().toISOString(),
						width: 600,
						height: 600,
						source: "upload",
					},
					attachments: [
						attachment(
							"victim-attachment.png",
							state.victimAttachment,
							0,
						),
					],
					customFields: { licenseFile: state.victimFieldFile },
				},
			);

			// 受害者作品乙：作品描述里内嵌图片；附件用旧桶名路径引用（历史数据写法，
			// 回读路由按别名解析仍能显示）
			await createSubmission(request, state.victimCookie, eventId, {
				name: `清理验收-受害者作品乙-${STAMP}`,
				demoUrl: "https://showcase-demo.example.com/victim-b",
				description: `<p>作品说明</p><img src="${state.victimInText}" alt="截图">`,
				attachments: [
					attachment(
						"legacy.png",
						state.victimLegacy.replace(
							`/api/uploads/file/${BUCKET}/`,
							"/api/uploads/file/community-dev-public/",
						),
						0,
					),
				],
			});

			// 攻击者挂上这两个对象的精确引用（换成 /<bucket>/<key> 写法）
			await createSubmission(request, state.attackerCookie, eventId, {
				name: `清理验收-攻击者作品丁-${STAMP}`,
				attachments: [
					attachment(
						"victim-in-text.png",
						crafted(state.victimInText),
						0,
					),
					attachment(
						"victim-legacy.png",
						crafted(state.victimLegacy),
						1,
					),
				],
			});

			// 攻击者作品甲：自己的对象 + 三个他人的对象（删作品通道）
			state.attackerSubmissionAId = await createSubmission(
				request,
				state.attackerCookie,
				eventId,
				{
					name: `清理验收-攻击者作品甲-${STAMP}`,
					attachments: [
						attachment("attacker-own-a.png", state.attackerOwnA, 0),
						attachment(
							"victim-attachment.png",
							crafted(state.victimAttachment),
							1,
						),
						attachment(
							"victim-field.pdf",
							crafted(state.victimFieldFile),
							2,
						),
						attachment(
							"victim-snapshot.png",
							crafted(state.victimSnapshot),
							3,
						),
					],
				},
			);

			// 攻击者作品丙：挂着组织者设为活动封面的对象（不属于提交者可管理的记录）
			state.attackerSubmissionCId = await createSubmission(
				request,
				state.attackerCookie,
				eventId,
				{
					name: `清理验收-攻击者作品丙-${STAMP}`,
					attachments: [
						attachment(
							"event-cover.png",
							crafted(state.eventCover),
							0,
						),
					],
				},
			);

			// 攻击者作品乙：自己的对象 + 伪造的他人快照引用（通用删除端点通道）
			state.attackerSubmissionBId = await createSubmission(
				request,
				state.attackerCookie,
				eventId,
				{
					name: `清理验收-攻击者作品乙-${STAMP}`,
					attachments: [
						attachment("attacker-own-b.png", state.attackerOwnB, 0),
						attachment(
							"victim-snapshot.png",
							crafted(state.victimSnapshot),
							1,
						),
					],
				},
			);
		});

		test("删掉挂着他人对象地址的作品：他人对象保留，自己的照常清理", async ({
			request,
		}) => {
			const res = await call(
				request,
				"DELETE",
				`/api/submissions/${state.attackerSubmissionAId}`,
				state.attackerCookie,
			);
			expect(res.status, JSON.stringify(res.body)).toBe(200);

			// 正向对照：清理确实执行了（引用查询出错时会整体跳过清理）
			expect(await objectStatus(request, state.attackerOwnA)).toBe(404);
			// 同活动他人的对象：附件、动态字段文件、网页快照都还在
			expect(await objectStatus(request, state.victimAttachment)).toBe(
				200,
			);
			expect(await objectStatus(request, state.victimFieldFile)).toBe(
				200,
			);
			expect(await objectStatus(request, state.victimSnapshot)).toBe(200);
		});

		test("通用对象删除端点：自己伪造的引用不构成属主证明，他人对象 403 保留", async ({
			request,
		}) => {
			// 攻击者作品乙的附件挂着受害者的快照地址
			const status = await deleteObject(
				request,
				state.attackerCookie,
				state.victimSnapshot,
			);
			expect(status).toBe(403);
			expect(await objectStatus(request, state.victimSnapshot)).toBe(200);
		});

		test("通用对象删除端点：只被自己记录引用的对象照常可删", async ({
			request,
		}) => {
			const status = await deleteObject(
				request,
				state.attackerCookie,
				state.attackerOwnB,
			);
			expect(status).toBe(200);
			expect(await objectStatus(request, state.attackerOwnB)).toBe(404);
		});

		test("活动封面：不属于提交者可管理的记录，两条通道都删不掉", async ({
			request,
		}) => {
			expect(
				await deleteObject(
					request,
					state.attackerCookie,
					state.eventCover,
				),
			).toBe(403);
			const res = await call(
				request,
				"DELETE",
				`/api/submissions/${state.attackerSubmissionCId}`,
				state.attackerCookie,
			);
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			expect(await objectStatus(request, state.eventCover)).toBe(200);
		});

		test("认不出写法的引用也算他人在用：自己伪造精确引用也删不掉", async ({
			request,
		}) => {
			// 只看「精确等于这个对象的引用」会放行：攻击者作品丁挂着精确引用
			expect(
				await deleteObject(
					request,
					state.attackerCookie,
					state.victimInText,
				),
			).toBe(403);
			expect(await objectStatus(request, state.victimInText)).toBe(200);
			expect(
				await deleteObject(
					request,
					state.attackerCookie,
					state.victimLegacy,
				),
			).toBe(403);
			expect(await objectStatus(request, state.victimLegacy)).toBe(200);
		});

		test("他人作品的附件与网页快照仍可读", async ({ request }) => {
			const res = await call<{ data: Record<string, unknown> }>(
				request,
				"GET",
				`/api/submissions/${state.victimSubmissionId}`,
				state.victimCookie,
			);
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			const data = res.body.data;
			const snapshot = data.pageSnapshot as { url: string } | null;
			expect(snapshot?.url).toBe(state.victimSnapshot);
			const attachments = data.attachments as Array<{ fileUrl: string }>;
			expect(attachments.map((item) => item.fileUrl)).toEqual([
				state.victimAttachment,
			]);
		});
	});

test.describe
	.serial("活动照片上传：原图地址不能用来删别人的对象", () => {
		const photoState = {
			eventId: "",
			organizerCookie: "",
			victimCookie: "",
			attackerCookie: "",
			victimAttachment: "",
		};

		test.beforeAll(async ({ request }) => {
			const organizer = await signUp(request, "ph-org", "照片验收组织者");
			const victim = await signUp(request, "ph-victim", "照片验收受害者");
			const attacker = await signUp(
				request,
				"ph-attacker",
				"照片验收攻击者",
			);
			photoState.organizerCookie = await sessionCookie(
				request,
				organizer,
			);
			photoState.victimCookie = await sessionCookie(request, victim);
			photoState.attackerCookie = await sessionCookie(request, attacker);
			const eventId = await createVotingEvent(
				request,
				photoState.organizerCookie,
				`照片验收黑客松-${STAMP}`,
			);
			photoState.eventId = eventId;
			await register(
				request,
				photoState.attackerCookie,
				eventId,
				"攻击者",
			);
			await register(request, photoState.victimCookie, eventId, "受害者");

			photoState.victimAttachment = (
				await upload(
					request,
					photoState.victimCookie,
					solidPng([40, 90, 200]),
					{
						purpose: "submission-attachment",
						eventId,
						contentType: "image/png",
						filename: `photo-${STAMP}-victim.png`,
					},
				)
			).url;
			await createSubmission(request, photoState.victimCookie, eventId, {
				name: `照片验收-受害者作品-${STAMP}`,
				demoUrl: "https://showcase-demo.example.com/photo-victim",
				attachments: [
					attachment("victim.png", photoState.victimAttachment, 0),
				],
			});
		});

		/** 经上传通道传一张照片，返回 { status, body } */
		async function postPhoto(
			request: APIRequestContext,
			cookie: string,
			imageUrl: string,
		) {
			return call(
				request,
				"POST",
				`/api/events/${photoState.eventId}/photos`,
				cookie,
				{ imageUrl },
			);
		}

		test("正常流程：本活动目录下的原图在生成照片后被清理", async ({
			request,
		}) => {
			// 活动照片原图走 event-photo 用途（key 由服务端分配在活动照片目录）
			const original = (
				await upload(
					request,
					photoState.organizerCookie,
					solidPng([200, 120, 60], 1200),
					{
						purpose: "event-photo",
						eventId: photoState.eventId,
						contentType: "image/png",
						filename: `photo-${STAMP}-original.png`,
					},
				)
			).url;
			const res = await postPhoto(
				request,
				photoState.organizerCookie,
				original,
			);
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			expect(await objectStatus(request, original)).toBe(404);

			const list = await call<{ data: unknown }>(
				request,
				"GET",
				`/api/events/${photoState.eventId}/photos`,
			);
			expect(list.status).toBe(200);
		});

		test("外部地址：400，服务端不去拉取", async ({ request }) => {
			const res = await postPhoto(
				request,
				photoState.organizerCookie,
				"https://showcase-demo.example.com/not-managed.png",
			);
			expect(res.status).toBe(400);
		});

		test("把别人的附件地址当原图传：照片生成，但对象保留", async ({
			request,
		}) => {
			const res = await postPhoto(
				request,
				photoState.attackerCookie,
				photoState.victimAttachment,
			);
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			expect(
				await objectStatus(request, photoState.victimAttachment),
			).toBe(200);
		});
	});
