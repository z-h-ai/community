// DARK-R1-ADMIN 移动端横向溢出自动探针（告警用，PASS 判定仍以人工走查为准）
// 用法: node scripts/dark-r1-overflow.mjs <base-url>
import { chromium, request } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:8922";
const EMAIL = "v32-admin-super@example.com";
const PASSWORD = "Test-v32-Super-Pass";

const apiCtx = await request.newContext({ baseURL: BASE });
const loginRes = await apiCtx.post("/api/auth/sign-in/email", {
	data: { email: EMAIL, password: PASSWORD },
});
if (!loginRes.ok()) {
	console.error(`LOGIN FAILED ${loginRes.status()}`);
	process.exit(1);
}
const storage = await apiCtx.storageState({ baseURL: BASE });
const orgRes = await apiCtx.get("/api/organizations?limit=1");
let orgId = "";
if (orgRes.ok()) {
	const body = await orgRes.json().catch(() => null);
	const list = body?.data?.organizations ?? body?.data ?? [];
	if (Array.isArray(list) && list[0]?.id) orgId = list[0].id;
}

const PAGES = [
	"dashboard", "users", "events", "organizations", "applications",
	"contributions", "projects", "tasks", "comments", "badges",
	"certificates", "functional-roles", "volunteer-roles", "templates",
	"emails", "emails/dashboard", "emails/campaigns", "emails/analytics",
	"config", "debug",
];
if (orgId) PAGES.splice(PAGES.indexOf("organizations") + 1, 0, `organizations/${orgId}`);

const browser = await chromium.launch();
const results = [];
for (const theme of ["light", "dark"]) {
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 844 },
	});
	await ctx.addCookies(storage.cookies);
	await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
	const page = await ctx.newPage();
	for (const route of PAGES) {
		try {
			await page.goto(`${BASE}/admin/${route}`, { waitUntil: "load", timeout: 60000 });
			await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
			await page.waitForTimeout(800);
			const m = await page.evaluate(() => {
				const doc = document.documentElement;
				const overflowRoots = [];
				for (const el of document.querySelectorAll("body *")) {
					if (el.scrollWidth - el.clientWidth > 8 && el.clientWidth > 50) {
						const cs = getComputedStyle(el);
						const ox = cs.overflowX;
						if (ox !== "auto" && ox !== "scroll" && ox !== "hidden") {
							overflowRoots.push(
								`${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} +${el.scrollWidth - el.clientWidth}px`,
							);
							if (overflowRoots.length >= 3) break;
						}
					}
				}
				return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, overflowRoots };
			});
			const over = m.scrollWidth > m.clientWidth + 2;
			results.push({ route, theme, ...m, over });
			console.log(`${over ? "OVER" : "ok  "} ${theme} ${route} sw=${m.scrollWidth} cw=${m.clientWidth}${m.overflowRoots.length ? ` | ${m.overflowRoots.join(" ; ")}` : ""}`);
		} catch (e) {
			results.push({ route, theme, error: String(e).slice(0, 120) });
			console.log(`ERR  ${theme} ${route}: ${String(e).slice(0, 100)}`);
		}
	}
	await ctx.close();
}
await browser.close();
const overCount = results.filter((r) => r.over).length;
console.log(`\nsummary: ${overCount}/${results.length} page-states horizontal overflow`);
