import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：微信账号创建钩子只做「身份标记」，绝不改指账号、绝不删除用户。
 *
 * 修复前 databaseHooks.account.create.before 在发现「别的用户已有相同
 * wechatUnionId」时，把正在创建的账号行改指到那个用户（直接改 account.userId，
 * better-auth 随后用同一个对象落库，所以改写真实生效），并把原 userId 塞进
 * context 交给 after 钩子用 setTimeout 延迟 1 秒 db.user.delete：
 *  - 绑定路径：被删的是「当前登录的真实用户」——会话、组织成员、报名、订单
 *    全部级联消失；
 *  - 登录路径：新建用户被删，而刚签发的会话正属于它，用户以「已删除的幽灵」
 *    身份留在站内（cookie cache 5 分钟内不查库）。
 * 两个路径都没有校验「重复的那个」是不是新用户 / 空用户 / 当前会话用户。
 *
 * 修复后钩子只做一件事：微信账号行创建时，给「该账号所属的用户」补上缺失的
 * 微信身份字段。纯策略 resolveWeChatIdentityStamp 可脱离数据库断言；
 * 带数据库的入口用内存 mock 的 prisma 驱动，断言它只 findUnique + update
 * 同一个 userId，从不 findFirst（按 unionId 找别的用户）、从不 delete。
 */
const dbMock = vi.hoisted(() => ({
	user: {
		findUnique: vi.fn(),
		update: vi.fn(),
		findFirst: vi.fn(),
		delete: vi.fn(),
		deleteMany: vi.fn(),
	},
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/logs", () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
	isWeChatAccount,
	resolveWeChatIdentityStamp,
	stampWeChatIdentityOnAccountCreate,
} from "@community/lib-server/auth/lib/wechat-identity-stamp";

const USER_ID = "user-new";
const UNION_ID = "unionid-abc";

const wechatAccount = (overrides: Record<string, unknown> = {}) => ({
	providerId: "wechat-pc",
	accountId: UNION_ID,
	userId: USER_ID,
	...overrides,
});

describe("isWeChatAccount（WX-AUTH-01）", () => {
	it.each(["wechat-pc", "wechat-mobile", "wechat-future"])(
		"%s 是微信 provider",
		(providerId) => {
			expect(isWeChatAccount({ providerId })).toBe(true);
		},
	);

	it.each([
		["credential", { providerId: "credential" }],
		["github", { providerId: "github" }],
		["空串", { providerId: "" }],
		["undefined", { providerId: undefined }],
		["null", { providerId: null }],
		["缺失", {}],
	])("%s 不是微信 provider", (_label, account) => {
		expect(isWeChatAccount(account)).toBe(false);
	});
});

describe("resolveWeChatIdentityStamp（WX-AUTH-01 · 纯策略：该给用户补哪些字段）", () => {
	it("微信账号 + 用户缺 wechatUnionId → 补上 accountId（unionid）", () => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(), { id: USER_ID }),
		).toEqual({ wechatUnionId: UNION_ID });
	});

	it("用户已有 wechatUnionId（无论是否相同）→ 不覆盖", () => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(), {
				id: USER_ID,
				wechatUnionId: UNION_ID,
			}),
		).toEqual({});
		expect(
			resolveWeChatIdentityStamp(wechatAccount(), {
				id: USER_ID,
				wechatUnionId: "unionid-other",
			}),
		).toEqual({});
	});

	it("空白字符串视为缺失，会被补上", () => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(), {
				id: USER_ID,
				wechatUnionId: "   ",
			}),
		).toEqual({ wechatUnionId: UNION_ID });
	});

	it.each([
		["credential", { providerId: "credential" }],
		["github", { providerId: "github" }],
		["undefined", { providerId: undefined }],
	])("非微信账号（%s）→ 不标记", (_label, overrides) => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(overrides), {
				id: USER_ID,
			}),
		).toEqual({});
	});

	it.each([
		["accountId 缺失", { accountId: undefined }],
		["accountId 为空串", { accountId: "" }],
		["userId 缺失", { userId: undefined }],
	])("%s → 不标记", (_label, overrides) => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(overrides), {
				id: USER_ID,
			}),
		).toEqual({});
	});

	it("传入的用户不是该账号所属用户 → 不标记（绝不写到别的用户上）", () => {
		expect(
			resolveWeChatIdentityStamp(wechatAccount(), { id: "user-other" }),
		).toEqual({});
	});
});

describe("resolveWeChatIdentityStamp · wechatOpenId（WX-AUTH-01）", () => {
	// user.wechatOpenId 是 JSAPI 支付的付款人 openid（events/orders.ts 与
	// payments/lib/wechat-prepare.ts 直接拿它下单），必须是服务号应用下的 openid。
	it("wechat-mobile 账号带 openid 且用户缺失 → 补上", () => {
		expect(
			resolveWeChatIdentityStamp(
				wechatAccount({
					providerId: "wechat-mobile",
					openid: "o-service",
				}),
				{ id: USER_ID },
			),
		).toEqual({ wechatUnionId: UNION_ID, wechatOpenId: "o-service" });
	});

	it("用户已有 wechatOpenId → 不覆盖", () => {
		expect(
			resolveWeChatIdentityStamp(
				wechatAccount({
					providerId: "wechat-mobile",
					openid: "o-service",
				}),
				{ id: USER_ID, wechatOpenId: "o-existing" },
			),
		).toEqual({ wechatUnionId: UNION_ID });
	});

	it("wechat-pc 账号即便带 openid 也不写入：那是网站应用的 openid，属另一个 appid", () => {
		expect(
			resolveWeChatIdentityStamp(
				wechatAccount({ providerId: "wechat-pc", openid: "o-website" }),
				{ id: USER_ID },
			),
		).toEqual({ wechatUnionId: UNION_ID });
	});

	it("账号上没有 openid 字段 → 只补 wechatUnionId（better-auth 1.4.18 的现状）", () => {
		expect(
			resolveWeChatIdentityStamp(
				wechatAccount({ providerId: "wechat-mobile" }),
				{ id: USER_ID },
			),
		).toEqual({ wechatUnionId: UNION_ID });
	});
});

describe("stampWeChatIdentityOnAccountCreate（WX-AUTH-01 · 带数据库的钩子入口）", () => {
	beforeEach(() => {
		for (const fn of Object.values(dbMock.user)) {
			fn.mockReset();
		}
		dbMock.user.findUnique.mockResolvedValue({
			id: USER_ID,
			wechatUnionId: null,
			wechatOpenId: null,
		});
		dbMock.user.update.mockImplementation(async (args) => ({
			id: args.where.id,
			...args.data,
		}));
	});

	it("微信账号 + 用户缺 unionId：只对该 userId 做一次 findUnique + 一次 update", async () => {
		await stampWeChatIdentityOnAccountCreate(wechatAccount());

		expect(dbMock.user.findUnique).toHaveBeenCalledTimes(1);
		expect(dbMock.user.findUnique).toHaveBeenCalledWith({
			where: { id: USER_ID },
			select: { id: true, wechatUnionId: true, wechatOpenId: true },
		});
		expect(dbMock.user.update).toHaveBeenCalledTimes(1);
		expect(dbMock.user.update).toHaveBeenCalledWith({
			where: { id: USER_ID },
			data: { wechatUnionId: UNION_ID },
		});
	});

	it("用户已有 unionId：不写库", async () => {
		dbMock.user.findUnique.mockResolvedValue({
			id: USER_ID,
			wechatUnionId: UNION_ID,
			wechatOpenId: null,
		});

		await stampWeChatIdentityOnAccountCreate(wechatAccount());

		expect(dbMock.user.update).not.toHaveBeenCalled();
	});

	/**
	 * 修复前的危险路径：按 unionId 找到「另一个用户」后改指 + 延迟删除。
	 * 现在即便库里确实存在同 unionId 的其他用户，钩子也既不查、也不改指、
	 * 更不删除——它根本不知道「别的用户」的存在。
	 */
	it("别的用户已持有相同 unionId：不按 unionId 找人、不改指、不删除任何用户", async () => {
		// 预置「另一个用户」：若钩子仍按 unionId 查找，findFirst 会返回它
		dbMock.user.findFirst.mockResolvedValue({
			id: "user-existing",
			wechatUnionId: UNION_ID,
		});
		const account = wechatAccount({ userId: "user-logged-in" });
		dbMock.user.findUnique.mockResolvedValue({
			id: "user-logged-in",
			wechatUnionId: null,
			wechatOpenId: null,
		});

		await stampWeChatIdentityOnAccountCreate(account);

		expect(dbMock.user.findFirst).not.toHaveBeenCalled();
		expect(dbMock.user.delete).not.toHaveBeenCalled();
		expect(dbMock.user.deleteMany).not.toHaveBeenCalled();
		// 账号行仍属于发起绑定的登录用户
		expect(account.userId).toBe("user-logged-in");
		expect(dbMock.user.update).toHaveBeenCalledTimes(1);
		expect(dbMock.user.update).toHaveBeenCalledWith({
			where: { id: "user-logged-in" },
			data: { wechatUnionId: UNION_ID },
		});
	});

	it("从不改写入参 account（better-auth 用同一个对象落库）", async () => {
		const account = Object.freeze(wechatAccount());

		await expect(
			stampWeChatIdentityOnAccountCreate(account),
		).resolves.toBeUndefined();

		expect(account.userId).toBe(USER_ID);
		expect(dbMock.user.update).toHaveBeenCalledWith({
			where: { id: USER_ID },
			data: { wechatUnionId: UNION_ID },
		});
	});

	it("所有 update 的 where.id 恒等于 account.userId", async () => {
		for (const providerId of ["wechat-pc", "wechat-mobile"]) {
			dbMock.user.update.mockClear();
			dbMock.user.findUnique.mockResolvedValue({
				id: "user-me",
				wechatUnionId: null,
				wechatOpenId: null,
			});

			await stampWeChatIdentityOnAccountCreate(
				wechatAccount({ providerId, userId: "user-me" }),
			);

			for (const call of dbMock.user.update.mock.calls) {
				expect(call[0].where.id).toBe("user-me");
			}
		}
	});

	it("非微信账号：不触达数据库", async () => {
		await stampWeChatIdentityOnAccountCreate(
			wechatAccount({ providerId: "credential" }),
		);

		expect(dbMock.user.findUnique).not.toHaveBeenCalled();
		expect(dbMock.user.update).not.toHaveBeenCalled();
	});

	it("用户行不存在：不写库、不抛错", async () => {
		dbMock.user.findUnique.mockResolvedValue(null);

		await expect(
			stampWeChatIdentityOnAccountCreate(wechatAccount()),
		).resolves.toBeUndefined();

		expect(dbMock.user.update).not.toHaveBeenCalled();
	});

	it("写库失败：吞掉异常（不得打断登录/绑定），不向上抛", async () => {
		dbMock.user.update.mockRejectedValue(
			new Error("P2002 unique violation"),
		);

		await expect(
			stampWeChatIdentityOnAccountCreate(wechatAccount()),
		).resolves.toBeUndefined();
	});

	it("读库失败：同样吞掉", async () => {
		dbMock.user.findUnique.mockRejectedValue(new Error("connection lost"));

		await expect(
			stampWeChatIdentityOnAccountCreate(wechatAccount()),
		).resolves.toBeUndefined();

		expect(dbMock.user.update).not.toHaveBeenCalled();
	});
});
