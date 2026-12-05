/**
 * P0 黄金主链 E2E 公共工具（只读服务、不改业务源码）。
 *
 * 纪律（06 图 §五 禁令清单）：
 * - 登录态一律来自真实 /api/auth/sign-up/email、/api/auth/sign-in/email 或
 *   dev-auth 真实 signInEmail（拿真 cookie），禁止手搓 session。
 * - DB 只读（SELECT），禁止 UPDATE/INSERT/DELETE 造结果。
 * - 网络断言打真实后端，禁止 route 拦截伪造响应。
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";

export const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8999";

export const SHOT_DIR = "/tmp/e2e-gold-shots";

// ---------- DB（只读） ----------

let cachedDbUrl: string | null = null;

function dbUrl(): string {
	if (cachedDbUrl) return cachedDbUrl;
	const envPath = path.join(__dirname, "..", ".env.local");
	const raw = readFileSync(envPath, "utf8");
	const m = raw.match(/^DATABASE_URL="?([^"\n]+)"?/m);
	if (!m) throw new Error("DATABASE_URL not found in apps/web/.env.local");
	cachedDbUrl = m[1].trim();
	return cachedDbUrl;
}

/** 只读 SQL：返回以 | 分隔的行集合文本（-At）。禁止任何写语句。 */
export function db(sql: string): string {
	const stmt = sql.trim();
	if (!/^\s*(select|with)\b/i.test(stmt)) {
		throw new Error(`db() 只允许 SELECT/WITH，收到: ${stmt.slice(0, 60)}`);
	}
	// Prisma 风格的连接串常带 ?schema=public 这类查询参数，psql 不认，去掉查询串
	const psqlUrl = dbUrl().replace(/\?.*$/, "");
	return execFileSync("psql", [psqlUrl, "-At", "-F", "|", "-c", stmt], {
		encoding: "utf8",
	}).trim();
}

export function dbRows(sql: string): string[][] {
	const out = db(sql);
	if (!out) return [];
	return out.split("\n").map((line) => line.split("|"));
}

// ---------- 确定性 PNG（无外部依赖） ----------

export function makePng(r: number, g: number, b: number, size = 64): Buffer {
	const crcTable = (() => {
		const t = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++)
				c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			t[n] = c >>> 0;
		}
		return t;
	})();
	const crc32 = (buf: Buffer) => {
		let c = 0xffffffff;
		for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const body = Buffer.concat([Buffer.from(type), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(body));
		return Buffer.concat([len, body, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(size, 0);
	ihdr.writeUInt32BE(size, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // color type RGB
	const raw = Buffer.alloc(size * (size * 3 + 1));
	for (let y = 0; y < size; y++) {
		raw[y * (size * 3 + 1)] = 0;
		for (let x = 0; x < size; x++) {
			const off = y * (size * 3 + 1) + 1 + x * 3;
			raw[off] = r;
			raw[off + 1] = g;
			raw[off + 2] = b;
		}
	}
	const idat = Buffer.from(raw);
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", ihdr),
		chunk("IDAT", idat),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

// ---------- 真实认证（不伪造 cookie） ----------

export const ACCOUNTS = {
	org: {
		email: "p0gold-org@test.local",
		password: "GoldOrg-2026Pass!",
		name: "P0黄金组织者",
	},
	a: {
		email: "gold-a@example.com",
		password: "GoldA-2026Pass!",
		name: "黄金参与者A",
	},
	b: {
		email: "gold-b@example.com",
		password: "GoldB-2026Pass!",
		name: "黄金参与者B",
	},
	c: {
		email: "gold-c@example.com",
		password: "GoldC-2026Pass!",
		name: "黄金参与者C",
	},
	d: {
		email: "gold-d@example.com",
		password: "GoldD-2026Pass!",
		name: "黄金参与者D",
	},
	e: {
		email: "gold-e@example.com",
		password: "GoldE-2026Pass!",
		name: "黄金参与者E",
	},
	f: {
		email: "gold-f@example.com",
		password: "GoldF-2026Pass!",
		name: "黄金参与者F",
	},
} as const;

type AccountKey = keyof typeof ACCOUNTS;

/** 真实注册（better-auth sign-up/email，非生产 emailVerified 自动放行）。 */
export async function apiSignup(
	request: APIRequestContext,
	acct: { email: string; password: string; name: string },
): Promise<number> {
	const res = await request.post(`${BASE}/api/auth/sign-up/email`, {
		headers: { Origin: BASE },
		data: { email: acct.email, password: acct.password, name: acct.name },
	});
	return res.status();
}

/** 补全报名表单所需的完整 profile（真实 profile/update 端点）。 */
export async function apiCompleteProfile(
	request: APIRequestContext,
	suffix: string,
): Promise<boolean> {
	// 手机号唯一且合法（11 位）：按账号后缀派生确定性 8 位尾数
	const seed = [...suffix].reduce(
		(acc, ch) => acc * 31 + ch.charCodeAt(0),
		7,
	);
	const tail = String(seed % 100000000).padStart(8, "0");
	const res = await request.post(`${BASE}/api/profile/update`, {
		headers: { Origin: BASE },
		data: {
			bio: `这是黄金主链自动化测试账号${suffix}的简介，超过十五个字。`,
			phoneNumber: `138${tail}`,
			userRoleString: "测试角色",
			currentWorkOn: "黄金链路测试",
			lifeStatus: "在线",
		},
	});
	return res.ok();
}

/** 真实登录并返回（context.request 与浏览器上下文共享 cookie）。 */
export async function apiLogin(
	request: APIRequestContext,
	acct: { email: string; password: string },
): Promise<number> {
	const res = await request.post(`${BASE}/api/auth/sign-in/email`, {
		headers: { Origin: BASE },
		data: { email: acct.email, password: acct.password },
	});
	return res.status();
}

/** 确保账号存在（真实注册端点；已存在则跳过并返回 false）。 */
export async function ensureAccount(
	request: APIRequestContext,
	key: AccountKey,
): Promise<boolean> {
	const acct = ACCOUNTS[key];
	const exists = db(
		`SELECT count(*) FROM "user" WHERE email = '${acct.email}';`,
	);
	if (exists === "0") {
		const status = await apiSignup(request, acct);
		if (status !== 200) {
			throw new Error(`ensureAccount(${key}) 注册失败 HTTP ${status}`);
		}
		return true;
	}
	return false;
}

/** 确保账号已登录且 profile 齐全（报名 FULL 预设必填字段）。 */
export async function ensureAccountReady(
	request: APIRequestContext,
	key: AccountKey,
): Promise<void> {
	await ensureAccount(request, key);
	await apiLogin(request, ACCOUNTS[key]);
	const already = db(
		`SELECT coalesce("userRoleString",'') , coalesce("bio",''), coalesce("phoneNumber",'') FROM "user" WHERE email = '${ACCOUNTS[key].email}';`,
	);
	const [role, bio, phone] = already.split("|");
	const phoneOk = (phone ?? "").replace(/^\+?(86|1)?/, "").length >= 10;
	if (!role || !bio || bio.length < 15 || !phoneOk) {
		const ok = await apiCompleteProfile(request, key.toUpperCase());
		if (!ok) throw new Error(`ensureAccountReady(${key}) profile 更新失败`);
	}
}

export async function userIdOf(key: AccountKey): Promise<string> {
	const rows = dbRows(
		`SELECT id FROM "user" WHERE email = '${ACCOUNTS[key].email}';`,
	);
	if (!rows[0]) throw new Error(`user ${key} not found`);
	return rows[0][0];
}

// ---------- 网络断言 ----------

export class NetRecorder {
	entries: { url: string; status: number; method: string }[] = [];

	attach(page: Page) {
		page.on("response", (res) => {
			try {
				this.entries.push({
					url: res.url(),
					status: res.status(),
					method: res.request().method(),
				});
			} catch {
				/* ignore */
			}
		});
	}

	find(substr: string, method?: string) {
		return this.entries.find(
			(e) =>
				e.url.includes(substr) && (method ? e.method === method : true),
		);
	}

	filter(substr: string) {
		return this.entries.filter((e) => e.url.includes(substr));
	}
}

/** 等待某 URL 的响应出现（含状态断言）。 */
export async function expectApi(
	page: Page,
	recorder: NetRecorder,
	substr: string,
	expectedStatus: number,
	method?: string,
	timeout = 15000,
) {
	const deadline = Date.now() + timeout;
	for (;;) {
		const hit = recorder.find(substr, method);
		if (hit) {
			if (hit.status !== expectedStatus) {
				throw new Error(
					`网络断言失败: ${substr} 期望 ${expectedStatus} 实际 ${hit.status}`,
				);
			}
			return hit;
		}
		if (Date.now() > deadline) {
			throw new Error(
				`网络断言超时: 未观测到 ${method ?? "*"} ${substr}（期望 ${expectedStatus}）`,
			);
		}
		await page.waitForTimeout(250);
	}
}

// ---------- 截图 ----------

export async function shot(
	page: Page,
	tc: string,
	step: string,
	device: "desktop" | "mobile" = "desktop",
) {
	await page.screenshot({
		path: path.join(SHOT_DIR, `${tc}-${step}-${device}.png`),
		fullPage: false,
	});
}

// ---------- 状态（跨用例共享、--grep 分条可复跑） ----------

type GoldState = {
	events: Record<string, string>; // E1..E6 -> eventId
	submissions: Record<string, string>; // A-E1 等 -> submissionId
	orders: Record<string, string>;
	notes: Record<string, string>;
};

const STATE_FILE = "/tmp/e2e-gold-state.json";

export function loadState(): GoldState {
	if (existsSync(STATE_FILE)) {
		return JSON.parse(readFileSync(STATE_FILE, "utf8")) as GoldState;
	}
	return { events: {}, submissions: {}, orders: {}, notes: {} };
}

export function saveState(state: GoldState) {
	writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export function setState(patch: (s: GoldState) => void) {
	const s = loadState();
	patch(s);
	saveState(s);
}

// ---------- 通用 UI 助手 ----------

export async function loginViaUI(
	page: Page,
	acct: { email: string; password: string },
) {
	// /auth/login 是方式选择器；邮箱表单在 /auth/login/email。
	// 当前页带 redirectTo 时透传（G08 扫码登录回跳依赖；
	// EmailLoginForm 读 redirectTo 并在登录成功后回跳原目标）。
	const pendingRedirect = new URL(page.url()).searchParams.get("redirectTo");
	const loginUrl = pendingRedirect
		? `${BASE}/auth/login/email?redirectTo=${encodeURIComponent(pendingRedirect)}`
		: `${BASE}/auth/login/email`;
	await page.goto(loginUrl);
	await page.waitForSelector('input[name="email"]');
	await page.fill('input[name="email"]', acct.email);
	await page.fill('input[name="password"]', acct.password);
	await page
		.getByRole("button", { name: /^登录$/ })
		.first()
		.click();
	await page.waitForURL((u) => !u.pathname.includes("/auth/login"), {
		timeout: 30000,
	});
}

/** 用真实 dev-auth signInEmail 拿真 cookie（仅 dev）。 */
export async function loginViaDevAuth(context: BrowserContext) {
	const res = await context.request.post(
		`${BASE}/api/dev-auth/wechat-mock/login`,
		{ data: { nickname: "P0黄金链路" } },
	);
	if (!res.ok()) {
		throw new Error(`dev-auth 登录失败 HTTP ${res.status()}`);
	}
	return res;
}

/** 桌面/移动双视口（06 图 §2.0-2）。 */
export const DESKTOP = { width: 1440, height: 900 };
export const MOBILE = { width: 390, height: 844 };
