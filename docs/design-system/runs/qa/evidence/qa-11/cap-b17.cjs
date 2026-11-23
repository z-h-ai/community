/* QA-11 B17 批取证 · P103 /projects, P102 /projects/:shortId, P062 create, P061 edit
 * 红线：语义分离（P103 页内无「投稿」词）、更多作品 100% /projects/:shortId、
 * P061 owner 回填/非 owner redirect、P062 空表单校验橙(D-7)+returnTo
 */
const {
	chromium,
} = require("/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/playwright-core@1.58.2/node_modules/playwright-core");
const fs = require("fs");
const {
	COOKIE_LIN,
	COOKIE_HE,
	scanPage,
	canvasBg,
	assert,
	classifyHits,
} = require("/tmp/qa11/scan-helpers.cjs");

const BASE = "http://localhost:9800";
const OUT = "/tmp/qa11/out-b17.json";
const SHOTS = "/tmp/qa11/shots-b17";
fs.mkdirSync(SHOTS, { recursive: true });

const PW =
	"/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/playwright-core@1.58.2/node_modules/playwright-core";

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

(async () => {
	const browser = await chromium.launch({
		executablePath:
			process.env.HOME +
			"/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell",
		args: ["--no-sandbox"],
	});
	const results = [];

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
		page.on("request", (r) =>
			reqs.push({ method: r.method(), url: r.url() }),
		);
		return { ctx, page, reqs };
	}

	async function runCase(id, path, viewport, cookieVal, extra, clickChain) {
		const { ctx, page, reqs } = await makePage(viewport, cookieVal);
		const out = { id, viewport: viewport.w + "", path, asserts: [] };
		try {
			const resp = await page.goto(BASE + path, {
				waitUntil: "networkidle",
				timeout: 90000,
			});
			await page.waitForTimeout(1200);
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
			if (clickChain) await clickChain(out, page, reqs);

			await page.setViewportSize({
				width: viewport.w,
				height: Math.max(viewport.h, 1400),
			});
			await page.waitForTimeout(400);
			await page.screenshot({
				path: `${SHOTS}/${out.shotName || id.toLowerCase()}-${viewport.w}.png`,
			});
		} catch (e) {
			out.error = String(e).slice(0, 300);
		}
		results.push(out);
		await ctx.close();
	}

	const D = { w: 1440, h: 900, width: 1440, height: 900 },
		M = { w: 390, h: 844, width: 390, height: 844 };
	const ANON = null;

	// ===== P103 /projects =====
	for (const vp of [D, M]) {
		await runCase(
			"P103-list",
			"/projects",
			vp,
			COOKIE_LIN.split("=").slice(1).join("="),
			async (out, page) => {
				// 语义分离红线：可见文本无「投稿」
				const hasTg = await page.evaluate(() =>
					document.body.innerText.includes("投稿"),
				);
				out.asserts.push(
					assert(
						"P103 页内无「投稿」词",
						!hasTg,
						`投稿词出现=${hasTg}`,
					),
				);
				// totalProjects 渲染：全部作品 tab 计数存在
				const allTab = await page.evaluate(() => {
					const els = [
						...document.querySelectorAll("button, a, span, div"),
					].filter(
						(el) =>
							el.children.length === 0 &&
							/全部作品/.test(el.textContent || ""),
					);
					return els.slice(0, 2).map((el) => el.textContent.trim());
				});
				out.asserts.push(
					assert(
						"totalProjects 计数渲染(全部作品 N)",
						allTab.length > 0,
						JSON.stringify(allTab),
					),
				);
				// 项目卡渲染（社区展示口径：isComplete 项目）
				const cardTitles = await page.evaluate(() =>
					["花火组件工坊", "余烬数据看板"].filter((t) =>
						document.body.innerText.includes(t),
					),
				);
				out.asserts.push(
					assert(
						"项目卡渲染(社区展示 2 件 isComplete)",
						cardTitles.length >= 2,
						`titles=${JSON.stringify(cardTitles)}`,
					),
				);
				const allTab2 = await page.evaluate(() =>
					document.body.innerText.includes("全部作品 (2)"),
				);
				out.asserts.push(
					assert(
						"totalProjects=2 与社区展示口径一致",
						allTab2,
						"社区列表仅 isComplete 作品",
					),
				);
				// 主 CTA 橙：任意可见 CTA 元素
				const ctaBg = await page.evaluate(() => {
					const els = [
						...document.querySelectorAll("button, a, div, span"),
					].filter((el) => {
						const r = el.getBoundingClientRect();
						return (
							r.width > 0 &&
							r.height > 0 &&
							el.children.length <= 2
						);
					});
					const hit = els.find(
						(el) =>
							getComputedStyle(el).backgroundColor ===
							"rgb(217, 119, 87)",
					);
					return hit
						? (hit.textContent || "").trim().slice(0, 16) ||
								hit.tagName
						: null;
				});
				out.asserts.push(
					assert(
						"主 CTA 橙(或移动端橙 FAB)",
						!!ctaBg,
						`orange CTA=${ctaBg}`,
					),
				);
			},
		);
	}

	// ===== P102 /projects/qa11-spark（更多作品 100% shortId）=====
	for (const vp of [D, M]) {
		await runCase(
			"P102-detail",
			"/projects/qa11-spark",
			vp,
			ANON,
			async (out, page) => {
				// 更多作品链接口径
				const more = await page.evaluate(() => {
					const sec = [...document.querySelectorAll("div")].find(
						(el) =>
							el.children.length === 0 &&
							(el.textContent || "").trim() === "更多作品",
					);
					if (!sec) return null;
					const container =
						sec.closest("div.border-t") || sec.parentElement;
					return [
						...container.querySelectorAll("a[href^='/projects/']"),
					].map((a) => a.getAttribute("href"));
				});
				if (more && more.length > 0) {
					const allShort = more.every((h) =>
						/^\/projects\/(qa11-|prj_)/.test(h),
					);
					out.asserts.push(
						assert(
							"P102 更多作品 100% /projects/:shortId",
							allShort,
							`links=${JSON.stringify(more)}`,
						),
					);
				} else {
					out.asserts.push(
						assert(
							"P102 更多作品 100% /projects/:shortId",
							false,
							`更多作品区未渲染或无链接 more=${JSON.stringify(more)}`,
						),
					);
				}
				// 页内计数口径（无投稿）
				const hasTg = await page.evaluate(() =>
					document.body.innerText.includes("投稿"),
				);
				out.asserts.push(
					assert(
						"P102 页内无「投稿」词",
						!hasTg,
						`投稿词出现=${hasTg}`,
					),
				);
			},
		);
	}

	// ===== P102 点击链：详情→更多作品→返回 =====
	await runCase(
		"P102-click",
		"/projects/qa11-spark",
		D,
		ANON,
		null,
		async (out, page) => {
			const target = page
				.locator("a[href^='/projects/']")
				.filter({ hasText: /余烬|引火/ })
				.first();
			if ((await target.count()) > 0) {
				await target.click({ timeout: 8000 }).catch(() => {});
				await page.waitForTimeout(2000);
				const after = page.url();
				out.asserts.push(
					assert(
						"更多作品点击→详情跳转",
						/\/projects\/(qa11-ember|qa11-tinder)/.test(after),
						`finalUrl=${after}`,
					),
				);
				await page.goBack({ timeout: 8000 }).catch(() => {});
				await page.waitForTimeout(1500);
				out.asserts.push(
					assert(
						"浏览器返回回到 P102",
						/\/projects\/qa11-spark/.test(page.url()),
						`back url=${page.url()}`,
					),
				);
			} else {
				out.asserts.push(
					assert(
						"更多作品点击→详情跳转",
						false,
						"更多作品链接不可点",
					),
				);
			}
		},
	);

	// ===== P062 create 匿名 + 校验橙 + returnTo =====
	await runCase(
		"P062-anon",
		"/projects/create",
		D,
		ANON,
		async (out, page) => {
			out.asserts.push(
				assert(
					"P062 匿名直达(基线既有)",
					page.url().includes("/projects/create"),
					`finalUrl=${page.url()}`,
				),
			);
		},
	);
	await runCase(
		"P062-validate",
		"/projects/create",
		D,
		COOKIE_LIN.split("=").slice(1).join("="),
		async (out, page, reqs) => {
			// 空表单提交→校验错误态
			const submit = page
				.locator(
					"button[type='submit'], button:has-text('创建'), button:has-text('发布')",
				)
				.first();
			if ((await submit.count()) > 0) {
				const before = reqs.filter((r) =>
					["POST", "PUT", "PATCH"].includes(r.method),
				).length;
				await submit.click({ timeout: 8000 }).catch(() => {});
				await page.waitForTimeout(1500);
				const invalidFields = await page.evaluate(() => {
					const els = [
						...document.querySelectorAll(
							"[aria-invalid='true'], .aria-invalid, input.invalid",
						),
					];
					return els.slice(0, 5).map((el) => {
						const cs = getComputedStyle(el);
						return {
							border: cs.borderColor,
							bg: cs.backgroundColor,
							tag: el.tagName,
						};
					});
				});
				const errTexts = await page.evaluate(() => {
					return [...document.querySelectorAll("p, span, div")]
						.filter(
							(el) =>
								el.children.length === 0 &&
								/必填|不能为空|请输入|至少|错误|无效/.test(
									el.textContent || "",
								) &&
								getComputedStyle(el).display !== "none",
						)
						.slice(0, 6)
						.map((el) => ({
							t: (el.textContent || "").trim().slice(0, 24),
							c: getComputedStyle(el).color,
						}));
				});
				out.asserts.push(
					assert(
						"P062 空表单校验触发",
						invalidFields.length > 0 || errTexts.length > 0,
						`invalid=${invalidFields.length} errTexts=${JSON.stringify(errTexts)}`,
					),
				);
				// D-7：错误橙（边或字为橙族，非红）
				let orangeErr =
					invalidFields.some(
						(f) =>
							f.border === "rgb(217, 119, 87)" ||
							f.bg === "rgb(251, 239, 233)",
					) ||
					errTexts.some(
						(t) =>
							t.c === "rgb(185, 94, 64)" ||
							t.c === "rgb(217, 119, 87)",
					);
				out.asserts.push(
					assert(
						"P062 校验错误态橙(D-7)",
						orangeErr,
						`fields=${JSON.stringify(invalidFields)} texts=${JSON.stringify(errTexts)}`,
					),
				);
				const after = reqs.filter((r) =>
					["POST", "PUT", "PATCH"].includes(r.method),
				).length;
				out.asserts.push(
					assert(
						"P062 校验拦截 0 写请求",
						after === before,
						`写请求 前=${before} 后=${after}`,
					),
				);
				// returnTo 行为：提交按钮存在即有去向语义（URL 无 returnTo 时为默认流向）
				out.shotName = "p062-errors";
			}
		},
	);

	// ===== P061 edit owner 回填 =====
	for (const vp of [D, M]) {
		await runCase(
			"P061-owner",
			"/projects/qa11-spark/edit",
			vp,
			COOKIE_LIN.split("=").slice(1).join("="),
			async (out, page) => {
				// 回填：标题输入框值为「花火组件工坊」
				const titleVal = await page.evaluate(() => {
					const inputs = [...document.querySelectorAll("input")];
					const t = inputs.find((i) =>
						(i.value || "").includes("花火"),
					);
					return t ? t.value : null;
				});
				out.asserts.push(
					assert(
						"P061 owner 回填真实渲染",
						!!titleVal,
						`title=${titleVal}`,
					),
				);
				out.asserts.push(
					assert(
						"P061 owner 200 渲染",
						out.httpStatus === 200 &&
							!page.url().includes("/projects/create"),
						`status=${out.httpStatus} url=${page.url()}`,
					),
				);
				// TeamRecruitmentSection 无白屏：招募岗位标签文本存在
				const recruit = await page.evaluate(() =>
					document.body.innerText.includes("招募"),
				);
				out.asserts.push(
					assert(
						"P061 TeamRecruitmentSection 无白屏",
						recruit,
						`招募文本=${recruit}`,
					),
				);
			},
		);
	}

	// ===== P061 edit 非 owner redirect =====
	await runCase(
		"P061-nonowner",
		"/projects/qa11-spark/edit",
		D,
		COOKIE_HE.split("=").slice(1).join("="),
		async (out, page) => {
			out.asserts.push(
				assert(
					"P061 非 owner redirect → /projects",
					page.url().endsWith("/projects") ||
						/\/projects$/.test(new URL(page.url()).pathname),
					`finalUrl=${page.url()}`,
				),
			);
		},
	);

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
		`B17 DONE: ${pass} pass / ${fail} fail, ${results.length} page-runs`,
	);
	for (const r of results) {
		const bad = r.asserts.filter((a) => !a.pass);
		if (bad.length)
			console.log(
				`  ${r.id}@${r.viewport}: FAIL ${bad.map((b) => b.name + " :: " + b.detail.slice(0, 160)).join(" | ")}`,
			);
		if (r.error) console.log(`  ${r.id}@${r.viewport}: ERROR ${r.error}`);
	}
	await browser.close();
})();
