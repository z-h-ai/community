/**
 * T-ACCT-V5-01 缺口 C：登录链路「写后回读」必须绕过 300s cookie cache。
 *
 * EmailLoginForm/PhoneVerifyForm 在 sendCardBack 流程里刚用
 * /api/profile/update 补完资料，随即 authClient.getSession() 回读
 * name/bio/userRoleString 判定资料完整度——普通调用命中 better-auth 的
 * 300s cookie cache，读到登录瞬间的旧值，把已补全的资料判成不完整，
 * 二次弹去 /me/edit。修复：这两处 getSession 传
 * { query: { disableCookieCache: true } }（与 SessionProvider
 * reloadSession 同款用法）。
 *
 * 为什么是「源码契约」而不是组件渲染测试：两文件 import 了
 * @account/* 别名模块，vitest.config.ts 的 alias 只覆盖 @ 与
 * @community/*，组件级 import 无法解析（见 profile-save-chain.test.ts
 * 同款说明）；断言锁定调用形态，回退任一处都会红灯。
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
// here = src/modules/account/auth/components/__tests__ → 上溯 5 级到 src/
const srcDir = resolve(here, "../../../../..");
const read = (rel: string) =>
	readFileSync(resolve(srcDir, rel.replace(/^src\//, "")), "utf8");

const REFETCH_FORM =
	/await\s+authClient\.getSession\(\s*\{\s*query:\s*\{\s*disableCookieCache:\s*true,?\s*\},?\s*\}\s*\)/;

describe("写后回读 getSession 绕过 cookie cache（T-ACCT-V5-01 缺口 C）", () => {
	it.each([
		[
			"EmailLoginForm",
			"src/modules/account/auth/components/EmailLoginForm.tsx",
		],
		[
			"PhoneVerifyForm",
			"src/modules/account/auth/components/PhoneVerifyForm.tsx",
		],
	])(
		"%s 的 checkProfileAndRedirect 使用 disableCookieCache 回读",
		(_name, rel) => {
			const src = read(rel);
			expect(src).toMatch(REFETCH_FORM);
			// 旧的裸调用（无参数）不得残留
			expect(src).not.toMatch(/authClient\.getSession\(\)/);
		},
	);

	it("文件内不存在其它裸 getSession 写后回读调用", () => {
		for (const rel of [
			"src/modules/account/auth/components/EmailLoginForm.tsx",
			"src/modules/account/auth/components/PhoneVerifyForm.tsx",
		]) {
			const bare =
				read(rel).match(/authClient\.getSession\(\s*\)/g) || [];
			expect(bare).toHaveLength(0);
		}
	});
});
