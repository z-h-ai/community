const { test, expect } = require("@playwright/test");
const o = require("./oracle.json");
const eventPath = "/events/" + o.event;
const listPath = eventPath + "/submissions";
const subPath = listPath + "/" + o.submission;
const inspectPath = (page, path) =>
	expect.poll(() => new URL(page.url()).pathname).toBe(path);

async function capture(page, info, name) {
	await page.evaluate(async () => {
		await document.fonts.ready;
		for (const im of document.images) {
			if (im.loading === "lazy") im.loading = "eager";
		}
		await Promise.all(
			[...document.images].map((im) => im.decode().catch(() => {})),
		);
	});
	await info.attach(name, {
		body: await page.screenshot({ fullPage: true, animations: "disabled" }),
		contentType: "image/png",
	});
}
async function geometry(wall, cards, width) {
	await expect(cards).toHaveCount(5);
	await wall.scrollIntoViewIfNeeded();
	const r = await cards.evaluateAll((xs) =>
		xs.map((x) => {
			const { left, top, width, height, right, bottom } =
				x.getBoundingClientRect();
			return { left, top, width, height, right, bottom };
		}),
	);
	const [a, b, c, d] = r;
	const near = (x, y) => Math.abs(x - y) < 5;
	if (width > 900) {
		expect(near(a.top, b.top) && near(b.top, c.top)).toBeTruthy();
		expect(b.left).toBeGreaterThan(a.left);
		expect(c.left).toBeGreaterThan(b.left);
		expect(d.top).toBeGreaterThan(b.top);
		expect(a.bottom).toBeGreaterThan(b.bottom);
		expect(near(a.bottom, d.bottom)).toBeTruthy();
	} else {
		expect(b.top).toBeGreaterThan(a.top);
		expect(near(b.top, c.top)).toBeTruthy();
		expect(near(a.left, b.left) && near(a.right, c.right)).toBeTruthy();
	}
}

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date(o.clock));
});

test("REF + HOME：双站作品墙几何、实际内容及截图", async ({ page }, info) => {
	await page.goto(
		new URL("index.html", process.env.REFERENCE_URL.replace(/\/?$/, "/"))
			.href,
	);
	const ref = page.locator("#wall");
	await geometry(ref, ref.locator(":scope > *"), page.viewportSize().width);
	await capture(page, info, "reference-home");
	await page.goto("/");
	const wall = page.getByTestId("community-featured-submissions");
	const cards = wall.locator(":scope > [data-submission-id]");
	await geometry(wall, cards, page.viewportSize().width);
	expect(
		await cards.evaluateAll((xs) => xs.map((x) => x.dataset.submissionId)),
	).toEqual(o.wall);
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth + 1,
		),
	).toBeTruthy();
	await capture(page, info, "community-home");
});

test("NAV：游客三次真实点击→详情→刷新、项目和返回", async ({ page }, info) => {
	test.skip(
		![390, 1440].includes(page.viewportSize().width),
		"边界项目只跑几何",
	);
	await page.goto("/");
	await page.getByTestId("community-recent-event").click();
	await inspectPath(page, eventPath);
	await expect(
		page.getByRole("heading", { name: o.eventTitle, exact: true }).first(),
	).toBeVisible();
	await capture(page, info, "community-event");
	await page.getByTestId("community-event-submissions").click();
	await inspectPath(page, listPath);
	const scope = page.getByTestId("community-event-gallery");
	await expect(scope.locator("[data-submission-id]")).toHaveCount(
		o.gallery.length,
	);
	const ids = await scope
		.locator("[data-submission-id]")
		.evaluateAll((xs) => xs.map((x) => x.dataset.submissionId));
	expect(ids.sort()).toEqual([...o.gallery].sort());
	await capture(page, info, "community-gallery");
	await scope
		.getByRole("link", { name: new RegExp(o.submissionTitle) })
		.first()
		.click();
	await inspectPath(page, subPath);
	await page.reload();
	await expect(
		page
			.getByRole("heading", { name: o.submissionTitle, exact: true })
			.first(),
	).toBeVisible();
	for (const member of o.members)
		await expect(
			page.getByText(member, { exact: true }).first(),
		).toBeVisible();
	const project = page.getByTestId("community-origin-project");
	await expect(project).toHaveAttribute("href", "/projects/" + o.project);
	await capture(page, info, "community-submission");
	await project.click();
	await inspectPath(page, "/projects/" + o.project);
	await page.goBack();
	await inspectPath(page, subPath);
	await page.getByTestId("community-origin-event").click();
	await inspectPath(page, eventPath);
});

test("NEG：错配 eventId/submissionId 禁止串场", async ({ page }) => {
	await page.goto("/events/" + o.otherEvent + "/submissions/" + o.submission);
	await expect(page.getByTestId("community-not-found")).toBeVisible();
	await expect(
		page.getByRole("heading", { name: o.submissionTitle, exact: true }),
	).toHaveCount(0);
});
