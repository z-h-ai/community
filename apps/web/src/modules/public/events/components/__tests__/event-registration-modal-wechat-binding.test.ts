import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * WX-AUTH-01：EventRegistrationModal 的「绑定微信」引导弹窗随微信登录总开关收口。
 *
 * 为什么是「源码契约」而不是组件渲染测试：该文件 import 了大量 @account/* /
 * @shared/* 别名模块，vitest.config.ts 的 alias 只覆盖 @ 与 @community/*，
 * 组件级 import 无法解析（见 login-session-refetch.test.ts 同款说明）。弹窗
 * 组件自身的闸门行为断言在 wechat-binding-prompt.test.tsx；这里锁定接线。
 *
 * 接线红线：`WECHAT_OPENID_REQUIRED` 的处理块里有两个分支——
 *  1. 小程序环境的 bind-token 支付恢复（MINI_BIND_RECOVERY，生产在用的 JSAPI
 *     支付链路，与微信登录无关）；
 *  2. 其它环境的 OAuth 绑定引导弹窗。
 * 开关只能收住第 2 支。把整块判断换成带开关的函数会让第 1 支在开关关闭
 * （默认）时失效，等于用「关闭微信登录」误伤线上小程序支付。
 */
const here = dirname(fileURLToPath(import.meta.url));
const modalSource = readFileSync(
	resolve(here, "../EventRegistrationModal.tsx"),
	"utf8",
);

describe("EventRegistrationModal 绑定引导接线（WX-AUTH-01）", () => {
	it("从 oauth-providers 引入微信登录总开关", () => {
		expect(modalSource).toMatch(
			/import \{ WECHAT_LOGIN_ENABLED \} from "@account\/auth\/constants\/oauth-providers";/,
		);
	});

	it("「缺 OpenID」的检测条件保持原样，不带开关", () => {
		expect(modalSource).toMatch(
			/const shouldPromptWechatBinding =\s*errorPayload\.code === "WECHAT_OPENID_REQUIRED" \|\|\s*errorMessage\.toLowerCase\(\)\.includes\("openid"\);/,
		);
	});

	it("小程序 bind-token 恢复分支是检测块的首个语句，位于任何开关判断之前", () => {
		expect(modalSource).toMatch(
			/if \(shouldPromptWechatBinding\) \{\s*if \(clientContext\.environmentType === "miniprogram"\) \{/,
		);

		const blockStart = modalSource.indexOf(
			"if (shouldPromptWechatBinding) {",
		);
		const miniProgramBranch = modalSource.indexOf(
			'if (clientContext.environmentType === "miniprogram") {',
			blockStart,
		);
		const headOfBlock = modalSource.slice(blockStart, miniProgramBranch);

		expect(headOfBlock).not.toContain("WECHAT_LOGIN_ENABLED");
		expect(headOfBlock).not.toContain("shouldOfferWeChatBinding");
	});

	it("开关只包住弹窗的打开动作（关闭时落到下方 throw，报错仍可见）", () => {
		expect(modalSource).toMatch(
			/if \(WECHAT_LOGIN_ENABLED\) \{\s*setWechatBindingMessage\(errorMessage\);\s*setWechatBindingOpen\(true\);\s*return;\s*\}/,
		);
		// 不受开关保护的裸打开不得残留
		expect(modalSource).not.toMatch(
			/\n\t+setWechatBindingOpen\(true\);\n\t+return;\n\t+\}\n\t+if \(errorPayload\.code === "MINI_PROGRAM_BRIDGE_REQUIRED"\)/,
		);
	});
});
