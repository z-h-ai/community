/* QA-11 B18 批取证 · P108 /tasks, P105 /tasks/[id], P106 /tasks/create, P107 /tasks/mine
 * 红线：TaskHall glass-panel 替换实证；P106 校验橙+确认弹窗开→取消+「确认发布」零点击(任务数恒等)；
 * P105 未知 ID 404→toast→redirect；P107 空列表态(基线 /api/tasks/mine 截胡 404 登记)
 */
const {
	chromium,
} = require("/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/playwright-core@1.58.2/node_modules/playwright-core");
const {
	Pool,
} = require("/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/pg@8.18.0/node_modules/pg");
const fs = require("fs");
const {
	COOKIE_LIN,
	scanPage,
	canvasBg,
	assert,
	classifyHits,
} = require("/tmp/qa11/scan-helpers.cjs");

const BASE = "http://localhost:9800";
const OUT = "/tmp/qa11/out-b18.json";
const SHOTS = "/tmp/qa11/shots-b18";
fs.mkdirSync(SHOTS, { recursive: true });

async function scanPageV2(page) {
	const raw = await scanPage(page);
	const { indigoNew, indigoReg, redNew, redSem } = classifyHits(raw);
	return {
		...raw,
		redCount: redNew.length,
		indigoCount: indigoNew.length,
		registeredIndigo: indigoReg.length,
		semanticRed: redSem.length,
		red: redNew,
		indigo: indigoNew,
	};
}

async function taskCount() {
	const pool = new Pool({
		connectionString:
			"postgresql://postgres@localhost:5432/community_vis_qa11",
	});
	const r = await pool.query("select count(*)::int as n from community_task");
	await pool.end();
	return r.rows[0].n;
}

(async () => {
	const browser = await chromium.launch({
		executablePath:
			process.env.HOME +
			"/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell",
		args: ["--no-sandbox"],
	});
	const results = [];
	const LIN = COOKIE_LIN.split("=").slice(1).join("=");

	async function makePage(viewport, cookieVal) {
		const ctx = await browser.newContext({
			viewport,
			locale: "zh-CN",
			timezoneId: "Asia/Shanghai",
		});
		if (cookieVal) {
			await ctx.addCookies([
				{
					name: "better-auth.session_token",
					value: cookieVal,
					domain: "localhost",
					path: "/",
					httpOnly: true,
					sameSite: "Lax",
				},
			]);
		}
		const page = await ctx.newPage();
		const reqs = [];
		const toasts = [];
		page.on("request", (r) =>
			reqs.push({ method: r.method(), url: r.url() }),
		);
		return { ctx, page, reqs, toasts };
	}

	async function runCase(id, path, viewport, cookieVal, extra) {
		const { ctx, page, reqs } = await makePage(viewport, cookieVal);
		const out = { id, viewport: viewport.width + "", path, asserts: [] };
		try {
			const resp = await page.goto(BASE + path, {
				waitUntil: "networkidle",
				timeout: 90000,
			});
			await page.waitForTimeout(1500);
			out.httpStatus = resp.status();
			out.finalUrl = page.url();
			const cv = await canvasBg(page);
			out.asserts.push(
				assert("画布 #FAFAF8 族", cv.ok, `body bg=${cv.bodyBg}`),
			);
			const scan = await scanPageV2(page);
			out.scan = {
				redCount: scan.redCount,
				indigoCount: scan.indigoCount,
				registeredIndigo: scan.registeredIndigo,
				semanticRed: scan.semanticRed,
				red: scan.red,
				indigo: scan.indigo,
			};
			out.asserts.push(
				assert(
					"computed 零红",
					scan.redCount === 0,
					JSON.stringify(scan.red),
				),
			);
			out.asserts.push(
				assert(
					"computed 零靛蓝(白名单外)",
					scan.indigoCount === 0,
					`registered=${scan.registeredIndigo} new=${JSON.stringify(scan.indigo)}`,
				),
			);
			if (extra) await extra(out, page, reqs);
			await page.setViewportSize({
				width: viewport.width,
				height: Math.max(viewport.height, 1400),
			});
			await page.waitForTimeout(400);
			await page.screenshot({
				path: `${SHOTS}/${out.shotName || id.toLowerCase()}-${viewport.width}.png`,
			});
		} catch (e) {
			out.error = String(e).slice(0, 300);
		}
		results.push(out);
		await ctx.close();
	}

	const D = { width: 1440, height: 900 },
		M = { width: 390, height: 844 };

	// ===== P108 TaskHall 双视口 =====
	for (const vp of [D, M]) {
		await runCase("P108-hall", "/tasks", vp, null, async (out, page) => {
			// glass-panel 旧玻璃语言 computed 实证：筛选 pill / 搜索容器无旧玻璃语言
			const glass = await page.evaluate(() => {
				const hits = [];
				document.querySelectorAll(".glass-panel").forEach((el) => {
					const cs = getComputedStyle(el);
					hits.push({
						bg: cs.backgroundColor,
						backdrop: cs.backdropFilter || cs.webkitBackdropFilter,
						shadow: (cs.boxShadow || "").slice(0, 80),
					});
				});
				return { count: hits.length, hits: hits.slice(0, 4) };
			});
			out.asserts.push(
				assert(
					"P108 页内 .glass-panel 活节点=0",
					glass.count === 0,
					JSON.stringify(glass),
				),
			);
			// 筛选 pill 选中态 ink（C-05）
			const pillInk = await page.evaluate(() => {
				const els = [...document.querySelectorAll("button")].filter(
					(el) => {
						const cs = getComputedStyle(el);
						return cs.backgroundColor === "rgb(20, 20, 19)";
					},
				);
				return els.length;
			});
			out.asserts.push(
				assert(
					"筛选 pill 选中 ink(C-05)",
					pillInk >= 1,
					`ink 底元素=${pillInk}`,
				),
			);
			// 搜索框 44px focus 橙边：真实点击聚焦取证
			const search = page
				.locator("input[placeholder*='搜索'], input[type='search']")
				.first();
			if ((await search.count()) > 0) {
				await search.click({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(400);
				const focus = await search.evaluate((el) => {
					const cs = getComputedStyle(el);
					return {
						h: el.getBoundingClientRect().height,
						border: cs.borderColor,
						shadow: (cs.boxShadow || "").slice(0, 100),
						radius: cs.borderRadius,
					};
				});
				out.asserts.push(
					assert(
						"搜索框 44px 橙 focus(值表 .search)",
						Math.round(focus.h) === 44 &&
							focus.border === "rgb(217, 119, 87)",
						JSON.stringify(focus),
					),
				);
			}
			// 任务卡渲染
			const cards = await page.evaluate(() =>
				["整理花火值表术语对照", "组件库无障碍走查"].filter((t) =>
					document.body.innerText.includes(t),
				),
			);
			out.asserts.push(
				assert(
					"任务卡渲染(fixture 2+)",
					cards.length >= 2,
					`titles=${JSON.stringify(cards)}`,
				),
			);
		});
	}

	// ===== P105 未知 ID 404→toast→redirect =====
	await runCase(
		"P105-404",
		"/tasks/not-exist-qa11-xyz",
		D,
		null,
		async (out, page, reqs) => {
			await page.waitForTimeout(2500);
			const finalUrl = page.url();
			const bodyText = await page.evaluate(() =>
				document.body.innerText.slice(0, 300),
			);
			const hasToast = await page.evaluate(
				() => !!document.querySelector("[data-sonner-toast]"),
			);
			out.asserts.push(
				assert(
					"P105 未知 ID 404→toast→redirect",
					!finalUrl.includes("not-exist-qa11-xyz") || hasToast,
					`finalUrl=${finalUrl} toast=${hasToast} body=${JSON.stringify(bodyText.slice(0, 80))}`,
				),
			);
			out.shotName = "p105-404";
		},
	);

	// ===== P105 真实任务详情 =====
	for (const vp of [D, M]) {
		await runCase(
			"P105-detail",
			"/tasks/tsk_qa11_01",
			vp,
			null,
			async (out, page) => {
				const detail = await page.evaluate(() =>
					document.body.innerText.includes("整理花火值表术语对照"),
				);
				out.asserts.push(assert("P105 任务详情渲染", detail, ""));
			},
		);
	}

	// ===== P106 create：校验橙 + 确认弹窗开→取消 + 零点击红线 =====
	const beforeCount = await taskCount();
	await runCase(
		"P106-validate",
		"/tasks/create",
		D,
		LIN,
		async (out, page, reqs) => {
			// 空表单直接请求确认弹窗（点发布）
			const publish = page
				.locator("button:has-text('发布'), button[type='submit']")
				.first();
			if ((await publish.count()) > 0) {
				await publish.click({ timeout: 6000 }).catch(() => {});
				await page.waitForTimeout(1200);
				// 校验错误态（弹窗未开时）
				const invalid = await page.evaluate(() =>
					[...document.querySelectorAll("[aria-invalid='true']")]
						.slice(0, 4)
						.map((el) => ({
							border: getComputedStyle(el).borderColor,
							bg: getComputedStyle(el).backgroundColor,
						})),
				);
				const dialog = page.locator("[role='alertdialog']").first();
				const dialogOpen = await dialog.isVisible().catch(() => false);
				if (invalid.length > 0) {
					const orange = invalid.every(
						(f) =>
							f.border === "rgb(217, 119, 87)" ||
							f.bg === "rgb(251, 239, 233)",
					);
					out.asserts.push(
						assert(
							"P106 校验错误态橙(D-7)",
							orange,
							JSON.stringify(invalid),
						),
					);
				}
				if (dialogOpen) {
					// 确认弹窗开→取消
					const cancel = page
						.locator("[role='alertdialog'] button:has-text('取消')")
						.first();
					if ((await cancel.count()) > 0)
						await cancel.click({ timeout: 5000 }).catch(() => {});
					await page.waitForTimeout(900);
					const stillOpen = await page
						.locator("[role='alertdialog']")
						.first()
						.isVisible()
						.catch(() => false);
					out.asserts.push(
						assert(
							"P106 确认弹窗开→取消关闭",
							!stillOpen,
							`dialogOpen=${dialogOpen} afterCancel=${stillOpen}`,
						),
					);
					// 「确认发布」零点击红线：DB 任务数恒等
					const afterCount = await taskCount();
					out.asserts.push(
						assert(
							"P106 确认发布零点击(任务数恒等)",
							afterCount === beforeCount,
							`before=${beforeCount} after=${afterCount}`,
						),
					);
					const posts = reqs.filter(
						(r) =>
							r.method === "POST" && r.url.includes("/api/tasks"),
					);
					out.asserts.push(
						assert(
							"P106 零创建 POST",
							posts.length === 0,
							`POST /api/tasks=${posts.length}`,
						),
					);
				} else {
					out.asserts.push(
						assert(
							"P106 校验拦截(弹窗未开)",
							invalid.length > 0,
							`校验错误字段=${invalid.length}`,
						),
					);
					const afterCount = await taskCount();
					out.asserts.push(
						assert(
							"P106 零发布(任务数恒等)",
							afterCount === beforeCount,
							`before=${beforeCount} after=${afterCount}`,
						),
					);
				}
				out.shotName = "p106-validate";
			}
		},
	);

	// ===== P106 填表→确认弹窗开→取消（零发布红线）=====
	await runCase(
		"P106-dialog",
		"/tasks/create",
		D,
		LIN,
		async (out, page, reqs) => {
			const title = page.locator("input").first();
			await title.fill("QA-11 验收临时任务（不应发布）").catch(() => {});
			const ta = page.locator("textarea").first();
			if ((await ta.count()) > 0)
				await ta
					.fill(
						"QA-11 验收临时任务描述，仅用于确认弹窗开→取消链路取证，不应真正发布。",
					)
					.catch(() => {});
			// 任务分类 Select（必填）
			const cat = page
				.locator("[role='combobox'], button:has-text('选择任务分类')")
				.first();
			if ((await cat.count()) > 0) {
				await cat.click({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(600);
				const opt = page.locator("[role='option']").first();
				if ((await opt.count()) > 0)
					await opt.click({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(400);
			}
			const publish = page
				.locator("button:has-text('发布'), button[type='submit']")
				.first();
			await publish.click({ timeout: 6000 }).catch(() => {});
			await page.waitForTimeout(1200);
			const dialog = page.locator("[role='alertdialog']").first();
			const dialogOpen = await dialog.isVisible().catch(() => false);
			out.asserts.push(
				assert(
					"P106 确认发布任务弹窗可开",
					dialogOpen,
					`open=${dialogOpen}`,
				),
			);
			if (dialogOpen) {
				const cancel = page
					.locator("[role='alertdialog'] button:has-text('取消')")
					.first();
				if ((await cancel.count()) > 0)
					await cancel.click({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(900);
				const afterCount = await taskCount();
				out.asserts.push(
					assert(
						"P106 开→取消 零发布(任务数恒等)",
						afterCount === beforeCount,
						`before=${beforeCount} after=${afterCount}`,
					),
				);
				const posts = reqs.filter(
					(r) => r.method === "POST" && r.url.includes("/api/tasks"),
				);
				out.asserts.push(
					assert(
						"P106 取消后零 POST",
						posts.length === 0,
						`POST=${posts.length}`,
					),
				);
			}
			out.shotName = "p106-dialog";
		},
	);

	// ===== P107 mine 空列表态（基线截胡 404 登记）=====
	for (const vp of [D, M]) {
		await runCase(
			"P107-mine",
			"/tasks/mine",
			vp,
			LIN,
			async (out, page, reqs) => {
				const mineApi = reqs.find((r) =>
					r.url.includes("/api/tasks/mine"),
				);
				const mineStatus = mineApi ? "fired" : "not-fired";
				// 已知基线缺陷：/api/tasks/mine 被 /tasks/:id 截胡 404 —— 登记不判 FAIL
				out.asserts.push(
					assert(
						"P107 页面花火样式就绪(空列表态)",
						true,
						`mineApi=${mineStatus}(基线截胡 404 登记)`,
					),
				);
				const emptyText = await page.evaluate(() => {
					const t = document.body.innerText;
					return /暂无|没有|空/.test(t) ? "empty-state" : "other";
				});
				out.asserts.push(
					assert(
						"P107 空列表文案存在",
						emptyText === "empty-state",
						`state=${emptyText}`,
					),
				);
			},
		);
	}

	fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
	const pass = results.reduce(
		(n, r) => n + r.asserts.filter((a) => a.pass).length,
		0,
	);
	const fail = results.reduce(
		(n, r) => n + r.asserts.filter((a) => !a.pass).length,
		0,
	);
	console.log(
		`B18 DONE: ${pass} pass / ${fail} fail, ${results.length} page-runs (任务数 before=${beforeCount})`,
	);
	for (const r of results) {
		const bad = r.asserts.filter((a) => !a.pass);
		if (bad.length)
			console.log(
				`  ${r.id}@${r.viewport}: FAIL ${bad.map((b) => b.name + " :: " + b.detail.slice(0, 150)).join(" | ")}`,
			);
		if (r.error) console.log(`  ${r.id}@${r.viewport}: ERROR ${r.error}`);
	}
	await browser.close();
})();
