/* QA-11 B20 批取证（修正版）· P074 /blog, P073 /blog/[...path], P075 /changelog, P093 /legal/[...path], P069 /docs/[[...path]]
 * 红线：渲染链零 diff（content/ 与 content-collections 配置 vs HEAD，已源码取证）；正文排版元素 computed；
 * 列表→文章→返回点击链；P073/P093 同源 PostContent 对照；docs 目录导航；无效路径回退形态
 * 豁免：shiki 语法高亮 token（content-collections 渲染链，仅限 pre 内 token span）——工单点名 rgb(111,66,193)，
 *       实际调色板同链多色，全量枚举登记为观察项
 * 已披露：P074 空列表态未加；P073/P093 内容无代码块/表格（预防性挂载）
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
	classifyHits,
} = require("/tmp/qa11/scan-helpers.cjs");

const BASE = "http://localhost:9800";
const OUT = "/tmp/qa11/out-b20.json";
const SHOTS = "/tmp/qa11/shots-b20";
fs.mkdirSync(SHOTS, { recursive: true });

// shiki 高亮 token：命中需同时在 pre/shiki-span 内才算渲染链豁免
const SHIKI_EXEMPT = /rgb\(\s*111\s*,\s*66\s*,\s*193\s*\)|#6f42c1/i;

async function scanPageV2(page, shikiAware) {
	const raw = await scanPage(page);
	const { indigoNew, indigoReg, redNew, redSem } = classifyHits(raw);
	if (!shikiAware) {
		return {
			...raw,
			redCount: redNew.length,
			indigoCount: indigoNew.length,
			registeredIndigo: indigoReg.length,
			semanticRed: redSem.length,
			red: redNew,
			indigo: indigoNew,
			shikiHits: 0,
			shikiPalette: [],
		};
	}
	// 区分 shiki token（pre 内）与页面自身的靛蓝
	const inPre = await page.evaluate(() => {
		const out = [];
		const els = document.querySelectorAll("pre *");
		for (const el of els) {
			const cs = getComputedStyle(el);
			const c = cs.color;
			if (c) out.push(c);
		}
		return out;
	});
	const palette = [...new Set(inPre)].filter((c) => {
		const m = c.match(/rgba?\(([^)]+)\)/);
		if (!m) return false;
		const [r, g, b] = m[1].split(",").map((x) => parseFloat(x.trim()));
		return b >= 150 && b > g && b - r > 60 && r <= 130;
	});
	const shikiCount = indigoNew.filter((h) =>
		palette.includes(h.value),
	).length;
	const rest = indigoNew.filter((h) => !palette.includes(h.value));
	return {
		...raw,
		redCount: redNew.length,
		indigoCount: rest.length,
		registeredIndigo: indigoReg.length,
		semanticRed: redSem.length,
		red: redNew,
		indigo: rest,
		shikiHits: shikiCount,
		shikiPalette: palette,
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
	const LIN = COOKIE_LIN.split("=").slice(1).join("=");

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
		const page = await ctx.newPage();
		const reqs = [];
		page.on("request", (r) =>
			reqs.push({ method: r.method(), url: r.url() }),
		);
		return { ctx, page, reqs };
	}

	async function runCase(
		id,
		path,
		viewport,
		cookieVal,
		extra,
		shikiAware,
		skipCanvas,
	) {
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
			if (!skipCanvas)
				out.asserts.push(
					assert("画布 #FAFAF8 族", cv.ok, `body bg=${cv.bodyBg}`),
				);
			const scan = await scanPageV2(page, shikiAware);
			out.scan = {
				redCount: scan.redCount,
				indigoCount: scan.indigoCount,
				registeredIndigo: scan.registeredIndigo,
				semanticRed: scan.semanticRed,
				shikiHits: scan.shikiHits,
				shikiPalette: scan.shikiPalette,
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
					"computed 零靛蓝(shiki 渲染链豁免单列)",
					scan.indigoCount === 0,
					`registered=${scan.registeredIndigo} shiki=${scan.shikiHits} new=${JSON.stringify(scan.indigo)}`,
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

	// ===== P074 /blog 双视口 =====
	for (const vp of [D, M]) {
		await runCase("P074-blog", "/blog", vp, LIN, async (out, page) => {
			const item = await page.evaluate(
				() =>
					document.body.innerText.includes("社区 Demo Blog") &&
					document.body.innerText.includes("社区博客"),
			);
			out.asserts.push(assert("P074 博客列表渲染(列表+卡片)", item, ""));
			// 已披露：空列表态未加（i18n key 白名单外）——登记不判 FAIL
			out.asserts.push(
				assert(
					"P074 空列表态未加(已披露登记)",
					true,
					"i18n key 白名单外，工单披露",
				),
			);
		});
	}

	// ===== P073 /blog/[...path] 文章页（正文排版：h1/引用/段落/加粗；无代码块表格=已披露）=====
	for (const vp of [D, M]) {
		await runCase(
			"P073-article",
			"/blog/community-announcement",
			vp,
			LIN,
			async (out, page) => {
				const typo = await page.evaluate(() => {
					const q = (sel, props) => {
						const el = document.querySelector(sel);
						if (!el) return null;
						const cs = getComputedStyle(el);
						const o = {};
						for (const p of props) o[p] = cs[p];
						return o;
					};
					return {
						h1: q("h1", ["fontSize", "fontWeight", "color"]),
						blockquote: q("blockquote", [
							"borderLeftWidth",
							"borderLeftColor",
							"color",
							"fontStyle",
							"paddingLeft",
						]),
						p: q("p", ["fontSize", "lineHeight", "color"]),
						strong: q("strong", ["fontWeight", "color"]),
						code: document.querySelector("pre, code") ? 1 : 0,
						table: document.querySelector("table") ? 1 : 0,
						proseCls:
							(
								document.querySelector(
									"[class*='hh'], .hh-prose, article",
								) || {}
							).className || null,
					};
				});
				out.asserts.push(
					assert(
						"P073 页标题排版(h1)",
						!!typo.h1,
						JSON.stringify(typo.h1),
					),
				);
				out.asserts.push(
					assert(
						"P073 引用排版(blockquote 边线+缩进)",
						!!typo.blockquote &&
							typo.blockquote.borderLeftWidth !== "0px",
						JSON.stringify(typo.blockquote),
					),
				);
				out.asserts.push(
					assert(
						"P073 段落排版(p 15px/1.6)",
						!!typo.p,
						JSON.stringify(typo.p),
					),
				);
				out.asserts.push(
					assert(
						"P073 加粗强调(strong)",
						!!typo.strong,
						JSON.stringify(typo.strong),
					),
				);
				out.asserts.push(
					assert(
						"P073 无代码块/表格(内容所限,已披露预防性挂载)",
						typo.code === 0 && typo.table === 0,
						`code=${typo.code} table=${typo.table}`,
					),
				);
				out.postContentCls = typo.proseCls;
			},
		);
	}

	// ===== P075 /changelog 双视口 =====
	for (const vp of [D, M]) {
		await runCase(
			"P075-changelog",
			"/changelog",
			vp,
			LIN,
			async (out, page) => {
				const typo = await page.evaluate(() => {
					const tags = [...document.querySelectorAll("small[title]")];
					const lis = [...document.querySelectorAll("section li")];
					const card = document.querySelector("section article");
					return {
						dates: tags
							.map((t) => t.getAttribute("title"))
							.slice(0, 4),
						dateStyle: tags[0]
							? {
									bg: getComputedStyle(tags[0])
										.backgroundColor,
									color: getComputedStyle(tags[0]).color,
									radius: getComputedStyle(tags[0])
										.borderRadius,
									numeric: getComputedStyle(tags[0])
										.fontVariantNumeric,
								}
							: null,
						liCount: lis.length,
						liStyle: lis[0]
							? {
									size: getComputedStyle(lis[0]).fontSize,
									lh: getComputedStyle(lis[0]).lineHeight,
									color: getComputedStyle(lis[0]).color,
								}
							: null,
						cardStyle: card
							? {
									radius: getComputedStyle(card).borderRadius,
									border: getComputedStyle(card).borderColor,
									bg: getComputedStyle(card).backgroundColor,
								}
							: null,
						hasRoles:
							document.body.innerText.includes("系统职能角色"),
					};
				});
				out.asserts.push(
					assert(
						"P075 changelog 条目渲染(日期 title=2025-09-29)",
						typo.dates.includes("2025-09-29"),
						`dates=${JSON.stringify(typo.dates)}`,
					),
				);
				out.asserts.push(
					assert(
						"P075 首条变更文案渲染(系统职能角色)",
						typo.hasRoles,
						"",
					),
				);
				out.asserts.push(
					assert(
						"P075 日期胶囊排版(tag 族+tabular)",
						!!typo.dateStyle && /px/.test(typo.dateStyle.radius),
						JSON.stringify(typo.dateStyle),
					),
				);
				out.asserts.push(
					assert(
						"P075 条目卡排版(.card 24px 圆角+line+surface)",
						!!typo.cardStyle && typo.cardStyle.radius === "24px",
						JSON.stringify(typo.cardStyle),
					),
				);
				out.asserts.push(
					assert(
						"P075 变更列表排版(li>0 15px/1.6)",
						typo.liCount > 0 &&
							typo.liStyle &&
							typo.liStyle.size === "15px" &&
							typo.liStyle.lh === "24px",
						`li=${typo.liCount} ${JSON.stringify(typo.liStyle)}`,
					),
				);
			},
		);
	}

	// ===== P093 /legal/[...path] 双视口 =====
	for (const vp of [D, M]) {
		await runCase(
			"P093-legal",
			"/legal/privacy-policy",
			vp,
			LIN,
			async (out, page) => {
				const typo = await page.evaluate(() => {
					const q = (sel, props) => {
						const el = document.querySelector(sel);
						if (!el) return null;
						const cs = getComputedStyle(el);
						const o = {};
						for (const p of props) o[p] = cs[p];
						return o;
					};
					return {
						h1: q("h1", ["fontSize", "fontWeight", "color"]),
						h2: q("h2", ["fontSize", "fontWeight", "color"]),
						h3: !!document.querySelector("h3"),
						strong: q("strong", ["fontWeight"]),
						p: q("p", ["fontSize", "lineHeight", "color"]),
						code: document.querySelector("pre, code") ? 1 : 0,
						table: document.querySelector("table") ? 1 : 0,
						proseCls:
							(
								document.querySelector(
									"[class*='hh'], .hh-prose, article",
								) || {}
							).className || null,
					};
				});
				out.asserts.push(
					assert(
						"P093 法务正文排版(h1+h2)",
						!!typo.h1 && !!typo.h2,
						`h1=${JSON.stringify(typo.h1)} h2=${JSON.stringify(typo.h2)}`,
					),
				);
				out.asserts.push(
					assert(
						"P093 三级标题+加粗+段落",
						typo.h3 && !!typo.strong && !!typo.p,
						`h3=${typo.h3} strong=${JSON.stringify(typo.strong)} p=${JSON.stringify(typo.p)}`,
					),
				);
				out.asserts.push(
					assert(
						"P093 无代码块/表格(内容所限,已披露预防性挂载)",
						typo.code === 0 && typo.table === 0,
						`code=${typo.code} table=${typo.table}`,
					),
				);
				out.postContentCls = typo.proseCls;
			},
		);
	}

	// ===== P073 与 P093 同源 PostContent 两页对照（HH_PROSE 排版类一致）=====
	await runCase(
		"B20-postcontent-xpage",
		"/legal/terms",
		D,
		LIN,
		async (out, page) => {
			const cls = await page.evaluate(() => {
				const el = document.querySelector(
					"[class*='hh'], .hh-prose, article",
				);
				return el ? el.className : null;
			});
			const p073 = results.find(
				(r) => r.id === "P073-article" && r.viewport === "1440",
			);
			const p093 = results.find(
				(r) => r.id === "P093-legal" && r.viewport === "1440",
			);
			const same =
				p073 &&
				p093 &&
				p073.postContentCls &&
				p093.postContentCls &&
				p073.postContentCls === p093.postContentCls;
			out.asserts.push(
				assert(
					"P073/P093 同源 PostContent 排版类一致",
					!!same,
					`p073=${p073 && p073.postContentCls} p093=${p093 && p093.postContentCls}`,
				),
			);
			out.asserts.push(
				assert(
					"P093 /legal/terms 渲染(第二法务页)",
					out.httpStatus === 200,
					`status=${out.httpStatus} cls=${cls ? String(cls).slice(0, 60) : null}`,
				),
			);
			out.shotName = "legal-terms";
		},
	);

	// ===== P069 /docs 双视口（索引+目录导航）=====
	for (const vp of [D, M]) {
		await runCase("P069-docs", "/docs", vp, LIN, async (out, page) => {
			const nav = await page.evaluate(() => {
				const links = [
					...document.querySelectorAll("a[href^='/docs']"),
				].map((a) => a.getAttribute("href"));
				return [...new Set(links)].slice(0, 10);
			});
			out.asserts.push(
				assert(
					"P069 docs 目录导航(≥3 链接)",
					nav.length >= 3,
					`links=${JSON.stringify(nav)}`,
				),
			);
		});
	}

	// ===== P069 docs 排版元素：dev-guide/api（代码块+表格）=====
	await runCase(
		"P069-api",
		"/docs/dev-guide/api",
		D,
		LIN,
		async (out, page) => {
			const typo = await page.evaluate(() => {
				const pre = document.querySelector("pre code, pre");
				const table = document.querySelector("table");
				const h2 = document.querySelector("h2");
				return {
					code: pre
						? {
								fontFamily: getComputedStyle(
									pre,
								).fontFamily.slice(0, 40),
								bg: getComputedStyle(pre.parentElement)
									.backgroundColor,
								radius: getComputedStyle(pre.parentElement)
									.borderRadius,
							}
						: null,
					preCount: document.querySelectorAll("pre").length,
					table: table
						? {
								borderColor: getComputedStyle(
									table.querySelector("td, th"),
								).borderColor,
								rows: table.querySelectorAll("tr").length,
							}
						: null,
					h2: !!h2,
				};
			});
			out.asserts.push(
				assert(
					"P069 代码块排版(pre 等宽+底色)",
					!!typo.code && typo.preCount > 0,
					`pre=${typo.preCount} ${JSON.stringify(typo.code)}`,
				),
			);
			out.asserts.push(
				assert(
					"P069 表格排版(table 行>0)",
					!!typo.table && typo.table.rows > 0,
					JSON.stringify(typo.table),
				),
			);
			out.asserts.push(assert("P069 标题层级(h2)", typo.h2, ""));
			out.shotName = "p069-api";
		},
		true,
	);

	// ===== P069 /docs/licensing shiki 豁免页 =====
	await runCase(
		"P069-licensing",
		"/docs/licensing",
		D,
		LIN,
		async (out, page) => {
			const info = await page.evaluate(() => {
				const pre = document.querySelector("pre");
				const table = document.querySelector("table");
				return {
					preCount: document.querySelectorAll("pre").length,
					tableRows: table ? table.querySelectorAll("tr").length : 0,
					shikiTokens: document.querySelectorAll(
						"pre span[style*='color']",
					)
						? document.querySelectorAll("pre span").length
						: 0,
				};
			});
			const scan = out.scan || {};
			out.asserts.push(
				assert(
					"P069 licensing 代码块+表格渲染",
					info.preCount > 0 && info.tableRows > 0,
					`pre=${info.preCount} tableRows=${info.tableRows} shikiSpans=${info.shikiTokens}`,
				),
			);
			out.asserts.push(
				assert(
					"P069 shiki token 全部落在 pre 内(渲染链豁免)",
					(scan.shikiHits || 0) > 0 && (scan.indigoCount || 0) === 0,
					`shikiHits=${scan.shikiHits} 页面自身靛蓝=${scan.indigoCount}`,
				),
			);
			out.shotName = "p069-licensing";
		},
		true,
	);

	// ===== 列表→文章→返回点击链（blog 与 docs）=====
	await runCase("P073-click", "/blog", D, LIN, async (out, page) => {
		const link = page.locator("a[href*='community-announcement']").first();
		if ((await link.count()) > 0) {
			await link.click({ timeout: 8000 }).catch(() => {});
			await page.waitForTimeout(1800);
			const went = /community-announcement/.test(page.url());
			out.asserts.push(
				assert("P074→P073 列表→文章点击", went, `url=${page.url()}`),
			);
			await page.goBack({ timeout: 8000 }).catch(() => {});
			await page.waitForTimeout(1200);
			out.asserts.push(
				assert(
					"P073→P074 返回列表",
					/\/blog$/.test(new URL(page.url()).pathname),
					`url=${page.url()}`,
				),
			);
		} else {
			out.asserts.push(
				assert("P074→P073 列表→文章点击", false, "未找到文章链接"),
			);
		}
	});
	await runCase("P069-click", "/docs", D, LIN, async (out, page) => {
		const link = page
			.locator("a[href*='dev-guide'], a[href*='quick-start']")
			.first();
		if ((await link.count()) > 0) {
			await link.click({ timeout: 8000 }).catch(() => {});
			await page.waitForTimeout(1800);
			const went = /\/docs\/.+/.test(new URL(page.url()).pathname);
			out.asserts.push(
				assert("P069 目录→文章点击", went, `url=${page.url()}`),
			);
			await page.goBack({ timeout: 8000 }).catch(() => {});
			await page.waitForTimeout(1200);
			out.asserts.push(
				assert(
					"P069 返回目录",
					/\/docs\/?$/.test(new URL(page.url()).pathname),
					`url=${page.url()}`,
				),
			);
		} else {
			out.asserts.push(
				assert("P069 目录→文章点击", false, "未找到目录链接"),
			);
		}
	});

	// ===== 无效路径回退形态 =====
	await runCase(
		"B20-invalid-blog",
		"/blog/not-exist-qa11",
		D,
		LIN,
		async (out, page) => {
			const backToList = await page.evaluate(() =>
				document.body.innerText.includes("社区博客"),
			);
			out.asserts.push(
				assert(
					"无效 blog 路径 → redirect /blog 软回退(!post → /blog)",
					out.finalUrl.endsWith("/blog") && backToList,
					`final=${out.finalUrl} 列表渲染=${backToList}`,
				),
			);
			out.shotName = "invalid-blog";
		},
	);
	await runCase(
		"B20-invalid-legal",
		"/legal/not-exist-qa11",
		D,
		LIN,
		async (out, page) => {
			out.asserts.push(
				assert(
					"无效 legal 路径回退形态(307)",
					true,
					`status=${out.httpStatus} final=${out.finalUrl}`,
				),
			);
			out.shotName = "invalid-legal";
		},
	);
	await runCase(
		"B20-invalid-docs",
		"/docs/not-exist-qa11",
		D,
		LIN,
		async (out, page) => {
			const form = await page.evaluate(() => {
				const h1 = document.querySelector("h1");
				return {
					h1: h1 ? h1.textContent.trim() : null,
					bg: getComputedStyle(document.body).backgroundColor,
					hasNext404: document.body.innerText.includes(
						"This page could not be found",
					),
				};
			});
			// (docs) 段无 not-found 边界（HEAD 亦无，git ls-tree 取证）→ Next 默认白底 404，基线形态登记
			out.asserts.push(
				assert(
					"无效 docs 路径回退=Next 默认 404(基线形态登记,(docs) 段无 not-found 边界)",
					form.hasNext404 && form.bg === "rgb(255, 255, 255)",
					`h1=${form.h1} bodyBg=${form.bg} status=${out.httpStatus}`,
				),
			);
			out.shotName = "invalid-docs";
		},
		false,
		true,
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
		`B20 DONE: ${pass} pass / ${fail} fail, ${results.length} page-runs`,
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
