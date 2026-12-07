import { describe, expect, it, vi } from "vitest";

/**
 * HH-ITER-R1-A6：手机号桥接合并时，临时账号的微信昵称/头像是目标账号
 * 唯一的真实资料来源，删号前必须迁移（目标账号为占位名时）。
 *
 * 只测合并事务里的纯策略（占位名判定 + 迁移决策）；mergeWeChatPlaceholderInto
 * 本体依赖 Prisma 事务行锁，链路级行为不在单测范围。
 */

vi.mock("@community/lib-server/database", () => ({
	db: {},
}));

vi.mock("@community/lib-server/logs", () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
	isWeChatPlaceholderUserName,
	resolveWeChatProfileMigration,
} from "../wechat-account-merge";

describe("isWeChatPlaceholderUserName", () => {
	it.each([
		["", true],
		["   ", true],
		[null, true],
		[undefined, true],
		// 手机号验证注册的默认名（auth.ts getTempName）
		["用户1234", true],
		// 与临时账号占位邮箱本地部分同源生成的默认名
		["a1b2c3d4e5f6", true],
	])("treats %j as placeholder name", (name, expected) => {
		expect(
			isWeChatPlaceholderUserName(name, "a1b2c3d4e5f6@wechat.app"),
		).toBe(expected);
	});

	it.each([["张三"], ["Zhang San"], ["用户一"], ["用户12345"]])(
		"treats %j as a real name (no override)",
		(name) => {
			expect(
				isWeChatPlaceholderUserName(name, "a1b2c3d4e5f6@wechat.app"),
			).toBe(false);
		},
	);
});

describe("resolveWeChatProfileMigration", () => {
	const placeholder = {
		name: "现场微信昵称",
		image: "https://wx.qlogo.cn/132.jpg",
	};

	it("migrates name+image when target has a placeholder name", () => {
		expect(
			resolveWeChatProfileMigration(
				{ name: "用户1234", image: null },
				placeholder,
				"a1b2c3d4e5f6@wechat.app",
			),
		).toEqual({
			name: "现场微信昵称",
			image: "https://wx.qlogo.cn/132.jpg",
		});
	});

	it("migrates nothing when target already has a real name", () => {
		expect(
			resolveWeChatProfileMigration(
				{ name: "张三", image: null },
				placeholder,
				"a1b2c3d4e5f6@wechat.app",
			),
		).toBeNull();
	});

	it("skips empty fields on the placeholder instead of writing blanks", () => {
		expect(
			resolveWeChatProfileMigration(
				{ name: "   ", image: null },
				{ name: "  ", image: "" },
				"a1b2c3d4e5f6@wechat.app",
			),
		).toBeNull();
	});

	it("keeps real names even when the target image is missing", () => {
		expect(
			resolveWeChatProfileMigration(
				{ name: "李四", image: null },
				placeholder,
				"a1b2c3d4e5f6@wechat.app",
			),
		).toBeNull();
	});
});
