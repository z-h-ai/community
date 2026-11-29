import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：微信 OAuth 插件的服务端注册受总开关约束。
 *
 * 修复前 auth.ts 只要 WECHAT_WEBSITE_APP_ID + WECHAT_WEBSITE_APP_SECRET 齐就
 * 注册 wechatOAuth()，而生产四个 WECHAT_* 都配了——于是按钮虽然藏着，
 * POST /api/auth/sign-in/oauth2 { providerId: "wechat-pc" } 以及回调/绑定路由
 * 一直是活的，直接调接口就能绕过 UI 开关走进「手机号用户扫码 → 另建一个
 * 微信用户」的重复账号路径。修复后注册条件 = 凭据齐 AND 开关开。
 *
 * 这里不 mock `@community/lib-server/auth`（仓内其它测试都 mock），而是加载
 * 真实模块、逐个组合重新求值，直接断言 better-auth 实际注册了什么：
 *  - auth.options.plugins / auth.api 上的端点函数
 *  - 真实 auth.handler 对 HTTP 请求的响应
 *  - Hono 层（/auth/* → auth.handler）的响应
 * 以及两处「不依赖插件」的实证：dev 模拟登录与 token 代理在插件未注册时照常
 * 工作。数据库用内存表替身，只实现 better-auth Prisma adapter 与 dev-auth
 * 路由会用到的方法。
 */

type Row = Record<string, any>;
type Where = Record<string, unknown>;

interface TableOptions {
	/** Prisma 复合唯一键名 → 字段列表（如 accountId_providerId） */
	compoundUniques?: Record<string, string[]>;
	/** 关系名 → 取数函数（对应 adapter 的 join：accounts / user） */
	relations?: Record<string, (row: Row) => unknown>;
}

const dbMock = vi.hoisted(() => {
	const createInMemoryDb = () => {
		const users: Row[] = [];
		const accounts: Row[] = [];
		const sessions: Row[] = [];
		const verifications: Row[] = [];

		const makeTable = (rows: Row[], options: TableOptions = {}) => {
			const isOperatorObject = (value: unknown) =>
				value !== null &&
				typeof value === "object" &&
				!(value instanceof Date);
			const compare = (left: unknown, right: unknown) => {
				const a = left instanceof Date ? left.getTime() : Number(left);
				const b =
					right instanceof Date ? right.getTime() : Number(right);
				return a === b ? 0 : a < b ? -1 : 1;
			};
			const matchesCondition = (row: Row, key: string, cond: unknown) => {
				const compound = options.compoundUniques?.[key];
				if (compound && isOperatorObject(cond)) {
					return compound.every(
						(field) =>
							row[field] ===
							(cond as Record<string, unknown>)[field],
					);
				}
				if (!isOperatorObject(cond)) {
					return row[key] === cond;
				}
				return Object.entries(cond as Record<string, unknown>).every(
					([op, value]) => {
						switch (op) {
							case "equals":
								return row[key] === value;
							case "in":
							case "notIn": {
								const hit = (value as unknown[]).includes(
									row[key],
								);
								return op === "in" ? hit : !hit;
							}
							case "not":
								return row[key] !== value;
							case "lt":
								return compare(row[key], value) < 0;
							case "lte":
								return compare(row[key], value) <= 0;
							case "gt":
								return compare(row[key], value) > 0;
							case "gte":
								return compare(row[key], value) >= 0;
							default:
								return false;
						}
					},
				);
			};
			const matches = (row: Row, where?: Where): boolean => {
				if (!where) {
					return true;
				}
				return Object.entries(where).every(([key, cond]) => {
					if (key === "AND") {
						return (cond as Where[]).every((c) => matches(row, c));
					}
					if (key === "OR") {
						return (cond as Where[]).some((c) => matches(row, c));
					}
					if (key === "NOT") {
						return !(cond as Where[]).every((c) => matches(row, c));
					}
					return matchesCondition(row, key, cond);
				});
			};
			const project = (
				row: Row,
				select?: Record<string, unknown>,
			): Row => {
				if (!select) {
					return { ...row };
				}
				const out: Row = {};
				for (const [key, value] of Object.entries(select)) {
					const relation = options.relations?.[key];
					if (relation) {
						out[key] = relation(row);
					} else if (value === true) {
						out[key] = row[key];
					}
				}
				return out;
			};
			return {
				async findFirst({
					where,
					select,
				}: {
					where?: Where;
					select?: Record<string, unknown>;
				}) {
					const row = rows.find((candidate) =>
						matches(candidate, where),
					);
					return row ? project(row, select) : null;
				},
				async findUnique({ where }: { where: Where }) {
					const row = rows.find((candidate) =>
						matches(candidate, where),
					);
					return row ? { ...row } : null;
				},
				async findMany({
					where,
					take,
					skip,
				}: {
					where?: Where;
					take?: number;
					skip?: number;
				}) {
					const from = skip ?? 0;
					return rows
						.filter((candidate) => matches(candidate, where))
						.slice(
							from,
							take === undefined ? undefined : from + take,
						);
				},
				async create({ data }: { data: Row }) {
					rows.push({ ...data });
					return { ...data };
				},
				async update({ where, data }: { where: Where; data: Row }) {
					const row = rows.find((candidate) =>
						matches(candidate, where),
					);
					if (!row) {
						throw new Error("record not found");
					}
					Object.assign(row, data);
					return { ...row };
				},
				async updateMany({ where, data }: { where: Where; data: Row }) {
					let count = 0;
					for (const row of rows) {
						if (matches(row, where)) {
							Object.assign(row, data);
							count += 1;
						}
					}
					return { count };
				},
				async delete({ where }: { where: Where }) {
					const index = rows.findIndex((candidate) =>
						matches(candidate, where),
					);
					if (index === -1) {
						throw new Error("record not found");
					}
					const [removed] = rows.splice(index, 1);
					return removed;
				},
				async deleteMany({ where }: { where?: Where }) {
					const keep = rows.filter(
						(candidate) => !matches(candidate, where),
					);
					const count = rows.length - keep.length;
					rows.length = 0;
					rows.push(...keep);
					return { count };
				},
				async count({ where }: { where?: Where }) {
					return rows.filter((candidate) => matches(candidate, where))
						.length;
				},
				async upsert({
					where,
					update,
					create,
				}: {
					where: Where;
					update: Row;
					create: Row;
				}) {
					const row = rows.find((candidate) =>
						matches(candidate, where),
					);
					if (row) {
						Object.assign(row, update);
						return { ...row };
					}
					rows.push({ ...create });
					return { ...create };
				},
			};
		};

		const user = makeTable(users, {
			relations: {
				accounts: (row) =>
					accounts
						.filter((account) => account.userId === row.id)
						.map((account) => ({ ...account })),
			},
		});
		const account = makeTable(accounts, {
			compoundUniques: {
				accountId_providerId: ["accountId", "providerId"],
			},
		});
		const session = makeTable(sessions, {
			relations: {
				user: (row) => {
					const found = users.find(
						(candidate) => candidate.id === row.userId,
					);
					return found ? { ...found } : null;
				},
			},
		});
		const verification = makeTable(verifications);

		const reset = () => {
			users.length = 0;
			accounts.length = 0;
			sessions.length = 0;
			verifications.length = 0;
		};

		return {
			prisma: { user, account, session, verification },
			users,
			accounts,
			sessions,
			reset,
		};
	};
	return createInMemoryDb();
});

vi.mock("@community/lib-server/database", () => ({
	db: dbMock.prisma,
	getInvitationById: vi.fn(),
	getUserByEmail: vi.fn(),
	getPendingInvitationByEmail: vi.fn(),
}));
vi.mock("@community/lib-server/mail", () => ({ sendEmail: vi.fn() }));
// organization.ts 会牵出支付模块（Stripe SDK 等），与本测试无关
vi.mock("@community/lib-server/auth/lib/organization", () => ({
	updateSeatsInOrganizationSubscription: vi.fn(),
}));

beforeEach(() => {
	// 本文件不得产生任何真实网络请求。默认让 fetch 直接抛错——比如 better-auth
	// 建会话时取 IP 这类隐藏调用，一旦出现就让它响亮地失败；只有 token 代理
	// 用例会把 fetch 换成微信接口替身。
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: unknown) => {
			throw new Error(`unexpected network call: ${String(input)}`);
		}),
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

const CREDENTIALS = {
	WECHAT_WEBSITE_APP_ID: "wx-website-appid",
	WECHAT_WEBSITE_APP_SECRET: "wx-website-secret",
} as const;

const ENV_KEYS = [
	"NEXT_PUBLIC_SITE_URL",
	"NEXT_PUBLIC_WECHAT_LOGIN_ENABLED",
	"WECHAT_WEBSITE_APP_ID",
	"WECHAT_WEBSITE_APP_SECRET",
	"WECHAT_SERVICE_ACCOUNT_APP_ID",
	"WECHAT_SERVICE_ACCOUNT_APP_SECRET",
] as const;

interface Combo {
	id: string;
	env: Record<string, string>;
	registered: boolean;
}

const COMBOS: Combo[] = [
	{
		id: "凭据齐 + 开关开",
		env: { ...CREDENTIALS, NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true" },
		registered: true,
	},
	{
		id: "凭据齐 + 开关关（生产现状）",
		env: { ...CREDENTIALS },
		registered: false,
	},
	{
		id: "无凭据 + 开关开",
		env: { NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true" },
		registered: false,
	},
	{ id: "无凭据 + 开关关", env: {}, registered: false },
];

/** 网站应用凭据已配、开关未开：与生产等价的组合 */
const PRODUCTION_LIKE = COMBOS[1];

const applyEnv = (env: Record<string, string>) => {
	for (const key of ENV_KEYS) {
		delete process.env[key];
	}
	// auth.ts 的 baseURL 取自 NEXT_PUBLIC_SITE_URL；必须与下面请求的 origin 一致，
	// 否则所有路由都会因 base path 不匹配而 404，「未注册」断言就会假通过
	Object.assign(process.env, env, {
		NEXT_PUBLIC_SITE_URL: "https://app.test",
	});
};

/** 按给定环境重新求值真实 auth 模块（开关在模块加载期读取，故必须 resetModules） */
const loadAuth = async (combo: Combo) => {
	applyEnv(combo.env);
	vi.resetModules();
	return await import("@community/lib-server/auth");
};

const postJSON = (auth: any, path: string, body: unknown) =>
	auth.handler(
		new Request(`https://app.test/api/auth${path}`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
	);

const get = (auth: any, path: string) =>
	auth.handler(new Request(`https://app.test/api/auth${path}`));

/** wechatOAuth() 注册的三个端点：对应 auth.api 上的函数名 */
const WECHAT_OAUTH_ENDPOINTS = [
	"signInWithOAuth2",
	"oAuth2Callback",
	"oAuth2LinkAccount",
];

describe.each(COMBOS)("真实 auth 模块 · $id（WX-AUTH-01）", (combo) => {
	afterEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key];
		}
		vi.unstubAllEnvs();
	});

	it(`wechatOAuth 插件${combo.registered ? "已注册" : "未注册"}`, async () => {
		const { auth } = await loadAuth(combo);

		const pluginIds = (
			(auth.options.plugins ?? []) as Array<{ id: string }>
		).map((plugin) => plugin.id);

		expect(pluginIds.includes("generic-oauth")).toBe(combo.registered);
	});

	it(`三个微信 OAuth 端点函数${combo.registered ? "存在" : "不存在"}`, async () => {
		const { auth } = await loadAuth(combo);

		for (const name of WECHAT_OAUTH_ENDPOINTS) {
			expect(typeof auth.api[name], name).toBe(
				combo.registered ? "function" : "undefined",
			);
		}
	});

	it(`POST /api/auth/sign-in/oauth2 { providerId: wechat-pc } → ${combo.registered ? "200 返回微信授权 URL" : "404"}`, async () => {
		const { auth } = await loadAuth(combo);

		const response = await postJSON(auth, "/sign-in/oauth2", {
			providerId: "wechat-pc",
		});
		const bodyText = await response.text();

		if (combo.registered) {
			const payload = JSON.parse(bodyText) as Record<string, unknown>;
			expect(response.status).toBe(200);
			expect(payload.redirect).toBe(true);
			expect(payload.url).toContain(
				"open.weixin.qq.com/connect/qrconnect",
			);
			expect(payload.url).toContain("appid=wx-website-appid");
			expect(payload.url).toContain("scope=snsapi_login");
		} else {
			// better-auth 对未注册的路由返回 404，且响应体为空
			expect(response.status).toBe(404);
			expect(bodyText).not.toContain("open.weixin.qq.com");
		}
	});

	it(`绑定与回调路由 → ${combo.registered ? "已注册（非 404）" : "404"}`, async () => {
		const { auth } = await loadAuth(combo);

		const link = await postJSON(auth, "/oauth2/link", {
			providerId: "wechat-pc",
			callbackURL: "https://app.test/settings/security",
		});
		const callback = await get(auth, "/oauth2/callback/wechat-pc");

		if (combo.registered) {
			expect(link.status).not.toBe(404);
			expect(callback.status).not.toBe(404);
		} else {
			expect(link.status).toBe(404);
			expect(callback.status).toBe(404);
		}
	});

	it("核心认证端点不受影响", async () => {
		const { auth } = await loadAuth(combo);

		for (const name of [
			"signInEmail",
			"signUpEmail",
			"getSession",
			"listUserAccounts",
			"signOut",
		]) {
			expect(typeof auth.api[name], name).toBe("function");
		}
	});

	it("对照：同一 base path 下核心端点可达（空 body → 400，而非 404）", async () => {
		const { auth } = await loadAuth(combo);

		const response = await postJSON(auth, "/sign-in/email", {});

		// 证明上面微信路由的 404 确实是「端点不存在」，而不是 base path 不匹配
		expect(response.status).not.toBe(404);
	});
});

describe("真实 auth 模块 · 端点集合差异（WX-AUTH-01）", () => {
	afterEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key];
		}
	});

	it("开关开 vs 关（凭据相同）：多出来的端点恰好是三个微信 OAuth 端点", async () => {
		const on = await loadAuth(COMBOS[0]);
		const off = await loadAuth(COMBOS[1]);

		const onKeys = Object.keys(on.auth.api).sort();
		const offKeys = Object.keys(off.auth.api).sort();

		expect(onKeys.filter((key) => !offKeys.includes(key))).toEqual(
			[...WECHAT_OAUTH_ENDPOINTS].sort(),
		);
		expect(offKeys.filter((key) => !onKeys.includes(key))).toEqual([]);
	});
});

describe("Hono 层：/auth/* → auth.handler（WX-AUTH-01）", () => {
	afterEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key];
		}
	});

	/** 与 server/app.ts 的挂载方式一致：new Hono().basePath("/api") + route("/", authRouter) */
	const mountLikeProduction = async () => {
		const { Hono } = await import("hono");
		const { authRouter } = await import("../auth");
		return new Hono().basePath("/api").route("/", authRouter);
	};

	const requestWeChatOAuthRoutes = async (
		app: Awaited<ReturnType<typeof mountLikeProduction>>,
	) => ({
		signIn: await app.request("/api/auth/sign-in/oauth2", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ providerId: "wechat-pc" }),
		}),
		link: await app.request("/api/auth/oauth2/link", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				providerId: "wechat-mobile",
				callbackURL: "https://app.test/settings/security",
			}),
		}),
		callback: await app.request(
			"/api/auth/oauth2/callback/wechat-mobile?code=x&state=y",
		),
	});

	it("对照（开关开）：同一挂载路径下三条路由可达，证明路径正确、下面的 404 不是挂载问题", async () => {
		await loadAuth(COMBOS[0]);
		const app = await mountLikeProduction();

		const { signIn, link, callback } = await requestWeChatOAuthRoutes(app);

		expect(signIn.status).toBe(200);
		expect(link.status).toBe(401);
		expect(callback.status).toBe(302);
	});

	it("凭据齐 + 开关关：/api/auth/sign-in/oauth2、/api/auth/oauth2/link、/api/auth/oauth2/callback 均为 404", async () => {
		await loadAuth(PRODUCTION_LIKE);
		const app = await mountLikeProduction();

		const { signIn, link, callback } = await requestWeChatOAuthRoutes(app);

		expect(signIn.status).toBe(404);
		expect(link.status).toBe(404);
		expect(callback.status).toBe(404);
	});
});

/**
 * dev 模拟登录不依赖微信 OAuth 插件：它用 email + password 走
 * auth.api.signInEmail，落的是 credential 账号，从不跑 OAuth。黄金链路 e2e 的
 * loginViaDevAuth 依赖它，必须在开关关闭时照常可用。
 */
describe("dev 模拟登录在微信 OAuth 插件未注册时照常工作（WX-AUTH-01）", () => {
	afterEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key];
		}
	});

	it.each([
		["开关关（dev 默认）", PRODUCTION_LIKE],
		["开关开（对照）", COMBOS[0]],
	])("%s：POST /wechat-mock/login 下发真实会话", async (_label, combo) => {
		const { auth } = await loadAuth(combo);
		dbMock.reset();
		const { devAuthRouter } = await import("../dev-auth");

		const response = await devAuthRouter.request("/wechat-mock/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ nickname: "P0黄金链路" }),
		});

		expect(response.status).toBe(200);

		const sessionCookie = response.headers
			.getSetCookie()
			.map((cookie) => cookie.split(";")[0])
			.find((cookie) => cookie.includes("session_token="));
		expect(sessionCookie).toBeTruthy();

		// 会话属于固定 mock 用户（上一行已断言 cookie 存在，?? 只是类型收窄）
		const session = await auth.api.getSession({
			headers: new Headers({ cookie: sessionCookie ?? "" }),
		});
		expect(session?.user.email).toBe("wechat-dev@wechat.mock");

		// 只落了 credential 账号，没有碰任何微信身份
		expect(dbMock.accounts.map((row) => row.providerId)).toEqual([
			"credential",
		]);
		expect(dbMock.users).toHaveLength(1);
		expect(dbMock.users[0].wechatUnionId).toBeUndefined();
		expect(dbMock.users[0].wechatOpenId).toBeUndefined();
	});
});

/**
 * /api/auth/wechat/token 是独立的 Hono 路由（凭据闸门 + 转发微信），不依赖
 * better-auth 里是否注册了微信插件；方向相反——是插件的 tokenUrl 指向它。
 */
describe("token 代理在微信 OAuth 插件未注册时照常工作（WX-AUTH-01）", () => {
	afterEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key];
		}
		vi.unstubAllGlobals();
	});

	it("开关关：配置内凭据 + code → 200 并转发微信", async () => {
		const { auth } = await loadAuth(PRODUCTION_LIKE);
		expect(
			((auth.options.plugins ?? []) as Array<{ id: string }>).some(
				(plugin) => plugin.id === "generic-oauth",
			),
		).toBe(false);

		const { authRouter } = await import("../auth");
		const fetchMock = vi.fn(async (_input: unknown) =>
			Response.json({
				access_token: "wx-at",
				expires_in: 7200,
				openid: "o-123",
				scope: "snsapi_login",
			}),
		);
		vi.stubGlobal("fetch", fetchMock);

		const response = await authRouter.request("/auth/wechat/token", {
			method: "POST",
			body: "code=good-code&client_id=wx-website-appid&client_secret=wx-website-secret",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
		});

		expect(response.status).toBe(200);
		const payload = (await response.json()) as { access_token?: string };
		expect(payload.access_token).toBe("wx-at");
		// 只打了微信替身这一次，没有别的出网调用
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
			"api.weixin.qq.com/sns/oauth2/access_token",
		);
	});
});
