import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-LAUNCH-01：微信临时账号并入原账号。
 *
 * 首次微信登录会新建一个占位邮箱、没有手机号的「临时账号」。绑定手机号时如果
 * 号码已有账号，要把临时账号并入原账号，而不是留下两个用户。本文件钉死：
 * - 什么样的账号才算可合并的临时账号（assessWeChatPlaceholder）；
 * - 合并前必须确认临时账号名下没有业务数据（user 的外键几乎全是级联删除，
 *   直接删用户行会把作品、报名一起删掉）；
 * - 合并的落库顺序：锁行重读 → 查业务数据 → 搬微信账号行 → 补 unionId →
 *   删会话 → 删账号 → 删用户；任何一步前置条件不满足都不得产生写操作。
 *
 * 带数据库的入口用内存 mock 的 prisma 事务，断言调用序列与参数；拼接出来的
 * 查询是否真的能在 Postgres 上跑通，由本地端到端验收覆盖（真实库 + 真实浏览器）。
 */

const { dbMock, txMock } = vi.hoisted(() => {
	const txMock = {
		$queryRaw: vi.fn(),
		account: {
			findMany: vi.fn(),
			updateMany: vi.fn(),
			deleteMany: vi.fn(),
		},
		notificationPreference: { deleteMany: vi.fn() },
		userEmailPreference: { deleteMany: vi.fn() },
		session: { deleteMany: vi.fn() },
		user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
	};
	return { dbMock: { $transaction: vi.fn() }, txMock };
});

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/logs", () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
	WeChatMergeError,
	assessWeChatPlaceholder,
	findFirstUserReference,
	isWeChatPlaceholderEmail,
	listUserReferences,
	mergeWeChatPlaceholderInto,
} from "@community/lib-server/auth/lib/wechat-account-merge";

const PLACEHOLDER_ID = "user-placeholder";
const TARGET_ID = "user-target";
const UNION_ID = "unionid_wx_001";

type LockRow = { id: string; email: string; phoneNumber: string | null };

/** 内存世界：两行用户、临时账号的账号行、引用 user 的外键、命中的业务数据 */
const world = {
	lockRows: [] as LockRow[],
	accounts: [] as Array<{ providerId: string; accountId: string }>,
	references: [] as Array<{ table: string; column: string }>,
	conflictRows: [] as Array<{ ref: string }>,
};

const placeholderRow = (overrides: Partial<LockRow> = {}): LockRow => ({
	id: PLACEHOLDER_ID,
	email: "abc123def456@wechat.app",
	phoneNumber: null,
	...overrides,
});

const targetRow = (): LockRow => ({
	id: TARGET_ID,
	email: "13800000000@sms.www.z-h-ai.com",
	phoneNumber: "+8613800000000",
});

const writeCalls = () =>
	[
		txMock.account.updateMany,
		txMock.user.update,
		txMock.notificationPreference.deleteMany,
		txMock.userEmailPreference.deleteMany,
		txMock.session.deleteMany,
		txMock.account.deleteMany,
		txMock.user.delete,
	].flatMap((mock) => mock.mock.calls);

async function expectMergeRejected(
	params: { placeholderId: string; targetUserId: string },
	code: string,
) {
	await expect(mergeWeChatPlaceholderInto(params)).rejects.toMatchObject({
		name: "WeChatMergeError",
		code,
	});
	expect(writeCalls()).toEqual([]);
}

beforeEach(() => {
	vi.clearAllMocks();
	world.lockRows = [placeholderRow(), targetRow()];
	world.accounts = [
		{ providerId: "wechat-pc", accountId: UNION_ID },
		{ providerId: "wechat-mobile", accountId: UNION_ID },
	];
	world.references = [
		{ table: "account", column: "userId" },
		{ table: "session", column: "userId" },
		{ table: "notification_preference", column: "userId" },
		{ table: "user_email_preference", column: "userId" },
		{ table: "project", column: "userId" },
		{ table: "event_registration", column: "userId" },
	];
	world.conflictRows = [];

	dbMock.$transaction.mockImplementation(
		async (run: (tx: typeof txMock) => unknown) => run(txMock),
	);
	txMock.$queryRaw.mockImplementation((strings: TemplateStringsArray) => {
		const sql = strings.join("?");
		if (sql.includes("FOR UPDATE")) {
			return world.lockRows;
		}
		if (sql.includes("pg_constraint")) {
			return world.references;
		}
		if (sql.includes('"refs"')) {
			return world.conflictRows;
		}
		throw new Error(`unexpected raw query: ${sql}`);
	});
	txMock.account.findMany.mockImplementation(async () => world.accounts);
	txMock.account.updateMany.mockResolvedValue({ count: 0 });
	txMock.account.deleteMany.mockResolvedValue({ count: 0 });
	txMock.session.deleteMany.mockResolvedValue({ count: 0 });
	txMock.user.findUnique.mockResolvedValue({ wechatUnionId: null });
	txMock.user.delete.mockResolvedValue({ id: PLACEHOLDER_ID });
});

describe("isWeChatPlaceholderEmail", () => {
	it.each([
		["abc@wechat.app", true],
		["  ABC@WeChat.App ", true],
		["abc@gmail.com", false],
		["x@wechat.app.evil.example（只是前缀像）", false],
		["wechat.app", false],
		["", false],
		[null, false],
		[undefined, false],
	])("%j → %j", (email, expected) => {
		expect(isWeChatPlaceholderEmail(email as string | null)).toBe(expected);
	});
});

describe("assessWeChatPlaceholder（纯策略）", () => {
	const wechatAccounts = [{ providerId: "wechat-pc", accountId: UNION_ID }];

	it("占位邮箱 + 无手机号 + 只有微信账号行 → 可合并", () => {
		expect(
			assessWeChatPlaceholder(
				{ email: "abc@wechat.app", phoneNumber: null },
				wechatAccounts,
			),
		).toEqual({ ok: true });
	});

	it("普通邮箱（真实账号）→ 不是临时账号", () => {
		expect(
			assessWeChatPlaceholder(
				{ email: "someone@example.com", phoneNumber: null },
				wechatAccounts,
			),
		).toEqual({ ok: false, code: "NOT_PLACEHOLDER" });
	});

	it("临时账号已经绑了手机号（上一步已挂上号码）→ 不再可合并", () => {
		expect(
			assessWeChatPlaceholder(
				{ email: "abc@wechat.app", phoneNumber: "+8613800000000" },
				wechatAccounts,
			),
		).toEqual({ ok: false, code: "PLACEHOLDER_HAS_PHONE" });
	});

	it("没有任何微信账号行 → 不动它", () => {
		expect(
			assessWeChatPlaceholder(
				{ email: "abc@wechat.app", phoneNumber: null },
				[],
			),
		).toEqual({ ok: false, code: "PLACEHOLDER_HAS_NO_WECHAT_ACCOUNT" });
	});

	it("除微信外还有别的登录方式（密码）→ 是真实账号，不能当临时账号删", () => {
		expect(
			assessWeChatPlaceholder(
				{ email: "abc@wechat.app", phoneNumber: null },
				[
					...wechatAccounts,
					{ providerId: "credential", accountId: PLACEHOLDER_ID },
				],
			),
		).toEqual({ ok: false, code: "PLACEHOLDER_HAS_OTHER_LOGIN_METHODS" });
	});
});

describe("引用 user 的外键清单", () => {
	it("account / session 与默认偏好表随合并显式处理，不算业务数据", async () => {
		const references = await listUserReferences(txMock as never);

		expect(references).toEqual([
			{ table: "project", column: "userId" },
			{ table: "event_registration", column: "userId" },
		]);
	});

	it("业务数据探测：一条查询覆盖全部外键列，用户 id 走参数，不含 account / session / 偏好表", async () => {
		txMock.$queryRaw.mockResolvedValueOnce([]);

		const businessReferences = world.references.filter(
			(reference) =>
				![
					"account",
					"session",
					"notification_preference",
					"user_email_preference",
				].includes(reference.table),
		);
		await findFirstUserReference(
			txMock as never,
			PLACEHOLDER_ID,
			businessReferences,
		);

		expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
		const [strings, built] = txMock.$queryRaw.mock.calls[0] as [
			TemplateStringsArray,
			{ sql: string; values: unknown[] },
		];
		// 外层：SELECT "ref" FROM ( … UNION ALL … ) LIMIT 1
		expect(strings.join("?")).toContain('SELECT "ref" FROM (?) "refs"');
		expect(strings.join("?")).toContain("LIMIT 1");
		// 每个外键列一个子查询：表名 / 列名来自数据库目录（直接拼进 SQL 文本），
		// 标签与用户 id 走参数；account / session 不在其中
		const sql = built.sql;
		expect(sql).toContain('FROM "project"');
		expect(sql).toContain('WHERE "userId" = ?');
		expect(sql).toContain('FROM "event_registration"');
		expect(sql.split("UNION ALL")).toHaveLength(2);
		expect(sql).not.toContain('"account"');
		expect(sql).not.toContain('"session"');
		expect(built.values).toEqual([
			"project.userId",
			PLACEHOLDER_ID,
			"event_registration.userId",
			PLACEHOLDER_ID,
		]);
	});

	it("命中时还原成 表名.列名；没有引用返回 null", async () => {
		txMock.$queryRaw.mockResolvedValueOnce([
			{ ref: "event_registration.userId" },
		]);

		expect(
			await findFirstUserReference(txMock as never, PLACEHOLDER_ID, [
				{ table: "event_registration", column: "userId" },
			]),
		).toEqual({ table: "event_registration", column: "userId" });

		txMock.$queryRaw.mockResolvedValueOnce([]);
		expect(
			await findFirstUserReference(txMock as never, PLACEHOLDER_ID, [
				{ table: "event_registration", column: "userId" },
			]),
		).toBeNull();
	});

	it("没有任何业务表时不发查询", async () => {
		expect(
			await findFirstUserReference(txMock as never, PLACEHOLDER_ID, []),
		).toBeNull();
		expect(txMock.$queryRaw).not.toHaveBeenCalled();
	});
});

describe("mergeWeChatPlaceholderInto（事务内的落库顺序）", () => {
	const params = { placeholderId: PLACEHOLDER_ID, targetUserId: TARGET_ID };

	it("同一个账号 → 不进事务", async () => {
		await expectMergeRejected(
			{ placeholderId: PLACEHOLDER_ID, targetUserId: PLACEHOLDER_ID },
			"SAME_ACCOUNT",
		);
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("并入成功：锁行重读 → 查业务数据 → 搬微信账号 → 补 unionId → 删会话/账号/用户", async () => {
		txMock.account.updateMany.mockResolvedValue({ count: 2 });

		await expect(mergeWeChatPlaceholderInto(params)).resolves.toEqual({
			movedAccounts: 2,
		});

		// 前置读取：锁行、账号行、外键清单、业务数据探测，全在写入之前
		expect(txMock.$queryRaw).toHaveBeenCalledTimes(3);
		expect(txMock.account.findMany).toHaveBeenCalledWith({
			where: { userId: PLACEHOLDER_ID },
			select: { providerId: true, accountId: true },
		});

		expect(txMock.account.updateMany).toHaveBeenCalledWith({
			where: {
				userId: PLACEHOLDER_ID,
				providerId: { startsWith: "wechat-" },
			},
			data: { userId: TARGET_ID },
		});
		// 只补空缺：原账号没有 unionId 才写
		expect(txMock.user.findUnique).toHaveBeenCalledWith({
			where: { id: TARGET_ID },
			select: { wechatUnionId: true },
		});
		expect(txMock.user.update).toHaveBeenCalledWith({
			where: { id: TARGET_ID },
			data: { wechatUnionId: UNION_ID },
		});
		expect(txMock.notificationPreference.deleteMany).toHaveBeenCalledWith({
			where: { userId: PLACEHOLDER_ID },
		});
		expect(txMock.userEmailPreference.deleteMany).toHaveBeenCalledWith({
			where: { userId: PLACEHOLDER_ID },
		});
		expect(txMock.session.deleteMany).toHaveBeenCalledWith({
			where: { userId: PLACEHOLDER_ID },
		});
		expect(txMock.account.deleteMany).toHaveBeenCalledWith({
			where: { userId: PLACEHOLDER_ID },
		});
		expect(txMock.user.delete).toHaveBeenCalledWith({
			where: { id: PLACEHOLDER_ID },
		});

		// 删除用户行是最后一步（偏好表显式删除在 user.delete 之前）
		const order = [
			txMock.account.updateMany.mock.invocationCallOrder[0],
			txMock.user.update.mock.invocationCallOrder[0],
			txMock.notificationPreference.deleteMany.mock
				.invocationCallOrder[0],
			txMock.userEmailPreference.deleteMany.mock.invocationCallOrder[0],
			txMock.session.deleteMany.mock.invocationCallOrder[0],
			txMock.account.deleteMany.mock.invocationCallOrder[0],
			txMock.user.delete.mock.invocationCallOrder[0],
		];
		expect(order).toEqual([...order].sort((a, b) => a - b));
	});

	it("原账号已有 wechatUnionId → 不覆盖", async () => {
		txMock.user.findUnique.mockResolvedValue({
			wechatUnionId: "unionid_older",
		});

		await mergeWeChatPlaceholderInto(params);

		expect(txMock.user.update).not.toHaveBeenCalled();
		expect(txMock.user.delete).toHaveBeenCalled();
	});

	it("临时账号名下有业务数据（报名 / 作品）→ 拒绝合并，零写入", async () => {
		world.conflictRows = [{ ref: "event_registration.userId" }];

		await expectMergeRejected(params, "PLACEHOLDER_HAS_DATA");
	});

	it("临时账号已不存在（并发下被另一次合并删掉）→ 拒绝，零写入", async () => {
		world.lockRows = [targetRow()];

		await expectMergeRejected(params, "PLACEHOLDER_GONE");
	});

	it("原账号不存在 → 拒绝，零写入", async () => {
		world.lockRows = [placeholderRow()];

		await expectMergeRejected(params, "TARGET_NOT_FOUND");
	});

	it("加锁后重读发现已不是临时账号（绑了手机号）→ 拒绝，零写入", async () => {
		world.lockRows = [
			placeholderRow({ phoneNumber: "+8613900000000" }),
			targetRow(),
		];

		await expectMergeRejected(params, "PLACEHOLDER_HAS_PHONE");
		// 不再去查业务数据
		expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
	});

	it("临时账号另有密码登录方式 → 拒绝，零写入", async () => {
		world.accounts = [
			{ providerId: "wechat-pc", accountId: UNION_ID },
			{ providerId: "credential", accountId: PLACEHOLDER_ID },
		];

		await expectMergeRejected(
			params,
			"PLACEHOLDER_HAS_OTHER_LOGIN_METHODS",
		);
	});

	it("WeChatMergeError 带错误码与可读消息", () => {
		const error = new WeChatMergeError(
			"PLACEHOLDER_HAS_DATA",
			"event_registration.userId",
		);

		expect(error.code).toBe("PLACEHOLDER_HAS_DATA");
		expect(error.name).toBe("WeChatMergeError");
		expect(error.message).toBe(
			"[WECHAT_MERGE] PLACEHOLDER_HAS_DATA: event_registration.userId",
		);
		expect(error).toBeInstanceOf(Error);
	});
});
