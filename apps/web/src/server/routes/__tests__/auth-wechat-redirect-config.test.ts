import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * WX-AUTH-01：auth.ts 里死掉的重定向配置必须移除。
 *
 * better-auth 1.4.18 没有 successRedirectTo / errorRedirectTo 这两个选项
 * （better-auth 与 @better-auth/core 的 dist 内零命中）。auth.ts 却靠它们
 * 表达「微信新用户去 /auth/bind-phone、失败回 /auth/login」的意图——因为
 * 类型被 `as any` 抹掉，这两个死选项一直没被编译器发现。真实行为是：所有
 * 微信用户都落到默认页，再由一个可跳过的客户端弹窗提示绑定。
 *
 * 真实行为现在由客户端请求体承载：newUserCallbackURL = /auth/bind-phone
 * （断言见 auth-wechat-oauth-requests.test.ts / auth-wechat-oauth-client.test.ts）。
 * 本文件锁定接线：死选项不得残留，登录入口必须把站内去向传给请求构造器。
 *
 * 为什么是「源码契约」：auth.ts 在模块加载时就执行 betterAuth({...})，
 * 仓内没有任何单测直接 import 它（一律 vi.mock("@community/lib-server/auth")）。
 */
const here = dirname(fileURLToPath(import.meta.url));
// here = apps/web/src/server/routes/__tests__ → 上溯 3 级到 apps/web/src
const webSrc = resolve(here, "../../..");
const repoRoot = resolve(webSrc, "../../..");

const authTs = readFileSync(
	resolve(repoRoot, "packages/lib-server/src/auth/auth.ts"),
	"utf8",
);
const socialButton = readFileSync(
	resolve(webSrc, "modules/account/auth/components/SocialSigninButton.tsx"),
	"utf8",
);

describe("auth.ts 不再携带 better-auth 不认识的重定向选项（WX-AUTH-01）", () => {
	it.each(["successRedirectTo", "errorRedirectTo"])(
		"死选项 %s 不再作为配置键出现（注释里说明其来历不受限）",
		(option) => {
			expect(authTs).not.toMatch(new RegExp(`^\\s*${option}\\s*:`, "m"));
		},
	);

	it("「注册 10 分钟内即视为新用户」的启发式已移除（改由库的 isRegister 判定）", () => {
		expect(authTs).not.toContain("isNewlyRegistered");
		expect(authTs).not.toContain("10 * 60 * 1000");
	});
});

describe("登录入口把站内去向传给请求构造器（WX-AUTH-01）", () => {
	it("两个环境的登录调用都传 redirectTo: redirectPath", () => {
		const callPattern =
			/signInWithWeChat(?:Mobile|PC)\(\{\s*callbackURL: callbackURL\.toString\(\),\s*redirectTo: redirectPath,?\s*\}\)/g;

		expect(socialButton.match(callPattern)).toHaveLength(2);
	});

	it("redirectPath 只接受站内路径：构造的 redirectTo=https://evil 不得成为去向", () => {
		expect(socialButton).toMatch(
			/toSitePath\(redirectTo\) \?\? config\.auth\.redirectAfterSignIn/,
		);
	});
});
