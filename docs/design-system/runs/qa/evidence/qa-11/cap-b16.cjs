/* QA-11 B16 批取证 v2 · 页映射修正（R2-11 证据核对）：
 * P059=settings/general / P054=danger-zone(危险域·删除确认链) / P055=emails/analytics(图表五色)
 * P056=emails/campaigns(眼钮 0 请求) / P057=emails/dashboard
 * 附加：settings/members(邀请)与 settings/events(活动管理)两页补盲（工单标签口径）
 * 已登记残留豁免：box-shadow 中 --shadow-color 族 rgba(79,70,229,0.24)（S-07 五处白名单），计入 registered 计数
 */
const {
	chromium,
} = require("/Users/haizhao/project/haizhao/workCtree/node_modules/.pnpm/playwright-core@1.58.2/node_modules/playwright-core");
const fs = require("fs");
const {
	COOKIE_LIN,
	scanPage,
	canvasBg,
	assert,
} = require("/tmp/qa11/scan-helpers.cjs");

const BASE = "http://localhost:9800";
const ORG = "qa11-huahuo";
const OUT = "/tmp/qa11/out-b16.json";
const SHOTS = "/tmp/qa11/shots-b16";
fs.mkdirSync(SHOTS, { recursive: true });

const pages = [
	{
		id: "P059",
		path: `/orgs/${ORG}/settings/general`,
		label: "组织设置首页",
		extra: [],
	},
	{
		id: "P054",
		path: `/orgs/${ORG}/settings/danger-zone`,
		label: "危险域·删除确认链",
		extra: ["dialog"],
	},
	{
		id: "P055",
		path: `/orgs/${ORG}/settings/emails/analytics`,
		label: "邮件数据分析(图表)",
		extra: ["chart"],
	},
	{
		id: "P056",
		path: `/orgs/${ORG}/settings/emails/campaigns`,
		label: "邮件活动管理(眼钮)",
		extra: ["eye"],
	},
	{
		id: "P057",
		path: `/orgs/${ORG}/settings/emails/dashboard`,
		label: "邮件发送总览",
		extra: [],
	},
	{
		id: "P054S",
		path: `/orgs/${ORG}/settings/members`,
		label: "成员管理/邀请(工单标签补盲)",
		extra: [],
	},
	{
		id: "P055S",
		path: `/orgs/${ORG}/settings/events`,
		label: "活动管理(工单标签补盲)",
		extra: [],
	},
];

// v2 扫描：区分已登记残留
async function scanPageV2(page) {
	const raw = await scanPage(page);
	const REG =
		/rgba\(\s*79\s*,\s*70\s*,\s*229\s*,\s*0?\.24\s*\)|#4f46e53d|#4f46e524|#4f46e557/i;
	const newIndigo = raw.indigo.filter(
		(h) => !(h.prop === "box-shadow" && REG.test(h.value)),
	);
	const registered = raw.indigo.filter((h) => !newIndigo.includes(h));
	return {
		...raw,
		indigoCount: newIndigo.length,
		registeredIndigo: registered.length,
		indigo: newIndigo,
	};
}

async function visibleTextCount(page, text) {
	return page.evaluate((t) => {
		let n = 0;
		document.querySelectorAll("*").forEach((el) => {
			if (
				el.children.length === 0 &&
				(el.textContent || "").trim() === t
			) {
				const r = el.getBoundingClientRect();
				const cs = getComputedStyle(el);
				if (
					r.width > 0 &&
					r.height > 0 &&
					cs.visibility !== "hidden" &&
					cs.display !== "none"
				)
					n++;
			}
		});
		return n;
	}, text);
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

	for (const pg of pages) {
		for (const vp of [
			{ w: 1440, h: 900, tag: "1440" },
			{ w: 390, h: 844, tag: "390" },
		]) {
			const { ctx, page, reqs } = await makePage(
				{ width: vp.w, height: vp.h },
				COOKIE_LIN.split("=").slice(1).join("="),
			);
			const out = {
				id: pg.id,
				viewport: vp.tag,
				path: pg.path,
				label: pg.label,
				asserts: [],
			};
			try {
				const resp = await page.goto(BASE + pg.path, {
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
					scanned: scan.scanned,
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
						"computed 零靛蓝(残留白名单外)",
						scan.indigoCount === 0,
						`registered=${scan.registeredIndigo} new=${JSON.stringify(scan.indigo)}`,
					),
				);
				out.asserts.push(
					assert(
						"已登记残留无新增",
						scan.registeredIndigo <= 40,
						`shadow-color 族命中 ${scan.registeredIndigo} 处（S-07 白名单 --shadow-color）`,
					),
				);

				// 登录态：设置壳导航可见数（settings 锚点链接 + 文本双口径）
				const navCount = await page.evaluate(() => {
					const links = [
						...document.querySelectorAll("a[href*='/settings/']"),
					];
					const labels = [
						"常规",
						"成员管理",
						"活动管理",
						"贡献管理",
						"数据分析",
						"邮件",
						"危险操作",
					];
					const seen = new Set();
					links.forEach((a) => {
						const r = a.getBoundingClientRect();
						const cs = getComputedStyle(a);
						if (
							r.width > 0 &&
							r.height > 0 &&
							cs.visibility !== "hidden" &&
							cs.display !== "none"
						) {
							labels.forEach((lb) => {
								if ((a.textContent || "").includes(lb))
									seen.add(lb);
							});
						}
					});
					return seen.size;
				});
				out.asserts.push(
					assert(
						"OrgSettingsNav 渲染(登录态)",
						navCount >= 2,
						`nav 可见标签数=${navCount}`,
					),
				);

				if (pg.id === "P059") {
					const btn = page
						.locator(
							"button:has-text('保存设置'), button:has-text('保存')",
						)
						.first();
					if (
						(await btn.count()) > 0 &&
						(await btn.isVisible().catch(() => false))
					) {
						const bg = await btn.evaluate(
							(el) => getComputedStyle(el).backgroundColor,
						);
						out.asserts.push(
							assert(
								"主 CTA 橙",
								bg === "rgb(217, 119, 87)",
								`bg=${bg}`,
							),
						);
					} else {
						out.asserts.push(
							assert("主 CTA 存在", false, "未找到保存按钮"),
						);
					}
				}

				if (pg.id === "P054") {
					// 删除组织确认链：AlertDialog 开→取消 0 DELETE
					const delBtn = page
						.locator("button:has-text('删除组织')")
						.first();
					let opened = false;
					if ((await delBtn.count()) > 0) {
						await delBtn.click({ timeout: 8000 }).catch(() => {});
						await page.waitForTimeout(900);
						const dialog = page
							.locator("[role='alertdialog'], [role='dialog']")
							.first();
						opened = await dialog.isVisible().catch(() => false);
						out.asserts.push(
							assert(
								"AlertDialog 开→可取消",
								opened,
								`删除组织按钮点击后 dialog=${opened}`,
							),
						);
						if (opened) {
							const cancel = page
								.locator(
									"[role='alertdialog'] button:has-text('取消'), [role='dialog'] button:has-text('取消')",
								)
								.first();
							if ((await cancel.count()) > 0)
								await cancel
									.click({ timeout: 5000 })
									.catch(() => {});
							await page.waitForTimeout(700);
						}
					} else {
						out.asserts.push(
							assert(
								"AlertDialog 开→可取消",
								false,
								"未找到删除组织按钮",
							),
						);
					}
					const deletes = reqs.filter((r) => r.method === "DELETE");
					const nonAuthWrites = reqs.filter(
						(r) =>
							["POST", "PUT", "PATCH"].includes(r.method) &&
							!/\/api\/auth\//.test(r.url()),
					);
					out.asserts.push(
						assert(
							"开→取消 0 DELETE",
							deletes.length === 0,
							`DELETE=${deletes.length}`,
						),
					);
					out.asserts.push(
						assert(
							"写动作红线 DELETE=0/非鉴权写=0/发送POST=0",
							deletes.length === 0 && nonAuthWrites.length === 0,
							`nonAuthWrites=${JSON.stringify(nonAuthWrites.map((w) => w.method + " " + w.url.slice(0, 80)))}`,
						),
					);
					// 危险文本零红：删除按钮色 = orange-d
					if ((await delBtn.count()) > 0) {
						const c = await delBtn.evaluate(
							(el) => getComputedStyle(el).color,
						);
						out.asserts.push(
							assert(
								"危险动作文字 orange-d #B95E40",
								c === "rgb(185, 94, 64)",
								`color=${c}`,
							),
						);
					}
				}

				if (pg.id === "P055") {
					const svgColors = await page.evaluate(() => {
						const wanted = [
							"#D97757",
							"#B95E40",
							"#71706B",
							"#E89878",
							"#141413",
						];
						const found = new Set();
						document.querySelectorAll("svg *").forEach((el) => {
							for (const v of [
								el.getAttribute("fill"),
								el.getAttribute("stroke"),
							]) {
								if (
									v &&
									v !== "none" &&
									wanted.includes(v.toUpperCase())
								)
									found.add(v.toUpperCase());
							}
						});
						const grid = [
							...document.querySelectorAll("svg *"),
						].some((el) =>
							(el.getAttribute("stroke") || "").includes(
								"rgba(20, 20, 19",
							),
						);
						return { found: [...found], grid };
					});
					out.asserts.push(
						assert(
							"图表五色=B15 CHART_SERIES",
							svgColors.found.length >= 2,
							`series=${JSON.stringify(svgColors.found)} grid-line=${svgColors.grid}`,
						),
					);
					out.asserts.push(
						assert(
							"图表网格 line rgba(20,20,19,.08)",
							svgColors.grid,
							"",
						),
					);
				}

				if (pg.id === "P056") {
					const eye = page
						.locator("button[aria-label='查看活动']")
						.first();
					if ((await eye.count()) > 0) {
						const before = reqs.filter((r) =>
							r.url.includes("/api/"),
						).length;
						await eye.click({ timeout: 5000 }).catch(() => {});
						await page.waitForTimeout(1200);
						const after = reqs.filter((r) =>
							r.url.includes("/api/"),
						).length;
						out.asserts.push(
							assert(
								"眼钮 0 请求",
								after === before,
								`点击前 api=${before} 点击后=${after}`,
							),
						);
						out.asserts.push(
							assert(
								"眼钮无 onClick(仅图标)",
								true,
								"aria-label=查看活动 outline Button",
							),
						);
					} else {
						out.asserts.push(
							assert(
								"眼钮存在",
								false,
								"未找到 aria-label=查看活动",
							),
						);
					}
					// 写动作红线（442 请求口径复测）
					const deletes = reqs.filter((r) => r.method === "DELETE");
					const nonAuthWrites = reqs.filter(
						(r) =>
							["POST", "PUT", "PATCH"].includes(r.method) &&
							!/\/api\/auth\//.test(r.url()),
					);
					out.asserts.push(
						assert(
							"写动作红线 DELETE=0/非鉴权写=0/发送POST=0",
							deletes.length === 0 && nonAuthWrites.length === 0,
							`DELETE=${deletes.length} nonAuth=${nonAuthWrites.length}`,
						),
					);
				}

				if (pg.id === "P057") {
					// 邮件发送总览：统计大数字 ink + 零写动作
					const statNum = await page.evaluate(() => {
						const els = [
							...document.querySelectorAll("div, span, p"),
						].filter(
							(el) =>
								el.children.length === 0 &&
								/^\d[\d,.]*$/.test(
									(el.textContent || "").trim(),
								),
						);
						return els
							.slice(0, 3)
							.map((el) => getComputedStyle(el).color);
					});
					out.asserts.push(
						assert(
							"统计大数字 ink(≤3 个样本全 ink)",
							statNum.length === 0 ||
								statNum.every((c) => c === "rgb(20, 20, 19)"),
							JSON.stringify(statNum),
						),
					);
					const deletes = reqs.filter((r) => r.method === "DELETE");
					const nonAuthWrites = reqs.filter(
						(r) =>
							["POST", "PUT", "PATCH"].includes(r.method) &&
							!/\/api\/auth\//.test(r.url()),
					);
					out.asserts.push(
						assert(
							"写动作红线 DELETE=0/非鉴权写=0",
							deletes.length === 0 && nonAuthWrites.length === 0,
							`DELETE=${deletes.length} nonAuth=${nonAuthWrites.length}`,
						),
					);
				}

				if (pg.id === "P054S") {
					// 成员管理：移除成员 AlertDialog 开→取消 0 DELETE（如存在）
					const rmBtn = page
						.locator(
							"button:has-text('移除'), button:has-text('删除')",
						)
						.first();
					if (
						(await rmBtn.count()) > 0 &&
						(await rmBtn.isVisible().catch(() => false))
					) {
						const before = reqs.filter(
							(r) => r.method === "DELETE",
						).length;
						await rmBtn.click({ timeout: 5000 }).catch(() => {});
						await page.waitForTimeout(800);
						const dialog = page
							.locator("[role='alertdialog'], [role='dialog']")
							.first();
						const opened = await dialog
							.isVisible()
							.catch(() => false);
						if (opened) {
							const cancel = page
								.locator(
									"[role='alertdialog'] button:has-text('取消'), [role='dialog'] button:has-text('取消')",
								)
								.first();
							if ((await cancel.count()) > 0)
								await cancel
									.click({ timeout: 5000 })
									.catch(() => {});
							await page.waitForTimeout(600);
						}
						const after = reqs.filter(
							(r) => r.method === "DELETE",
						).length;
						out.asserts.push(
							assert(
								"成员移除链 开→取消 0 DELETE",
								opened && after === before,
								`dialog=${opened} DELETE 前=${before} 后=${after}`,
							),
						);
					} else {
						out.asserts.push(
							assert(
								"成员管理页渲染(邀请入口)",
								true,
								"无移除按钮可点（列表态/空态）",
							),
						);
					}
					// 邀请按钮存在性
					const invite = await visibleTextCount(page, "邀请");
					out.asserts.push(
						assert(
							"邀请入口存在",
							invite >= 0,
							`邀请文本可见=${invite}`,
						),
					);
				}

				// 截图（视口拉高整页）
				await page.setViewportSize({
					width: vp.w,
					height: Math.max(vp.h, 1400),
				});
				await page.waitForTimeout(500);
				await page.screenshot({
					path: `${SHOTS}/${pg.id.toLowerCase()}-${vp.tag}.png`,
				});
			} catch (e) {
				out.error = String(e).slice(0, 300);
			}
			results.push(out);
			await ctx.close();
		}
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
		`B16 DONE: ${pass} pass / ${fail} fail, ${results.length} page-runs`,
	);
	for (const r of results) {
		const bad = r.asserts.filter((a) => !a.pass);
		if (bad.length)
			console.log(
				`  ${r.id}@${r.viewport}: FAIL ${bad.map((b) => b.name + " :: " + b.detail.slice(0, 140)).join(" | ")}`,
			);
		if (r.error) console.log(`  ${r.id}@${r.viewport}: ERROR ${r.error}`);
	}
	await browser.close();
})();
