import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Locator, type Page, expect, test } from "@playwright/test";
import {
	DESKTOP,
	MOBILE,
	NetRecorder,
	apiLogin,
	apiSignup,
	db,
	dbRows,
	expectApi,
	loginViaUI,
} from "./helpers";

const DESK = "desktop" as const;
const MOB = "mobile" as const;
type Device = "desktop" | "mobile";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8995";
const EVID_ROOT =
	"/Users/haizhao/project/haizhao/COMMUNITY-PRODUCT-MAP/evidence/" +
	(process.env.E2E_EVID_RUN ?? "RUN-20261124-B4FINAL");
const SHA = process.env.E2E_SHA ?? "8455f750ebe88c448c5fc18e29fb2036ebcb8420";
const STATE_FILE = path.join(__dirname, "g7-state.json");

interface G7State {
	events: Record<string, string>;
	submissions: Record<string, string>;
}

function loadState(): G7State {
	try {
		return JSON.parse(readFileSync(STATE_FILE, "utf8")) as G7State;
	} catch {
		return { events: {}, submissions: {} };
	}
}

function saveState(s: G7State) {
	writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}

function setState(patch: (s: G7State) => void) {
	const s = loadState();
	patch(s);
	saveState(s);
}

function caseDir(domain: string, caseId: string): string {
	// 纯 API 用例（G10 等）无 shot() 调用也直接 writeFileSync notes.json，目录需幂等创建
	const dir = path.join(EVID_ROOT, domain, caseId, SHA);
	mkdirSync(dir, { recursive: true });
	return dir;
}

async function shot(
	page: Page,
	domain: string,
	caseId: string,
	step: string,
	device: Device,
	fullPage = false,
) {
	const dir = path.join(caseDir(domain, caseId), device);
	mkdirSync(dir, { recursive: true });
	await page.screenshot({
		path: path.join(dir, `${step}.png`),
		fullPage,
	});
	return `${domain}/${caseId}/${SHA}/${device}/${step}.png`;
}

// ---------- 账号（g7- 前缀） ----------

interface Acct {
	email: string;
	password: string;
	name: string;
}

const G7: Record<"org" | "a" | "b" | "c", Acct> = {
	org: {
		email: "g7-org@test.local",
		password: "Gold7Org-2026Pass!",
		name: "黄金七组织者",
	},
	a: {
		email: "g7-a@example.com",
		password: "Gold7A-2026Pass!",
		name: "黄金七参与者A",
	},
	b: {
		email: "g7-b@example.com",
		password: "Gold7B-2026Pass!",
		name: "黄金七参与者B",
	},
	c: {
		email: "g7-c@example.com",
		password: "Gold7C-2026Pass!",
		name: "黄金七参与者C",
	},
};

function uidOf(key: keyof typeof G7): string {
	const rows = dbRows(
		`SELECT id FROM "user" WHERE email = '${G7[key].email}';`,
	);
	if (!rows[0]) throw new Error(`user ${key} not found`);
	return rows[0][0];
}

async function ensureReady(request: any, key: keyof typeof G7) {
	const exists =
		db(`SELECT count(*) FROM "user" WHERE email = '${G7[key].email}';`) ===
		"1";
	if (!exists) {
		const st = await apiSignup(request, G7[key]);
		if (st !== 200 && st !== 422) {
			throw new Error(`[FIXTURE-API] signup ${key} HTTP ${st}`);
		}
	}
	await apiLogin(request, G7[key]);
}

// ---------- fixture：活动与作品 ----------

interface VotingEventOpts {
	key: string;
	title: string;
	type?: string;
	hackathonVoting?: {
		publicVotingMode?: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
		publicVoteQuota?: number;
		publicVotingScope?: "ALL" | "REGISTERED" | "PARTICIPANTS";
		allowPublicVoting?: boolean;
	};
	votingOpen?: boolean;
}

/** PATCH votingOpen（创建端点 schema 丢弃该字段，须显式补齐；幂等）。 */
async function patchVotingOpen(
	request: any,
	eventId: string,
	open: boolean,
): Promise<void> {
	const patch = await request.put(`${BASE}/api/events/${eventId}`, {
		headers: { Origin: BASE },
		data: { votingOpen: open },
	});
	if (!patch.ok()) {
		throw new Error(
			`[FIXTURE-API] PATCH votingOpen 失败 ${eventId} HTTP ${patch.status()}`,
		);
	}
}

async function apiCreateVotingEvent(
	request: any,
	opts: VotingEventOpts,
): Promise<string> {
	// 组织者恒为 org：显式登录后再创建。此前依赖调用方残留 cookie，
	// 重建轮 session 串位导致活动 organizer 落到别的账号（G11 PATCH 403 根因）
	await apiLogin(request, G7.org);
	const wantOpen = opts.votingOpen ?? true;
	const st = loadState();
	if (st.events[opts.key]) {
		const found = db(
			`SELECT count(*) FROM "event" WHERE id = '${st.events[opts.key]}';`,
		);
		if (found === "1") {
			// 已存在活动同样补 votingOpen（历史轮可能仍为创建端点默认 false）
			await patchVotingOpen(request, st.events[opts.key], wantOpen);
			return st.events[opts.key];
		}
	}
	const start = new Date(Date.now() + 864e5);
	const end = new Date(Date.now() + 30 * 864e5);
	const voting = opts.hackathonVoting ?? {};
	// [FIXTURE-API] 活动配置（含 hackathonConfig 投票模式——管理 UI 不可达字段，
	// qa/README fixture 允许范围：活动时间/角色/配置）
	const res = await request.post(`${BASE}/api/events`, {
		headers: { Origin: BASE },
		data: {
			title: opts.title,
			richContent: `<p>${opts.title}：G 系列第二批投票演示族被测活动（fixture 描述文本）。</p>`,
			shortDescription: `${opts.title} 简介`,
			type: opts.type ?? "HACKATHON",
			status: "PUBLISHED",
			isOnline: false,
			address: "北京市海淀区 G 系列测试地址 7 号",
			startTime: start.toISOString(),
			endTime: end.toISOString(),
			requireApproval: false,
			maxAttendees: 100,
			ticketTypes: [],
			questions: [],
			featured: false,
			submissionsEnabled: true,
			submissionsOpen: true,
			votingOpen: opts.votingOpen ?? true,
			hackathonConfig: {
				voting: {
					allowPublicVoting: voting.allowPublicVoting ?? true,
					publicVotingScope: voting.publicVotingScope ?? "ALL",
					publicVotingMode:
						voting.publicVotingMode ?? "PER_PROJECT_LIKE",
					publicVoteQuota: voting.publicVoteQuota ?? 3,
				},
			},
		},
	});
	if (!res.ok()) {
		throw new Error(
			`[FIXTURE-API] 建活动失败 ${opts.title} HTTP ${res.status()}: ${await res.text()}`,
		);
	}
	const body = await res.json();
	const id = body?.data?.id ?? body?.id;
	if (!id) throw new Error("[FIXTURE-API] 建活动响应无 id");
	await patchVotingOpen(request, id, wantOpen);
	setState((s) => {
		s.events[opts.key] = id;
	});
	return id;
}

/** [FIXTURE-API] 报名（提交/被测资格前置；requireApproval=false → 立即生效）。 */
async function ensureRegistered(
	request: any,
	actor: keyof typeof G7,
	eventId: string,
) {
	const uid = uidOf(actor);
	const st = db(
		`SELECT status FROM "event_registration" WHERE "eventId" = '${eventId}' AND "userId" = '${uid}';`,
	);
	if (!st) {
		await apiLogin(request, G7[actor]);
		const res = await request.post(
			`${BASE}/api/events/${eventId}/register`,
			{
				headers: { Origin: BASE },
				data: {},
			},
		);
		if (![200, 201, 409].includes(res.status())) {
			throw new Error(
				`[FIXTURE-API] 报名失败 ${actor}@${eventId} HTTP ${res.status()}`,
			);
		}
	}
}

/** [FIXTURE-API] 作品提交（被测外准备：提交链路由 G02–G05 真实 UI 覆盖）。 */
async function apiSubmit(
	request: any,
	actor: keyof typeof G7,
	eventId: string,
	name: string,
	stateKey: string,
): Promise<string> {
	const st = loadState();
	if (st.submissions[stateKey]) {
		const found = db(
			`SELECT count(*) FROM "event_project_submission" WHERE id = '${st.submissions[stateKey]}';`,
		);
		if (found === "1") return st.submissions[stateKey];
	}
	await ensureRegistered(request, actor, eventId);
	await apiLogin(request, G7[actor]);
	const res = await request.post(
		`${BASE}/api/events/${eventId}/submissions`,
		{
			headers: { Origin: BASE },
			data: {
				name,
				tagline: `${name} 一句话简介`,
				description: `<p>${name}：G7 投票族 fixture 作品。</p>`,
				// schema 必填：授权参与社区展示与投票（vote 端点校验
				// project.communityUseAuth，不开则投票 403）
				communityUseAuthorization: true,
			},
		},
	);
	if (!res.ok()) {
		throw new Error(
			`[FIXTURE-API] 提交作品失败 ${name} HTTP ${res.status()}: ${await res.text()}`,
		);
	}
	const body = await res.json();
	const id = body?.data?.id ?? body?.id;
	if (!id) throw new Error(`[FIXTURE-API] 提交响应无 id: ${name}`);
	setState((s) => {
		s.submissions[stateKey] = id;
	});
	return id;
}

/** 投票（真实端点，被测操作）。返回 {status, body}。 */
async function apiVote(
	request: any,
	actor: keyof typeof G7,
	submissionId: string,
): Promise<{ status: number; body: any }> {
	await apiLogin(request, G7[actor]);
	const res = await request.post(
		`${BASE}/api/submissions/${submissionId}/vote`,
		{ headers: { Origin: BASE }, data: {} },
	);
	let body: any = null;
	try {
		body = await res.json();
	} catch {
		/* 非 JSON 响应 */
	}
	return { status: res.status(), body };
}

async function apiUnvote(
	request: any,
	actor: keyof typeof G7,
	submissionId: string,
): Promise<{ status: number; body: any }> {
	await apiLogin(request, G7[actor]);
	const res = await request.delete(
		`${BASE}/api/submissions/${submissionId}/vote`,
		{ headers: { Origin: BASE } },
	);
	let body: any = null;
	try {
		body = await res.json();
	} catch {
		/* 非 JSON 响应 */
	}
	return { status: res.status(), body };
}

function voteCountOf(submissionId: string): number {
	return Number(
		db(
			`SELECT count(*) FROM "project_vote" WHERE "projectId" = (SELECT "projectId" FROM "event_project_submission" WHERE id = '${submissionId}');`,
		),
	);
}

function voteRowOf(submissionId: string, userId: string): string {
	return db(
		`SELECT count(*) FROM "project_vote" pv JOIN "event_project_submission" eps ON eps."projectId" = pv."projectId" WHERE eps.id = '${submissionId}' AND pv."userId" = '${userId}';`,
	);
}

/** 重跑自愈：清除该账号对该作品的历史残留票（真实 DELETE 端点，非 DB 写）。 */
async function ensureNotVoted(
	request: any,
	actor: keyof typeof G7,
	submissionId: string,
) {
	if (voteRowOf(submissionId, uidOf(actor)) !== "0") {
		const r = await apiUnvote(request, actor, submissionId);
		if (r.status !== 200) {
			throw new Error(
				`[FIXTURE-API] 撤残留票失败 ${actor}@${submissionId} HTTP ${r.status}`,
			);
		}
	}
}

// ---------- QR 解码（本地可信：Chromium 内建 BarcodeDetector） ----------

interface DecodeResult {
	ok: boolean;
	url?: string;
	method: string;
	reason?: string;
}

async function decodeQrFromSvg(
	page: Page,
	qrLocator: Locator,
): Promise<DecodeResult> {
	const buf = await qrLocator.screenshot();
	const dataUrl = `data:image/png;base64,${buf.toString("base64")}`;
	try {
		const result = await page.evaluate(async (src: string) => {
			const Det = (
				globalThis as unknown as {
					BarcodeDetector?: new (opts?: {
						formats?: string[];
					}) => {
						detect: (
							src: ImageBitmap,
						) => Promise<{ rawValue: string }[]>;
					};
				}
			).BarcodeDetector;
			if (!Det) {
				return {
					ok: false,
					reason: "BarcodeDetector unavailable in this Chromium",
				};
			}
			const blob = await (await fetch(src)).blob();
			const bmp = await createImageBitmap(blob);
			const det = new Det({ formats: ["qr_code"] });
			const codes = await det.detect(bmp);
			if (!codes.length) return { ok: false, reason: "no code detected" };
			return { ok: true, value: codes[0].rawValue };
		}, dataUrl);
		if (result.ok) {
			return { ok: true, url: result.value, method: "BarcodeDetector" };
		}
		return { ok: false, method: "none", reason: result.reason };
	} catch (e) {
		return {
			ok: false,
			method: "none",
			reason: `decode error: ${String(e)}`,
		};
	}
}

/** 降级读法：slides 页「复制链接」按钮写剪贴板 → navigator.clipboard.readText。 */
async function readQrUrlViaClipboard(page: Page): Promise<string> {
	await page.getByRole("button", { name: "复制链接" }).click();
	await page.waitForTimeout(500);
	return page.evaluate(() => navigator.clipboard.readText());
}

// ============================================================ //

test.describe
	.serial("G07-G12 投票演示族", () => {
		let evG7 = ""; // 演示/排行活动（PER_PROJECT_LIKE scope ALL，3 作品）
		let evG9 = ""; // 配额活动（FIXED_QUOTA quota=2，3 作品）
		let evG10 = ""; // 逐项点赞活动（PER_PROJECT_LIKE，3 作品）
		let evG12 = ""; // 资格边界活动（MEETUP → FIXED_QUOTA scope PARTICIPANTS，1 作品）
		let subAlpha = "";
		let subBeta = "";
		let subGamma = "";
		let subQ1 = "";
		let subQ2 = "";
		let subQ3 = "";
		let subP1 = "";
		let subP2 = "";
		let subP3 = "";
		let subT1 = "";

		test.beforeAll(async ({ request }) => {
			await ensureReady(request, "org");
			await ensureReady(request, "a");
			await ensureReady(request, "b");
			await ensureReady(request, "c");

			evG7 = await apiCreateVotingEvent(request, {
				key: "EV7",
				title: "g7-G07 演示排行场",
				hackathonVoting: {
					publicVotingMode: "PER_PROJECT_LIKE",
					publicVotingScope: "ALL",
				},
			});
			subAlpha = await apiSubmit(
				request,
				"a",
				evG7,
				"作品甲-alpha",
				"S7A",
			);
			subBeta = await apiSubmit(request, "b", evG7, "作品乙-beta", "S7B");
			subGamma = await apiSubmit(
				request,
				"c",
				evG7,
				"作品丙-gamma",
				"S7C",
			);

			evG9 = await apiCreateVotingEvent(request, {
				key: "EV9",
				title: "g7-G09 固定配额场",
				hackathonVoting: {
					publicVotingMode: "FIXED_QUOTA",
					publicVoteQuota: 2,
					publicVotingScope: "ALL",
				},
			});
			subQ1 = await apiSubmit(request, "a", evG9, "配额作品一", "S9A");
			subQ2 = await apiSubmit(request, "b", evG9, "配额作品二", "S9B");
			subQ3 = await apiSubmit(request, "org", evG9, "配额作品三", "S9C");

			evG10 = await apiCreateVotingEvent(request, {
				key: "EV10",
				title: "g7-G10 逐项点赞场",
				hackathonVoting: {
					publicVotingMode: "PER_PROJECT_LIKE",
					publicVotingScope: "ALL",
				},
			});
			subP1 = await apiSubmit(request, "a", evG10, "点赞作品一", "S10A");
			subP2 = await apiSubmit(request, "b", evG10, "点赞作品二", "S10B");
			subP3 = await apiSubmit(request, "c", evG10, "点赞作品三", "S10C");

			evG12 = await apiCreateVotingEvent(request, {
				key: "EV12",
				title: "g7-G12 资格边界场",
				type: "MEETUP", // 非 HACKATHON → FIXED_QUOTA + scope PARTICIPANTS
			});
			subT1 = await apiSubmit(request, "a", evG12, "边界作品一", "S12A");
		});

		test("TC-G7-01 · G07 作品大屏演示（切换/键盘/QR 在场/空态/三视口）", async ({
			page,
			request,
		}) => {
			test.setTimeout(300000);
			const domain = "EVENTS";
			const caseId = "G07";
			const notes: Record<string, unknown> = {};

			await apiLogin(request, G7.org);
			await page.setViewportSize(DESKTOP);
			await page.goto(`${BASE}/events/${evG7}/submissions/slides`);
			await page.waitForSelector("text=作品甲-alpha", { timeout: 30000 });

			// 初始：作品甲 + QR 在场
			expect(
				await page.locator("text=作品甲-alpha").count(),
			).toBeGreaterThan(0);
			const qrSvg = page.locator('button[aria-label="放大二维码"] svg');
			await expect(qrSvg.first()).toBeVisible();
			notes["initialSubmission"] = "alpha";
			await shot(page, domain, caseId, "01-slides-initial", DESK);

			// 按钮：下一个 → 乙
			await page.locator('button[aria-label="下一个作品"]').click();
			await page.waitForSelector("text=作品乙-beta", { timeout: 10000 });
			notes["afterNext"] = "beta";
			await shot(page, domain, caseId, "02-slides-next", DESK);

			// 键盘 ArrowRight → 丙
			await page.keyboard.press("ArrowRight");
			await page.waitForSelector("text=作品丙-gamma", { timeout: 10000 });
			notes["afterArrowRight"] = "gamma";
			await shot(page, domain, caseId, "03-slides-keyboard", DESK);

			// 上一个 → 乙
			await page.locator('button[aria-label="上一个作品"]').click();
			await page.waitForSelector("text=作品乙-beta", { timeout: 10000 });
			notes["afterPrev"] = "beta";

			// 全屏/退出按钮语义在场（headless Fullscreen API 受限，真机全屏注明边界）
			expect(
				await page.locator('button[aria-label="进入全屏"]').count(),
			).toBe(1);
			notes["fullscreenButton"] = "present (headless 不实际切换全屏)";

			// 大屏演示视口 1920x1080
			await page.setViewportSize({ width: 1920, height: 1080 });
			await page.waitForTimeout(400);
			const overflow1080 = await page.evaluate(
				() =>
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth,
			);
			notes["overflowX@1920"] = overflow1080;
			expect(overflow1080).toBeLessThanOrEqual(2); // UI-BOUNDARIES V04
			await shot(page, domain, caseId, "04-slides-1920", DESK);

			// 移动视口 390x844
			await page.setViewportSize(MOBILE);
			await page.waitForTimeout(400);
			const overflowMob = await page.evaluate(
				() =>
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth,
			);
			notes["overflowX@390"] = overflowMob;
			await shot(page, domain, caseId, "05-slides-mobile", MOB);

			// 空态：无作品活动的 slides（fixture：EV7EMPTY 不提交作品）
			const evEmpty = await apiCreateVotingEvent(request, {
				key: "EV7EMPTY",
				title: "g7-G07 空场",
			});
			await page.goto(`${BASE}/events/${evEmpty}/submissions/slides`);
			await page.waitForSelector("text=暂无可展示的作品", {
				timeout: 30000,
			});
			notes["emptyState"] = "暂无可展示的作品";
			await shot(page, domain, caseId, "06-slides-empty", DESK);

			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});

		test("TC-G8-01 · G08 真实二维码投票（解码→独立移动上下文→登录回跳→投票撤票）", async ({
			page,
			request,
			browser,
		}) => {
			test.setTimeout(420000);
			const domain = "EVENTS";
			const caseId = "G08";
			const notes: Record<string, unknown> = {};

			// 重跑自愈：先清掉此前失败轮次 b 对 alpha 的残留票（真实 DELETE 端点），
			// 否则 vote 页加载即「撤销投票」态，「投一票」按钮不存在。
			await ensureNotVoted(request, "b", subAlpha);

			await apiLogin(request, G7.org);
			await page.setViewportSize(DESKTOP);
			await page.goto(`${BASE}/events/${evG7}/submissions/slides`);
			await page.waitForSelector("text=作品甲-alpha", { timeout: 30000 });

			// ---- 解码 slides 二维码（本地 BarcodeDetector；失败降级 clipboard） ----
			const qrSvg = page.locator('button[aria-label="放大二维码"] svg');
			await expect(qrSvg.first()).toBeVisible();
			await qrSvg.first().waitFor({ state: "visible" });
			await page.waitForTimeout(600);
			let decoded = await decodeQrFromSvg(page, qrSvg.first());
			if (!decoded.ok) {
				const clip = await page
					.context()
					.grantPermissions(["clipboard-read", "clipboard-write"])
					.then(() => readQrUrlViaClipboard(page))
					.catch(() => "");
				if (clip) {
					decoded = {
						ok: true,
						url: clip,
						method: "clipboard-fallback",
					};
				}
			}
			notes["decode"] = decoded;
			expect(decoded.ok).toBe(true);
			const qrUrl = decoded.url!;

			// 解码 URL 语义：本活动 + 当前作品（alpha）+ /vote 路径。
			// QR origin 由 NEXT_PUBLIC_SITE_URL 配置驱动（部署时指向公网站点；本地 E2E
			// 实例监听 8995 而 .env.local 站点 URL 指向 8998），故断言路径语义而非逐字节
			// URL；扫码上下文用同实例 origin 重写后打开（下一步扫码投票流程）。
			const parsedQr = new URL(qrUrl);
			expect(parsedQr.pathname).toBe(
				`/events/${evG7}/submissions/${subAlpha}/vote`,
			);
			expect(parsedQr.protocol).toMatch(/^https?:$/);
			expect(qrUrl).not.toContain("localhost:");
			const scanUrl = `${BASE}${parsedQr.pathname}${parsedQr.search}`;
			notes["scanUrlOriginRewritten"] = {
				decodedOrigin: parsedQr.origin,
				scanOrigin: new URL(BASE).origin,
				reason: "NEXT_PUBLIC_SITE_URL 配置驱动，本地实例 origin 重写",
			};
			await shot(page, domain, caseId, "01-slides-qr-alpha", DESK);

			// 切到乙：QR 对应当前作品
			await page.locator('button[aria-label="下一个作品"]').click();
			await page.waitForSelector("text=作品乙-beta", { timeout: 10000 });
			await page.waitForTimeout(600);
			const decodedBeta = await decodeQrFromSvg(page, qrSvg.first());
			if (decodedBeta.ok) {
				expect(new URL(decodedBeta.url).pathname).toBe(
					`/events/${evG7}/submissions/${subBeta}/vote`,
				);
				notes["decodeBeta"] = decodedBeta.url;
			} else {
				notes["decodeBeta"] = {
					skipped: decodedBeta.reason,
					note: "首次解码已验证 QR↔当前作品一致性",
				};
			}

			// ---- 独立移动上下文：未登录打开解码 URL → 登录回跳 → 投票 ----
			const mctx = await browser.newContext({
				viewPort: undefined,
				deviceScaleFactor: 1,
				isMobile: true,
				hasTouch: true,
				viewport: MOBILE,
			});
			const mp = await mctx.newPage();
			const recM = new NetRecorder();
			recM.attach(mp);
			await mp.goto(scanUrl);
			await mp.waitForURL(/\/auth\/login\?redirectTo=/, {
				timeout: 30000,
			});
			notes["redirectLogin"] = mp.url();
			await shot(mp, domain, caseId, "02-mobile-redirect-login", MOB);

			await loginViaUI(mp, G7.b);
			await mp.waitForURL(/\/submissions\/.+\/vote$/, { timeout: 30000 });
			expect(mp.url()).toBe(scanUrl); // 登录回跳回原扫码目标（QR 路径逐字节一致）
			notes["backToVotePage"] = mp.url();

			// 投票（扫码页产品行为：登录回跳后 useEffect 自动投票——「扫码即投」，
			// 条件闸全过时页面自行 POST；b 是 beta 作者，扫码目标是 a 的 alpha，合法可投。
			// 自动投票完成后按钮态变「撤销投票」并弹「投票成功」toast）。
			await expectApi(
				mp,
				recM,
				`/api/submissions/${subAlpha}/vote`,
				200,
				"POST",
			);
			await expect(mp.locator("text=投票成功").first()).toBeVisible({
				timeout: 20000,
			});
			notes["autoVote"] = "页面 useEffect 自动投票（扫码即投产品行为）";
			await shot(mp, domain, caseId, "03-mobile-back-to-vote", MOB);
			await shot(mp, domain, caseId, "04-mobile-voted", MOB);

			// DB 实证：project_vote 落行（g7-b × alpha）
			expect(voteRowOf(subAlpha, uidOf("b"))).toBe("1");
			notes["dbVoteCount_alpha"] = voteCountOf(subAlpha);

			// 刷新：已投态持久
			await mp.reload();
			await mp.waitForSelector('button:has-text("撤销投票")', {
				timeout: 20000,
			});
			await shot(mp, domain, caseId, "05-mobile-voted-after-reload", MOB);

			// 撤票（reload 后 autoVote effect 有 running 过渡帧，主按钮可能瞬时空白；
			// 已投记录列表项的「撤销投票」稳定渲染——与上方 waitForSelector 同口径）
			await mp
				.locator('button:has-text("撤销投票")')
				.first()
				.click({ timeout: 30000 });
			await expectApi(
				mp,
				recM,
				`/api/submissions/${subAlpha}/vote`,
				200,
				"DELETE",
			);
			await mp.waitForTimeout(800);
			expect(voteRowOf(subAlpha, uidOf("b"))).toBe("0");
			notes["afterRevoke"] = "row=0";
			await shot(mp, domain, caseId, "06-mobile-revoked", MOB);

			await mctx.close();
			// G11 排行需要 beta=2：b 撤掉 alpha 后由 a+c 各投 beta 一票（见 G11），
			// 此处 alpha/beta 均回到 0
			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});

		test("TC-G9-01 · G09 固定配额投票（额度/重复/撤票恢复/UI 票已用完）", async ({
			request,
			page,
			browser,
		}) => {
			test.setTimeout(420000);
			const domain = "EVENTS";
			const caseId = "G09";
			const notes: Record<string, unknown> = {};
			const voter = "c" as const;

			// ---- API 链：额度语义（真实端点）。重跑自愈先清残留票 ----
			await ensureNotVoted(request, voter, subQ1);
			await ensureNotVoted(request, voter, subQ2);
			await ensureNotVoted(request, voter, subQ3);
			const v1 = await apiVote(request, voter, subQ1);
			expect(v1.status).toBe(200);
			expect(v1.body?.remainingVotes).toBe(1); // quota=2 → 投 1 剩 1
			notes["vote1"] = v1.body;

			const v2 = await apiVote(request, voter, subQ2);
			expect(v2.status).toBe(200);
			expect(v2.body?.remainingVotes).toBe(0);
			notes["vote2"] = v2.body;

			// 重复投 → 400 ALREADY_VOTED
			const vDup = await apiVote(request, voter, subQ1);
			expect(vDup.status).toBe(400);
			expect(vDup.body?.error).toBe("ALREADY_VOTED");
			notes["voteDup"] = vDup.body;

			// 额度尽 → 第 3 件 400 NO_VOTES_LEFT
			const v3 = await apiVote(request, voter, subQ3);
			expect(v3.status).toBe(400);
			expect(v3.body?.error).toBe("NO_VOTES_LEFT");
			notes["vote3Blocked"] = v3.body;

			// 撤票恢复额度
			const r1 = await apiUnvote(request, voter, subQ1);
			expect(r1.status).toBe(200);
			expect(r1.body?.remainingVotes).toBe(1);
			notes["revoke1"] = r1.body;

			const v3b = await apiVote(request, voter, subQ3);
			expect(v3b.status).toBe(200); // 撤票后可再投
			notes["vote3AfterRevoke"] = v3b.body;

			// DB 计数一致
			notes["dbCounts"] = {
				q1: voteCountOf(subQ1),
				q2: voteCountOf(subQ2),
				q3: voteCountOf(subQ3),
			};
			expect(voteCountOf(subQ1)).toBe(0);
			expect(voteCountOf(subQ2)).toBe(1);
			expect(voteCountOf(subQ3)).toBe(1);

			// ---- UI 链：票已用完 warn 态（g7-c 打开未投作品 vote 页） ----
			// c 已投 q2+q3（quota=2 用尽）→ 打开 q1（未投）vote 页应见「票已用完」。
			// c 须真实 UI 登录（request cookie 不与 browser context 共享，
			// 未登录页恒显示「还未投票」而非 quota warn 态）
			const ctx = await browser.newContext({ viewport: MOBILE });
			const mp = await ctx.newPage();
			const rec = new NetRecorder();
			rec.attach(mp);
			await loginViaUI(mp, G7.c);
			await mp.goto(`${BASE}/events/${evG9}/submissions/${subQ1}/vote`);
			await mp.waitForSelector("text=票已用完", { timeout: 30000 });
			notes["uiNoVotesLeft"] = "票已用完 warn 态可见";
			await shot(mp, domain, caseId, "01-vote-page-no-votes-left", MOB);
			// 投票按钮禁用语义（quota 尽）
			const btnDisabled = await mp
				.getByRole("button", { name: "投一票" })
				.isDisabled();
			notes["voteButtonDisabled"] = btnDisabled;
			expect(btnDisabled).toBe(true);
			await ctx.close();

			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});

		test("TC-G10-01 · G10 逐项点赞投票（每作品一票/无活动额度/与活动点赞区分）", async ({
			request,
		}) => {
			test.setTimeout(300000);
			const domain = "EVENTS";
			const caseId = "G10";
			const notes: Record<string, unknown> = {};
			const voter = "a" as const; // g7-a 是 P1 作者 → P2/P3 可投

			// 重跑自愈先清残留票
			await ensureNotVoted(request, voter, subP2);
			await ensureNotVoted(request, voter, subP3);

			// 每作品一票，无活动级额度：连投 P2、P3 均 200 且 remainingVotes=null
			const v2 = await apiVote(request, voter, subP2);
			expect(v2.status).toBe(200);
			expect(v2.body?.remainingVotes ?? null).toBeNull(); // PER_PROJECT_LIKE quota=null
			notes["voteP2"] = v2.body;

			const v3 = await apiVote(request, voter, subP3);
			expect(v3.status).toBe(200); // 第 2 票不被活动额度拦
			expect(v3.body?.remainingVotes ?? null).toBeNull();
			notes["voteP3"] = v3.body;

			// 同作品重复 → 400
			const vDup = await apiVote(request, voter, subP2);
			expect(vDup.status).toBe(400);
			expect(vDup.body?.error).toBe("ALREADY_VOTED");
			notes["dupP2"] = vDup.body;

			// 自己作品 → 400 OWN_PROJECT
			const vOwn = await apiVote(request, voter, subP1);
			expect(vOwn.status).toBe(400);
			expect(vOwn.body?.error).toBe("OWN_PROJECT");
			notes["ownP1"] = vOwn.body;

			// 撤票再投
			const r2 = await apiUnvote(request, voter, subP2);
			expect(r2.status).toBe(200);
			const v2b = await apiVote(request, voter, subP2);
			expect(v2b.status).toBe(200);

			// 与普通活动点赞区分：活动点赞（event_like）与作品投票（project_vote）独立
			const likeRes = await request.post(
				`${BASE}/api/events/${evG10}/like`,
				{
					headers: { Origin: BASE },
					data: {},
				},
			);
			notes["eventLikeStatus"] = likeRes.status(); // 200 或既有已赞 409/400 均可，仅记录
			if (likeRes.status() === 200) {
				const likeCount = db(
					`SELECT count(*) FROM "event_like" WHERE "eventId" = '${evG10}' AND "userId" = '${uidOf("a")}';`,
				);
				const voteCount = db(
					`SELECT count(*) FROM "project_vote" WHERE "eventId" = '${evG10}' AND "userId" = '${uidOf("a")}';`,
				);
				notes["separation"] = {
					eventLike: likeCount,
					projectVote: voteCount,
				};
				expect(Number(likeCount)).toBeGreaterThanOrEqual(1);
				expect(Number(voteCount)).toBe(2); // P2+P3 两票，活动点赞不混入
			}

			// DB 唯一性：同 (projectId,userId,eventId) 单行
			const dupRows = dbRows(
				`SELECT "projectId", "userId", count(*) FROM "project_vote" WHERE "eventId" = '${evG10}' GROUP BY "projectId", "userId" HAVING count(*) > 1;`,
			);
			expect(dupRows).toHaveLength(0);
			notes["dbUnique"] = "no duplicate (projectId,userId) rows";

			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});

		test("TC-G11-01 · G11 排行榜与结果（三作品票数/排名/关闭投票）", async ({
			request,
			page,
		}) => {
			test.setTimeout(420000);
			const domain = "PUBLIC";
			const caseId = "G11";
			const notes: Record<string, unknown> = {};

			// ---- 票数安排（真实端点）：beta=2、alpha=1、gamma=0 ----
			// G08 已投过并撤掉 alpha（g7-b）；现在：g7-b→alpha、g7-a→beta、g7-c→beta。
			// 重跑自愈先清残留票（此前失败轮次可能遗留）
			await ensureNotVoted(request, "b", subAlpha);
			await ensureNotVoted(request, "a", subBeta);
			await ensureNotVoted(request, "c", subBeta);
			const vA = await apiVote(request, "b", subAlpha);
			expect(vA.status).toBe(200);
			const vB1 = await apiVote(request, "a", subBeta);
			expect(vB1.status).toBe(200);
			const vB2 = await apiVote(request, "c", subBeta);
			expect(vB2.status).toBe(200);
			notes["arranged"] = { alpha: 1, beta: 2, gamma: 0 };

			// ---- votes/stats API 排行 ----
			await apiLogin(request, G7.org);
			const stats = await request.get(
				`${BASE}/api/events/${evG7}/votes/stats`,
			);
			expect(stats.status()).toBe(200);
			const statsBody = await stats.json();
			const top =
				statsBody?.topSubmissions ?? statsBody?.data?.topSubmissions;
			expect(top).toBeTruthy();
			expect(top[0]?.name).toBe("作品乙-beta");
			expect(top[0]?.voteCount).toBe(2);
			expect(top[0]?.rank).toBe(1);
			expect(top[1]?.name).toBe("作品甲-alpha");
			expect(top[2]?.name).toBe("作品丙-gamma");
			notes["statsTop3"] = top.slice(0, 3);

			// ---- gallery UI 排序：默认 createdAt:asc（产品语义，非票数序）；
			// 真实操作排序控件选「票数 (从高到低)」后再断言 voteCount desc ----
			await page.setViewportSize(DESKTOP);
			await page.goto(`${BASE}/events/${evG7}/submissions`);
			await page.waitForSelector("text=作品乙-beta", { timeout: 30000 });
			notes["galleryDefaultSort"] =
				"createdAt:asc（EventSubmissionsGallery 默认，非票数序）";
			await shot(page, domain, caseId, "01-gallery-default-order", DESK);

			const sortTrigger = page
				.getByRole("combobox")
				.filter({ hasText: "最早提交" })
				.first();
			await sortTrigger.click();
			await page.getByRole("option", { name: "票数 (从高到低)" }).click();
			notes["gallerySortApplied"] = "voteCount:desc";
			// 等待客户端重排：beta 升到 alpha 之前
			await expect
				.poll(
					async () => {
						const t = await page.locator("body").innerText();
						const iBeta2 = t.indexOf("作品乙-beta");
						const iAlpha2 = t.indexOf("作品甲-alpha");
						return iBeta2 >= 0 && iAlpha2 >= 0 && iBeta2 < iAlpha2;
					},
					{ timeout: 15000 },
				)
				.toBe(true);
			const bodyText = await page.locator("body").innerText();
			const iBeta = bodyText.indexOf("作品乙-beta");
			const iAlpha = bodyText.indexOf("作品甲-alpha");
			const iGamma = bodyText.indexOf("作品丙-gamma");
			expect(iBeta).toBeLessThan(iAlpha);
			expect(iAlpha).toBeLessThan(iGamma);
			notes["galleryOrder"] = ["beta", "alpha", "gamma"];
			await shot(page, domain, caseId, "02-gallery-ranked", DESK);

			// ---- 关闭投票：org PATCH votingOpen=false → 投票 403 + slides QR 变详情 ----
			const patchRes = await request.put(`${BASE}/api/events/${evG7}`, {
				headers: { Origin: BASE },
				data: { votingOpen: false },
			});
			expect(patchRes.status()).toBe(200);

			const vClosed = await apiVote(request, "b", subGamma);
			expect(vClosed.status).toBe(403);
			expect(vClosed.body?.error).toBe("VOTING_CLOSED");
			notes["voteAfterClose"] = vClosed.body;

			await page.goto(`${BASE}/events/${evG7}/submissions/slides`);
			await page.waitForSelector("text=作品甲-alpha", { timeout: 30000 });
			await expect(page.locator("text=投票已结束").first()).toBeVisible();
			notes["slidesClosedBadge"] = "投票已结束";
			await shot(page, domain, caseId, "02-slides-voting-closed", DESK);

			// DB 一致性终态
			notes["dbFinal"] = {
				alpha: voteCountOf(subAlpha),
				beta: voteCountOf(subBeta),
				gamma: voteCountOf(subGamma),
			};

			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});

		test("TC-G12-01 · G12 投票资格与时间边界（未报名 403/报名后可投）", async ({
			request,
			page,
		}) => {
			test.setTimeout(300000);
			const domain = "EVENTS";
			const caseId = "G12";
			const notes: Record<string, unknown> = {};

			// MEETUP → scope PARTICIPANTS：未报名的 g7-c 投票 → 403 NOT_ELIGIBLE。
			// 重跑自愈 1：c 若此前误留 t1 残留票会变 ALREADY_VOTED 400，先清
			await ensureNotVoted(request, "c", subT1);
			// 重跑自愈 2：c 若被历史轮残留代码误报名（regRes 死代码副作用），先
			// 走真实自助取消端点撤销，否则资格断言变成已报名放行
			const cReg = db(
				`SELECT status FROM "event_registration" WHERE "eventId" = '${evG12}' AND "userId" = '${uidOf("c")}';`,
			);
			if (cReg) {
				await apiLogin(request, G7.c);
				const del = await request.delete(
					`${BASE}/api/events/${evG12}/register`,
					{ headers: { Origin: BASE } },
				);
				if (![200, 204, 404].includes(del.status())) {
					throw new Error(
						`[FIXTURE-API] 清 c 误报名失败 HTTP ${del.status()}`,
					);
				}
			}
			const vGuest = await apiVote(request, "c", subT1);
			expect(vGuest.status).toBe(403);
			expect(vGuest.body?.error).toBe("NOT_ELIGIBLE");
			notes["guestBlocked"] = vGuest.body;

			// 报名（g7-b 真实报名端点，MEETUP 无需审批 → APPROVED）→ 可投
			await apiLogin(request, G7.b);
			const reg = await request.post(
				`${BASE}/api/events/${evG12}/register`,
				{ headers: { Origin: BASE }, data: {} },
			);
			expect([200, 201, 409]).toContain(reg.status()); // 409=已报名（重跑幂等）
			const regStatus = db(
				`SELECT status FROM "event_registration" WHERE "eventId" = '${evG12}' AND "userId" = '${uidOf("b")}';`,
			);
			notes["regStatus_b"] = regStatus;
			expect(["APPROVED", "PENDING"]).toContain(regStatus);

			const vOk = await apiVote(request, "b", subT1);
			// 报名者首投 200；重跑时上一轮已投 → ALREADY_VOTED 400 同样视为已达成
			expect([200, 400]).toContain(vOk.status);
			if (vOk.status === 400) {
				expect(vOk.body?.error).toBe("ALREADY_VOTED");
				notes["rerunAlreadyVoted"] = true;
			}
			notes["participantVote"] = vOk.body;
			expect(voteRowOf(subT1, uidOf("b"))).toBe("1");

			// 截图：vote 页正常投票态（request cookie 不共享给 browser context，
			// UI 断言前必须真实 UI 登录，同 G9）
			await page.setViewportSize(DESKTOP);
			await loginViaUI(page, G7.b);
			await page.goto(
				`${BASE}/events/${evG12}/submissions/${subT1}/vote`,
			);
			await page.waitForSelector('button:has-text("撤销投票")', {
				timeout: 30000,
			});
			await shot(page, domain, caseId, "01-vote-page-participant", DESK);

			writeFileSync(
				path.join(caseDir(domain, caseId), "notes.json"),
				JSON.stringify(notes, null, 2),
			);
		});
	});
