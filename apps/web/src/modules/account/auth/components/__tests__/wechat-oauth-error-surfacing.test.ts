import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * WX-AUTH-01：微信 OAuth「第一跳」失败不得静默。
 *
 * errorCallbackURL 只覆盖「到了回调之后」才出的错。而发起请求本身
 * （POST /sign-in/oauth2、/oauth2/link）也会失败——provider 未配置、未登录、
 * 限流等——此时根本不会产生回调，页面停在原地。better-auth 的客户端
 * （better-fetch）对非 2xx 不抛异常，只返回 { data: null, error: {...} }，
 * 所以只写 try/catch 捕不到。
 *
 * 修复前的调用方都在等 `result.redirect && result.url`，但 better-fetch 的
 * 返回值只有 { data, error }（@better-fetch/fetch index.js 的
 * `return { data: successContext.data, error: null }`），这两个字段恒为
 * undefined：成功时的跳转其实由 better-auth 客户端内置的 redirect 插件完成，
 * 失败时则什么都不发生。
 *
 * 为什么是「源码契约」：三个组件都依赖 NuqsAdapter / next/navigation /
 * better-auth client 等浏览器上下文，事件处理器无法在 node 环境的静态渲染
 * 里触发（仓内无 @testing-library/react）。构造器与 URL 生成已有行为断言
 * （auth-wechat-oauth-*.test.ts），这里只锁定调用方的接线。
 */
const here = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(here, "../../../../..");
const read = (rel: string) =>
	readFileSync(resolve(srcDir, rel.replace(/^src\//, "")), "utf8");

const readSource = (rel: string) => read(`src/${rel}`);

describe("微信 OAuth 第一跳失败透出（WX-AUTH-01）", () => {
	it("SocialSigninButton：请求出错时把用户送回带失败标记的登录页", () => {
		const src = readSource(
			"modules/account/auth/components/SocialSigninButton.tsx",
		);

		expect(src).toMatch(/if \(result\?\.error\) \{/);
		expect(src).toMatch(/buildWeChatOAuthErrorURL\(\s*redirectPath,?\s*\)/);
	});

	it("ConnectedAccountsBlock：请求出错时 toast 绑定失败", () => {
		const src = readSource(
			"modules/account/settings/components/ConnectedAccountsBlock.tsx",
		);

		expect(src).toMatch(/if \(result\?\.error\) \{/);
		expect(src).toMatch(/toast\.error\(/);
	});

	it("WeChatBindingPrompt：请求出错时 toast 绑定失败", () => {
		const src = readSource(
			"modules/public/events/components/WeChatBindingPrompt.tsx",
		);

		expect(src).toMatch(/if \(result\?\.error\) \{/);
		expect(src).toMatch(/toast\.error\(/);
	});

	it.each([
		"modules/account/auth/components/SocialSigninButton.tsx",
		"modules/account/settings/components/ConnectedAccountsBlock.tsx",
		"modules/public/events/components/WeChatBindingPrompt.tsx",
	])("%s 不再依赖恒假的 result.redirect && result.url", (rel) => {
		expect(readSource(rel)).not.toMatch(
			/result\?\.redirect && result\?\.url/,
		);
		expect(readSource(rel)).not.toMatch(/result\.redirect && result\.url/);
	});
});
