// DARK-R1-ADMIN 四态走查截图采集（只读，不改任何页面状态）
// 用法: node scripts/dark-r1-survey.mjs <base-url> <out-dir> <before|after>
// 输出: <out-dir>/<page>-<viewport>-<theme>-<phase>.png + manifest.json
import { chromium, request } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:8922";
const OUT = process.argv[3] ?? "/tmp/dark-r1-admin-survey";
const PHASE = process.argv[4] ?? "before";
const EMAIL = "v32-admin-super@example.com";
const PASSWORD = "Test-v32-Super-Pass";

// (main)/(account)/admin 下全部 21 个 page.tsx 路由
const PAGES = [
	"dashboard",
	"users",
	"events",
	"organizations",
	"applications",
	"contributions",
	"projects",
	"tasks",
	"comments",
	"badges",
	"certificates",
	"functional-roles",
	"volunteer-roles",
	"templates",
	"emails",
	"emails/dashboard",
	"emails/campaigns",
	"emails/analytics",
	"config",
	"debug",
];

const VIEWPORTS = {
	desktop: { width: 1440, height: 900 },
	mobile: { width: 390, height: 844 },
};
const THEMES = ["light", "dark"];

mkdirSync(OUT, { recursive: true });

// --- 真实 API 登录（Better Auth），拿 session cookie ---
const apiCtx = await request.newContext({ baseURL: BASE });
const loginRes = await apiCtx.post("/api/auth/sign-in/email", {
	data: { email: EMAIL, password: PASSWORD },
});
if (!loginRes.ok()) {
	console.error(`LOGIN FAILED ${loginRes.status()}: ${await loginRes.text()}`);
	process.exit(1);
}
const storage = await apiCtx.storageState({ baseURL: BASE });
const cookies = storage.cookies;
console.log(`login ok, ${cookies.length} cookies`);

// --- 详情页 fixture id（只读拉列表第一个） ---
const orgRes = await apiCtx.get("/api/organizations?limit=1");
let orgId = "";
if (orgRes.ok()) {
	const body = await orgRes.json().catch(() => null);
	const list = body?.data?.organizations ?? body?.data ?? body?.organizations ?? [];
	if (Array.isArray(list) && list[0]?.id) orgId = list[0].id;
}
console.log(`orgId=${orgId || "(none)"}`);

const surveyPages = [...PAGES];
if (orgId) surveyPages.splice(surveyPages.indexOf("organizations") + 1, 0, `organizations/${orgId}`);
else console.log("WARN: no org fixture, org detail skipped");

const manifest = [];
const browser = await chromium.launch();

for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
	for (const theme of THEMES) {
		const ctx = await browser.newContext({ viewport, storageState: undefined });
		await ctx.addCookies(cookies);
		await ctx.addInitScript((t) => {
			try {
				localStorage.setItem("theme", t);
			} catch {}
		}, theme);
		const page = await ctx.newPage();
		for (const route of surveyPages) {
			const name = route === orgId || route.includes(orgId) ? "organizations/[id]" : route;
			const file = `${name.replaceAll("/", "--")}-${vpName}-${theme}-${PHASE}.png`;
			const url = `${BASE}/admin/${route}`;
			try {
				await page.goto(url, { waitUntil: "load", timeout: 60000 });
				await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
				await page.waitForTimeout(1200);
				await page.screenshot({ path: join(OUT, file), fullPage: true });
				manifest.push({ route: name, url, viewport: vpName, theme, file, ok: true });
			} catch (e) {
				manifest.push({ route: name, url, viewport: vpName, theme, file, ok: false, error: String(e).slice(0, 200) });
				console.error(`FAIL ${name} ${vpName} ${theme}: ${String(e).slice(0, 120)}`);
			}
		}
		await ctx.close();
	}
}
await browser.close();
writeFileSync(join(OUT, `manifest-${PHASE}.json`), JSON.stringify(manifest, null, 2));
const fails = manifest.filter((m) => !m.ok);
console.log(`done: ${manifest.length - fails.length}/${manifest.length} shots -> ${OUT}`);
if (fails.length) console.log(fails.map((f) => `${f.route}/${f.viewport}/${f.theme}`).join("\n"));
