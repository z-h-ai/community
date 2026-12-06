import { type Page, expect, test } from "@playwright/test";

/**
 * 生产环境公开页验收（无需登录）。
 * 每个用例收集 pageerror / console error：客户端渲染崩溃（含水合错误）即失败。
 * 注意水合错误在 hydration 执行时才抛出，所以等主体可见后再静置一段时间。
 *
 * 不用 networkidle：页面会加载腾讯云 RUM 的 SDK 并向国内上报端发请求，海外 runner
 * 访问它们偶尔很慢，网络长时间不「安静」会让 page.goto 超时（2026-12-06 实测 30s 超时）。
 * 同源的水合不依赖这些第三方请求，等 domcontentloaded + 主体可见 + 静置就够了。
 */

/**
 * 水合完成后的静置时间。延迟水合的内容块可能在页面加载完成后几秒才抛水合错误
 * （2026-12-06 线上实测到 3 秒后的 React #418），等太短会让门禁漏掉。
 */
const SETTLE_MS = 4000;

function collectPageErrors(page: Page) {
	const errors: string[] = [];
	page.on("pageerror", (error) =>
		errors.push(`pageerror: ${error.message.slice(0, 120)}`),
	);
	page.on("console", (message) => {
		if (message.type() !== "error") return;
		const text = message.text();
		// 良性噪音：资源 404 与客户端崩溃无关
		if (/Failed to load resource.*404/.test(text)) return;
		errors.push(`console.error: ${text.slice(0, 120)}`);
	});
	return errors;
}

/** 打开活动列表并等水合完成后，取第一个真实活动详情路径 */
async function firstEventDetailHref(
	page: Page,
	url = "/events",
): Promise<string> {
	await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
	try {
		await page.waitForFunction(
			() =>
				Array.from(
					document.querySelectorAll('a[href^="/events/"]'),
				).some((a) => {
					const href = a.getAttribute("href") || "";
					return (
						/^\/events\/[^/?]+$/.test(href) &&
						href !== "/events/series"
					);
				}),
			{ timeout: 20_000 },
		);
	} catch {
		return "";
	}
	return page.evaluate(() => {
		const links = Array.from(
			document.querySelectorAll('a[href^="/events/"]'),
		) as HTMLAnchorElement[];
		return (
			links
				.map((a) => a.getAttribute("href") || "")
				.find(
					(href) =>
						/^\/events\/[^/?]+$/.test(href) &&
						href !== "/events/series",
				) || ""
		);
	});
}

test("首页正常加载，无客户端崩溃", async ({ page }) => {
	const errors = collectPageErrors(page);
	await page.goto("/", { waitUntil: "domcontentloaded", timeout: 30_000 });
	await page.waitForTimeout(SETTLE_MS);
	await expect(page.locator("main").first()).toBeVisible();
	expect(errors, errors.join("\n")).toEqual([]);
});

test("活动列表正常加载，无客户端崩溃", async ({ page }) => {
	const errors = collectPageErrors(page);
	await page.goto("/events", {
		waitUntil: "domcontentloaded",
		timeout: 30_000,
	});
	await page.waitForTimeout(SETTLE_MS);
	await expect(page.locator("main").first()).toBeVisible();
	expect(errors, errors.join("\n")).toEqual([]);
});

test("活动详情页：报名闸门链路渲染正常，无客户端崩溃", async ({ page }) => {
	const errors = collectPageErrors(page);
	const detailHref = await firstEventDetailHref(page);

	expect(detailHref, "活动列表里应能取到详情链接").not.toBe("");

	await page.goto(detailHref, { waitUntil: "domcontentloaded", timeout: 30_000 });
	await page.waitForTimeout(SETTLE_MS);
	await expect(page.locator("main").first()).toBeVisible();

	const cta = page.getByText(
		/立即报名|已结束|报名已截止|登录后报名|活动不可报名|名额已满|审核中|查看须知|签到二维码|重新报名|暂不可报名/,
	);
	await expect(cta.first()).toBeVisible({ timeout: 20_000 });

	expect(errors, errors.join("\n")).toEqual([]);
});

test("已结束活动详情页：报名关闭态渲染正常", async ({ page }) => {
	const errors = collectPageErrors(page);
	const detailHref = await firstEventDetailHref(
		page,
		"/events?status=COMPLETED",
	);

	test.skip(!detailHref, "列表当前没有已结束活动");

	await page.goto(detailHref, { waitUntil: "domcontentloaded", timeout: 30_000 });
	await page.waitForTimeout(SETTLE_MS);
	await expect(page.locator("main").first()).toBeVisible();
	const cta = page.getByText(
		/已结束|报名已截止|活动已结束|活动回顾|暂不可报名|查看须知|签到二维码/,
	);
	await expect(cta.first()).toBeVisible({ timeout: 20_000 });

	expect(errors, errors.join("\n")).toEqual([]);
});

test("报名页路由可访问（未登录跳登录或渲染表单壳）", async ({ page }) => {
	const errors = collectPageErrors(page);
	const detailHref = await firstEventDetailHref(page);
	expect(detailHref, "活动列表里应能取到详情链接").not.toBe("");

	const response = await page.goto(`${detailHref}/register`, {
		waitUntil: "domcontentloaded",
		timeout: 30_000,
	});
	expect(response?.status() ?? 0).toBeLessThan(500);

	expect(errors, errors.join("\n")).toEqual([]);
});

test("/api/health 返回 200 且包含数据库与版本信息", async ({ request }) => {
	const response = await request.get("/api/health", { timeout: 15_000 });
	expect(response.status()).toBe(200);
	const payload = (await response.json()) as {
		ok: boolean;
		version: string;
		checks: Record<string, { ok: boolean }>;
	};
	expect(payload.ok).toBe(true);
	expect(payload.checks.database?.ok).toBe(true);
	expect(payload.version).not.toBe("");
});
