import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * WX-AUTH-01：auth.ts 账号创建钩子的接线契约。
 *
 * 行为断言在 auth-wechat-identity-stamp.test.ts（纯策略 + mock prisma）。
 * auth.ts 在模块加载时就执行 betterAuth({...})，仓内没有单测直接 import
 * 它（一律 vi.mock("@community/lib-server/auth")），所以这里锁定源码：
 * 修复前的「改指账号 + 延迟删除用户」不得回归。
 */
describe("auth.ts 账号钩子接线（WX-AUTH-01）", () => {
	const here = dirname(fileURLToPath(import.meta.url));
	const repoRoot = resolve(here, "../../../../../..");
	const authTs = readFileSync(
		resolve(repoRoot, "packages/lib-server/src/auth/auth.ts"),
		"utf8",
	);

	it("account.create 只挂 before，且就是身份标记入口", () => {
		expect(authTs).toMatch(
			/before:\s*stampWeChatIdentityOnAccountCreate,?\s*\}/,
		);
		expect(authTs).not.toMatch(
			/account:\s*\{\s*create:\s*\{[\s\S]*?\bafter:\s*async/,
		);
	});

	it("改指与延迟删除的残留不得回归", () => {
		expect(authTs).not.toContain("_duplicateUserIdToDelete");
		expect(authTs).not.toMatch(/account\.userId\s*=/);
		expect(authTs).not.toContain("Deleted duplicate user");
		expect(authTs).not.toContain("Marked duplicate user");
	});

	it("auth.ts 里不再有任何删除用户的调用", () => {
		expect(authTs).not.toMatch(/db\.user\.delete(Many)?\s*\(/);
	});
});
