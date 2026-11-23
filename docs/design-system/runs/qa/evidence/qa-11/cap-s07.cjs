/* QA-11 S-07 回归浏览器级取证 v2
 * ① P095 apply（zheng 非成员表单态）：outline(glass-panel) 按钮 hover 边 --border-hover #D97757；
 *    开合态（地区 popover + CommandInput focus）；全页零靛蓝(白名单外)
 * ② /projects glass-panel 活节点取证 + hover 消费
 */
const {
	chromium,
} = require("/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/playwright-core@1.58.2/node_modules/playwright-core");
const fs = require("fs");
const {
	signToken,
	scanPage,
	canvasBg,
	assert,
	classifyHits,
} = require("/tmp/qa11/scan-helpers.cjs");

const BASE = "http://localhost:9800";
const OUT = "/tmp/qa11/out-s07.json";
const SHOTS = "/tmp/qa11/shots-s07";
fs.mkdirSync(SHOTS, { recursive: true });
const COOKIE_ZHENG = `better-auth.session_token=${signToken("qa11-session-token-zheng")}`;

async function fullScan(page) {
	const raw = await scanPage(page);
	const cls = classifyHits(raw);
	return {
		redCount: cls.redNew.length,
		indigoCount: cls.indigoNew.length,
		registeredIndigo: cls.indigoReg.length,
		red: cls.redNew,
		indigo: cls.indigoNew,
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
		if (cookieVal)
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
		return { ctx, page: await ctx.newPage() };
	}

	// ===== ① P095 apply =====
	{
		const { ctx, page } = await makePage(
			{ width: 1440, height: 900 },
			COOKIE_ZHENG.split("=").slice(1).join("="),
		);
		const out = {
			id: "P095-apply-form",
			viewport: "1440",
			path: "/orgs/qa11-huahuo/apply",
			asserts: [],
		};
		try {
			const resp = await page.goto(BASE + out.path, {
				waitUntil: "networkidle",
				timeout: 90000,
			});
			await page.waitForTimeout(1800);
			out.httpStatus = resp.status();
			const cv = await canvasBg(page);
			out.asserts.push(
				assert("画布 #FAFAF8 族", cv.ok, `body bg=${cv.bodyBg}`),
			);
			// outline 变体（glass-panel 活载体）hover：--border-hover 消费
			const glassBtn = page.locator("button.glass-panel").first();
			if ((await glassBtn.count()) > 0) {
				const before = await glassBtn.evaluate((el) => ({
					border: getComputedStyle(el).borderTopColor,
					shadow: (getComputedStyle(el).boxShadow || "").slice(0, 90),
					backdrop: getComputedStyle(el).backdropFilter,
				}));
				await glassBtn.hover({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(700);
				const after = await glassBtn.evaluate((el) => ({
					border: getComputedStyle(el).borderTopColor,
					shadow: (getComputedStyle(el).boxShadow || "").slice(0, 90),
					backdrop: getComputedStyle(el).backdropFilter,
				}));
				out.glassHover = { before, after };
				out.asserts.push(
					assert(
						"outline(glass-panel) hover 边=--border-hover #D97757",
						/217, 119, 87|lab\(/.test(after.border) &&
							after.border !== before.border,
						JSON.stringify({ before, after }),
					),
				);
				out.asserts.push(
					assert(
						"glass-panel 活载体零靛蓝(按钮系)",
						!/79, 70, 229/.test(JSON.stringify({ before, after })),
						"rest+hover 无靛蓝",
					),
				);
			}
			// 开合态：地区 popover（Command）
			const trigger = page
				.locator("button.glass-panel:has-text('地区')")
				.first();
			if ((await trigger.count()) > 0) {
				await trigger.click({ timeout: 5000 }).catch(() => {});
				await page.waitForTimeout(900);
				const pop = await page.evaluate(() => {
					const p = document.querySelector(
						"[role='listbox'], [cmdk-root], [role='dialog'], [data-radix-popper-content-wrapper]",
					);
					if (!p) return null;
					const cs = getComputedStyle(p);
					return {
						tag: p.tagName,
						border: cs.borderColor,
						bg: cs.backgroundColor,
						radius: cs.borderRadius,
					};
				});
				out.popoverOpen = pop;
				out.asserts.push(
					assert(
						"开合态 popover 渲染且零靛蓝",
						!!pop && !/79, 70, 229/.test(JSON.stringify(pop)),
						JSON.stringify(pop),
					),
				);
				// CommandInput focus
				const cmdInput = page.locator("[cmdk-input], input").first();
				if ((await cmdInput.count()) > 0) {
					await cmdInput.click({ timeout: 4000 }).catch(() => {});
					await page.waitForTimeout(400);
					const fc = await cmdInput.evaluate((el) => {
						const cs = getComputedStyle(el);
						let ring = "none";
						let cur = el;
						for (let i = 0; i < 4 && cur; i++) {
							const sh = getComputedStyle(cur).boxShadow;
							if (sh && sh !== "none") {
								ring = sh.slice(0, 100);
								break;
							}
							cur = cur.parentElement;
						}
						return { caret: cs.caretColor, ring };
					});
					out.cmdFocus = fc;
					out.asserts.push(
						assert(
							"开合态输入 focus 零靛蓝(caret/ring)",
							!/79, 70, 229/.test(JSON.stringify(fc)),
							JSON.stringify(fc),
						),
					);
				}
				await page.keyboard.press("Escape").catch(() => {});
			}
			// 主按钮 hover（已验证 bg 橙）
			const mainBtn = page
				.locator("button, a")
				.filter({ hasText: /申请|提交|发送/ })
				.first();
			if ((await mainBtn.count()) > 0) {
				await mainBtn.hover({ timeout: 4000 }).catch(() => {});
				await page.waitForTimeout(500);
				const mb = await mainBtn.evaluate(
					(el) => getComputedStyle(el).backgroundColor,
				);
				out.mainBtnHoverBg = mb;
				out.asserts.push(
					assert(
						"主按钮 hover 底=花火橙",
						mb === "rgb(217, 119, 87)" || mb === "rgb(185, 94, 64)",
						`bg=${mb}`,
					),
				);
			}
			const scan = await fullScan(page);
			out.scan = scan;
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
					`reg=${scan.registeredIndigo} new=${JSON.stringify(scan.indigo)}`,
				),
			);
			const glassCount = await page.evaluate(
				() => document.querySelectorAll(".glass-panel").length,
			);
			out.glassCount = glassCount;
			out.asserts.push(
				assert(
					"glass-panel 活载体=outline 按钮系(S-07 白名单)",
					glassCount > 0,
					`count=${glassCount}(button.tsx:18 outline 变体重定义消费)`,
				),
			);
			await page.setViewportSize({
				width: 1440,
				height: Math.max(900, 1400),
			});
			await page.waitForTimeout(400);
			await page.screenshot({ path: `${SHOTS}/p095-apply-1440.png` });
		} catch (e) {
			out.error = String(e).slice(0, 300);
		}
		results.push(out);
		await ctx.close();
	}

	// ===== ② /projects glass-panel 活节点取证 =====
	{
		const { ctx, page } = await makePage(
			{ width: 1440, height: 900 },
			null,
		);
		const out = {
			id: "S07-glass-projects",
			viewport: "1440",
			path: "/projects",
			asserts: [],
		};
		try {
			const resp = await page.goto(BASE + out.path, {
				waitUntil: "networkidle",
				timeout: 90000,
			});
			await page.waitForTimeout(1800);
			out.httpStatus = resp.status();
			const info = await page.evaluate(() => {
				return [...document.querySelectorAll(".glass-panel")].map(
					(el) => {
						const cs = getComputedStyle(el);
						return {
							tag: el.tagName,
							text: (el.textContent || "").trim().slice(0, 16),
							border: cs.borderColor,
							bg: cs.backgroundColor,
							shadow: (cs.boxShadow || "").slice(0, 90),
							backdrop: cs.backdropFilter,
						};
					},
				);
			});
			out.glassNodes = info;
			const anyIndigo = info.some((n) =>
				/79, 70, 229/.test(JSON.stringify(n)),
			);
			out.asserts.push(
				assert(
					"projects glass-panel 活节点 computed 零靛蓝",
					!anyIndigo,
					JSON.stringify(info),
				),
			);
			const scan = await fullScan(page);
			out.scan = scan;
			out.asserts.push(
				assert(
					"computed 零红/零靛蓝(白名单外)",
					scan.redCount === 0 && scan.indigoCount === 0,
					`red=${scan.redCount} new=${scan.indigoCount} reg=${scan.registeredIndigo}`,
				),
			);
			await page.setViewportSize({
				width: 1440,
				height: Math.max(900, 1400),
			});
			await page.waitForTimeout(400);
			await page.screenshot({
				path: `${SHOTS}/s07-glass-projects-1440.png`,
			});
		} catch (e) {
			out.error = String(e).slice(0, 300);
		}
		results.push(out);
		await ctx.close();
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
		`S-07 DONE: ${pass} pass / ${fail} fail, ${results.length} runs`,
	);
	for (const r of results) {
		for (const a of r.asserts)
			console.log(
				`  ${r.id} [${a.pass ? "PASS" : "FAIL"}] ${a.name} :: ${a.detail.slice(0, 260)}`,
			);
		if (r.error) console.log(`  ${r.id}: ERROR ${r.error}`);
	}
	await browser.close();
})();
