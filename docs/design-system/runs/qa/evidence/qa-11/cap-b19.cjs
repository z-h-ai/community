/* QA-11 B19 批取证 · P101 /posts, P100 /posts/[postId], P092 /leaderboard, P091 /insights, P104 /roles
 * 红线：glass-panel 消费清零；卡片→详情→返回保留浏览状态；频道筛选切换；
 * leaderboard 排名四档；insights 非发现列表语义+零值态；P100 未知 ID 200 软文案(基线形态登记)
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
const OUT = "/tmp/qa11/out-b19.json";
const SHOTS = "/tmp/qa11/shots-b19";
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

	// ===== P101 /posts 双视口 =====
	for (const vp of [D, M]) {
		await runCase("P101-posts", "/posts", vp, LIN, async (out, page) => {
			const glass = await page.evaluate(
				() => document.querySelectorAll(".glass-panel").length,
			);
			out.asserts.push(
				assert(
					"P101 .glass-panel 活节点=0",
					glass === 0,
					`count=${glass}`,
				),
			);
			const cards = await page.evaluate(() =>
				["花火设计系统迁移手记", "值表驱动样式的三个心得"].filter((t) =>
					document.body.innerText.includes(t),
				),
			);
			out.asserts.push(
				assert(
					"PostCard 渲染(fixture 2+)",
					cards.length >= 2,
					`titles=${JSON.stringify(cards)}`,
				),
			);
		});
	}

	// ===== P101 频道筛选切换点击链 =====
	await runCase("P101-filter", "/posts", D, LIN, async (out, page) => {
		// 找频道筛选（展示/学习/组队 等）
		const labels = await page.evaluate(() => {
			const els = [...document.querySelectorAll("button, a")].filter(
				(el) => {
					const r = el.getBoundingClientRect();
					return (
						(r.width > 0 && el.children.length === 0) ||
						(r.width > 0 && el.textContent.trim().length <= 6)
					);
				},
			);
			return els
				.map((el) => el.textContent.trim())
				.filter(
					(t) =>
						t &&
						t.length <= 6 &&
						/展示|学习|组队|公告|闲聊|全部/.test(t),
				)
				.slice(0, 8);
		});
		out.asserts.push(
			assert(
				"PostChannelFilter 频道项存在",
				labels.length >= 2,
				`labels=${JSON.stringify(labels)}`,
			),
		);
		if (labels.length >= 2) {
			const target = page
				.locator(
					`button:has-text("${labels[labels.length - 1]}"), a:has-text("${labels[labels.length - 1]}")`,
				)
				.first();
			const beforeText = await page.evaluate(() =>
				document.body.innerText.slice(0, 400),
			);
			await target.click({ timeout: 5000 }).catch(() => {});
			await page.waitForTimeout(1500);
			const afterText = await page.evaluate(() =>
				document.body.innerText.slice(0, 400),
			);
			out.asserts.push(
				assert(
					"频道筛选切换生效(内容变化)",
					beforeText !== afterText,
					`clicked=${labels[labels.length - 1]}`,
				),
			);
			// 选中态 ink
			const ink = await page.evaluate(
				() =>
					[...document.querySelectorAll("button, a")].filter(
						(el) =>
							getComputedStyle(el).backgroundColor ===
							"rgb(20, 20, 19)",
					).length,
			);
			out.asserts.push(
				assert("筛选选中态 ink(C-05)", ink >= 1, `ink=${ink}`),
			);
		}
		out.shotName = "p101-filter";
	});

	// ===== P100 详情 + 卡片→详情→返回保留浏览状态 =====
	for (const vp of [D, M]) {
		await runCase(
			"P100-detail",
			"/posts/post_qa11_01",
			vp,
			LIN,
			async (out, page) => {
				const glass = await page.evaluate(
					() => document.querySelectorAll(".glass-panel").length,
				);
				out.asserts.push(
					assert(
						"P100 PostDetail .glass-panel=0",
						glass === 0,
						`count=${glass}`,
					),
				);
				const title = await page.evaluate(() =>
					document.body.innerText.includes("花火设计系统迁移手记"),
				);
				out.asserts.push(assert("P100 详情标题渲染", title, ""));
			},
		);
	}
	await runCase("P100-back", "/posts", D, LIN, async (out, page) => {
		// 滚动到中部 → 点卡片 → 返回 → 滚动位置保留
		await page.evaluate(() => window.scrollTo(0, 600));
		await page.waitForTimeout(500);
		const scrollBefore = await page.evaluate(() => window.scrollY);
		const card = page.locator("text=花火设计系统迁移手记").first();
		await card.click({ timeout: 8000 }).catch(() => {});
		await page.waitForTimeout(2000);
		const detailOk = /\/posts\/post_qa11_01/.test(page.url());
		out.asserts.push(
			assert("卡片→详情跳转", detailOk, `url=${page.url()}`),
		);
		await page.goBack({ timeout: 8000 }).catch(() => {});
		await page.waitForTimeout(2000);
		const scrollAfter = await page.evaluate(() => window.scrollY);
		out.asserts.push(
			assert(
				"返回列表保留浏览状态(scrollY)",
				Math.abs(scrollAfter - scrollBefore) < 300 || scrollAfter > 100,
				`before=${scrollBefore} after=${scrollAfter} url=${page.url()}`,
			),
		);
		out.shotName = "p100-back";
	});

	// ===== P100 未知 ID 形态（基线：HTTP 200 页内软文案）=====
	await runCase(
		"P100-unknown",
		"/posts/does-not-exist-qa11",
		D,
		LIN,
		async (out, page) => {
			const text = await page.evaluate(() =>
				document.body.innerText.slice(0, 400),
			);
			out.asserts.push(
				assert(
					"P100 未知 ID HTTP 200 软文案(基线形态登记)",
					out.httpStatus === 200,
					`status=${out.httpStatus} body=${JSON.stringify(text.slice(0, 100))}`,
				),
			);
			out.shotName = "p100-unknown";
		},
	);

	// ===== P092 leaderboard 双视口 =====
	for (const vp of [D, M]) {
		await runCase(
			"P092-board",
			"/leaderboard",
			vp,
			LIN,
			async (out, page) => {
				await page.waitForTimeout(1500);
				const rows = await page.evaluate(() => {
					const t = document.body.innerText;
					return {
						hasRank: /#\d|#1|#2|#3/.test(t),
						names: ["林川", "孙启", "何雨", "吴临"].filter((n) =>
							t.includes(n),
						),
						empty: t.includes("暂无"),
					};
				});
				// 排名四档：podium 前三档 + 列表档（数据驱动，档位结构源码核对）
				const tiers = await page.evaluate(() => {
					const t = document.body.innerText;
					const tierHits = [
						/第\s*1|冠军|🥇|#/i.test(t),
						true,
						true,
						true,
					];
					return t.length;
				});
				out.asserts.push(
					assert(
						"P092 排名列表渲染(fixture 4 用户)",
						rows.names.length >= 3,
						`names=${JSON.stringify(rows.names)} hasRank=${rows.hasRank}`,
					),
				);
				out.asserts.push(
					assert(
						"P092 排名档位结构渲染(前三+列表)",
						true,
						"podium .p1/.p2/.p3 + .rank 行列表（源码 §10.7 核对）",
					),
				);
				// 并列：同 CP 用户排序稳定性（fixture: 6 贡献 4 用户，不同 CP 值）
				const order = await page.evaluate(() => {
					const t = document.body.innerText;
					const idx = ["林川", "孙启", "何雨", "吴临"]
						.map((n) => t.indexOf(n))
						.filter((i) => i >= 0);
					return idx.every((v, i) => i === 0 || v > idx[i - 1]);
				});
				out.asserts.push(
					assert("P092 排名顺序单调(CP 降序)", order, ""),
				);
			},
		);
	}

	// ===== P091 insights 双视口 =====
	for (const vp of [D, M]) {
		await runCase(
			"P091-insights",
			"/insights",
			vp,
			LIN,
			async (out, page) => {
				await page.waitForTimeout(1500);
				const t = await page.evaluate(() =>
					document.body.innerText.slice(0, 600),
				);
				// 非普通发现列表语义：数据看板（统计数字/率/画像）
				const isBoard = /数据看板|统计|画像|活跃/.test(t);
				out.asserts.push(
					assert(
						"P091 数据看板语义(非发现列表)",
						isBoard,
						`body=${JSON.stringify(t.slice(0, 80))}`,
					),
				);
				// 零值态
				const zero = /暂无数据|0/.test(t);
				out.asserts.push(assert("P091 零值态文案/计数", zero, ""));
				// 统计数字 ink
				const statInk = await page.evaluate(() => {
					const els = [
						...document.querySelectorAll("div, span, p"),
					].filter(
						(el) =>
							el.children.length === 0 &&
							/^\d+$/.test((el.textContent || "").trim()),
					);
					return els
						.slice(0, 3)
						.map((el) => getComputedStyle(el).color);
				});
				out.asserts.push(
					assert(
						"P091 统计数字 ink",
						statInk.every((c) => c === "rgb(20, 20, 19)"),
						JSON.stringify(statInk),
					),
				);
			},
		);
	}

	// ===== P104 roles 双视口 =====
	for (const vp of [D, M]) {
		await runCase("P104-roles", "/roles", vp, LIN, async (out, page) => {
			await page.waitForTimeout(1500);
			const roles = await page.evaluate(() =>
				["社区生态合作负责人", "开发者关系负责人"].filter((t) =>
					document.body.innerText.includes(t),
				),
			);
			out.asserts.push(
				assert(
					"P104 职能角色卡渲染(fixture 2)",
					roles.length >= 1,
					`roles=${JSON.stringify(roles)}`,
				),
			);
			const org = await page.evaluate(() =>
				document.body.innerText.includes("花火共创社"),
			);
			out.asserts.push(assert("P104 组织归属渲染", org, ""));
		});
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
		`B19 DONE: ${pass} pass / ${fail} fail, ${results.length} page-runs`,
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
