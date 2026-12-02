// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config } from "@community/config";

import {
	clickElement,
	enableReactActEnvironment,
	mountClient,
	stubResizeObserver,
	submitForm,
	typeInto,
} from "@/test/client-mount";

import { BindPhoneForm } from "../BindPhoneForm";

/**
 * WX-LAUNCH-01：绑定手机号页在「微信首次登录」下的行为。
 *
 * 第一次用微信登录拿到的是占位邮箱、没有手机号的临时账号。这个登录态下页面
 * 必须：不能「暂时跳过」（跳过就留下只有微信的账号，之后再用手机号登录又会
 * 建一个）；验证走专用接口 /api/auth/wechat/bind-phone，由服务端决定「挂到
 * 当前账号」还是「并入原账号」；并入成功 / 未完成各有明确提示。
 * 普通账号（非临时账号）打开本页的行为不变：仍可跳过。
 *
 * 真实渲染（jsdom + createRoot + act），驱动真实的输入与提交事件。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	user: null as Record<string, unknown> | null,
	loaded: true,
	reloadSession: vi.fn(),
	sendPhoneOTP: vi.fn(),
	bindPhone: vi.fn(),
	bindEmail: vi.fn(),
	signOut: vi.fn(),
	locationReplace: vi.fn(),
}));

vi.mock("next/navigation", () => {
	const cache = new Map<string, URLSearchParams>();
	const router = {
		push: slots.push,
		replace: slots.replace,
		refresh: vi.fn(),
		back: vi.fn(),
		forward: vi.fn(),
		prefetch: vi.fn(),
	};
	return {
		useRouter: () => router,
		usePathname: () => "/auth/bind-phone",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

vi.mock("../../hooks/use-session", () => ({
	useSession: () => ({
		user: slots.user,
		loaded: slots.loaded,
		reloadSession: slots.reloadSession,
	}),
}));

vi.mock("@account/auth/lib/api", () => ({
	sessionQueryKey: ["session"],
}));

vi.mock("@community/lib-client/auth/phone-api", () => ({
	sendPhoneOTP: slots.sendPhoneOTP,
	verifyPhoneOTP: vi.fn(),
}));

vi.mock("@community/lib-client/auth/wechat-bind-api", () => ({
	bindWeChatPlaceholderByPhone: slots.bindPhone,
	bindWeChatPlaceholderByEmail: slots.bindEmail,
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: {
		signOut: slots.signOut,
	},
}));

vi.mock("@community/lib-client/error/handler", () => ({
	AppErrorHandler: {
		handleRateLimitError: () => null,
		showErrorToast: vi.fn(),
		createError: vi.fn(),
	},
	ErrorType: { RATE_LIMIT: "RATE_LIMIT" },
}));

vi.mock("@community/ui/ui/phone-input", () => ({
	PhoneInput: (props: Record<string, unknown>) =>
		React.createElement("input", {
			"data-testid": "phone-input-stub",
			value: props.value as string,
			onChange:
				props.onChange as React.ChangeEventHandler<HTMLInputElement>,
		}),
}));

// 验证码槽位组件依赖焦点管理与 ResizeObserver；这里只需要一个能输入 6 位的框
vi.mock("@community/ui/ui/input-otp", () => ({
	InputOTP: (props: Record<string, unknown>) =>
		React.createElement("input", {
			"data-testid": "otp-input-stub",
			value: props.value as string,
			onChange:
				props.onChange as React.ChangeEventHandler<HTMLInputElement>,
		}),
	InputOTPGroup: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	InputOTPSlot: () => null,
}));

vi.mock("../PhoneNumberConflictActions", () => ({
	PhoneNumberConflictActions: () => null,
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("nprogress", () => ({
	default: { start: vi.fn(), done: vi.fn(), configure: vi.fn() },
}));

const DEFAULT = config.auth.redirectAfterSignIn;
const PHONE = "+8613800000000";

/** 微信首次登录的临时账号：占位邮箱、没有手机号 */
const WECHAT_PLACEHOLDER = {
	id: "user-placeholder",
	email: "abc123def456@wechat.app",
	phoneNumber: null,
};
/** 并入之后的登录态：原账号（已有手机号） */
const ORIGINAL_ACCOUNT_WITH_PHONE = {
	id: "user-original",
	email: "13800000000@sms.www.z-h-ai.com",
	phoneNumber: "+8613800000000",
	phoneNumberVerified: true,
};
/** 没有手机号的普通账号（例如邮箱注册） */
const EMAIL_USER_WITHOUT_PHONE = {
	id: "user-email",
	email: "organizer@example.com",
	phoneNumber: null,
};

function mountForm() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return mountClient(
		<QueryClientProvider client={queryClient}>
			<BindPhoneForm />
		</QueryClientProvider>,
	);
}

const replaceTargets = () => slots.replace.mock.calls.map((call) => call[0]);

/** 微信首次登录流程的离开方式是整页跳转（window.location.replace） */
const leaveTargets = () =>
	slots.locationReplace.mock.calls.map((call) => call[0]);

/**
 * jsdom 不实现导航，location.replace 只会在控制台报 not implemented。
 * 这里把 window.location 换成带替身的对象，返回还原函数。
 */
function stubLocationReplace() {
	const original = window.location;
	const assign = (value: unknown) =>
		Object.defineProperty(window, "location", {
			configurable: true,
			enumerable: true,
			writable: true,
			value,
		});
	assign({
		...original,
		href: original.href,
		replace: slots.locationReplace,
	});
	return () => assign(original);
}

/** 成功提示后的延迟跳转是 2 秒 */
const waitForLeave = () => new Promise((resolve) => setTimeout(resolve, 2200));

const buttonByText = (container: HTMLElement, text: string) =>
	Array.from(container.querySelectorAll("button")).find((button) =>
		button.textContent?.includes(text),
	);

/** 输入手机号并提交（发送验证码），再输入 6 位验证码，返回表单元素 */
async function reachOtpStep(container: HTMLElement) {
	await typeInto(
		container.querySelector('[data-testid="phone-input-stub"]') as Element,
		PHONE,
	);
	const form = container.querySelector("form") as HTMLFormElement;
	await submitForm(form);
	expect(slots.sendPhoneOTP).toHaveBeenCalledWith(PHONE, "VERIFY");
	await typeInto(
		container.querySelector('[data-testid="otp-input-stub"]') as Element,
		"123456",
	);
	return container.querySelector("form") as HTMLFormElement;
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.user = null;
	slots.loaded = true;
	slots.reloadSession.mockReset();
	slots.signOut.mockReset();
	slots.sendPhoneOTP.mockResolvedValue({});
	slots.bindPhone.mockResolvedValue({
		data: { merged: false, userId: "user-x" },
	});
	slots.bindEmail.mockResolvedValue({
		data: { merged: true, userId: "user-x" },
	});
	restore = [
		enableReactActEnvironment(),
		stubResizeObserver(),
		stubLocationReplace(),
	];
});

afterEach(() => {
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("BindPhoneForm · 微信首次登录：不能跳过", () => {
	it("临时账号：没有「暂时跳过」，文案换成首次登录说明，并给出邮箱账号绑定入口", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		const { container, unmount } = await mountForm();

		expect(
			buttonByText(container, "auth.bindPhone.skipForNow"),
		).toBeUndefined();
		expect(container.textContent).toContain(
			"auth.bindPhone.wechatFirstLoginSubtitle",
		);
		expect(container.textContent).not.toContain("auth.bindPhone.subtitle");
		expect(
			buttonByText(container, "auth.bindPhone.bindWithEmailToggle"),
		).toBeDefined();

		await unmount();
	});

	it("普通账号（没有手机号的邮箱账号）：仍可暂时跳过（既有行为不变）", async () => {
		slots.user = EMAIL_USER_WITHOUT_PHONE;
		const { container, unmount } = await mountForm();

		const skip = buttonByText(container, "auth.bindPhone.skipForNow");
		expect(skip).toBeDefined();
		await clickElement(skip as Element);

		expect(replaceTargets()).toEqual([DEFAULT]);
		expect(container.textContent).toContain("auth.bindPhone.subtitle");

		await unmount();
	});
});

describe("BindPhoneForm · 微信首次登录：验证码走专用接口", () => {
	it("手机号已有账号、并入成功 → 提示已合并到原账号，稍后整页回到去向（不走路由缓存）", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		slots.bindPhone.mockResolvedValue({
			data: { merged: true, userId: "user-x" },
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(slots.bindPhone).toHaveBeenCalledWith({
			phoneNumber: PHONE,
			code: "123456",
		});
		expect(slots.reloadSession).toHaveBeenCalled();
		expect(container.textContent).toContain(
			"auth.bindPhone.mergedIntoExisting",
		);
		// 提示期间不跳
		expect(leaveTargets()).toEqual([]);

		// 2026-12-02 线上：绑定页上各链接的预取被闸门改写成「回绑定页」并留在路由缓存里，
		// router.replace 命中缓存原地不动。离开必须是整页跳转。
		await waitForLeave();
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);
		expect(replaceTargets()).toEqual([]);

		await unmount();
	});

	it("并入成功、登录态换成原账号后：先展示结果提示，页面仍是首次登录形态，再整页回到去向", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		slots.bindPhone.mockResolvedValue({
			data: { merged: true, userId: "user-original" },
		});
		// 真实环境里 reloadSession 之后，会话里的用户就是原账号（有手机号）
		slots.reloadSession.mockImplementation(async () => {
			slots.user = ORIGINAL_ACCOUNT_WITH_PHONE;
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(container.textContent).toContain(
			"auth.bindPhone.mergedIntoExisting",
		);
		expect(container.textContent).toContain(
			"auth.bindPhone.wechatFirstLoginSubtitle",
		);
		expect(container.textContent).not.toContain("auth.bindPhone.subtitle");
		expect(
			buttonByText(container, "auth.bindPhone.skipForNow"),
		).toBeUndefined();
		// 原账号已有手机号，但页面守卫不能抢在结果提示之前把人带走
		expect(leaveTargets()).toEqual([]);
		expect(replaceTargets()).toEqual([]);
		// 万一自动跳转没发生，提示里有原生链接可以点
		const fallback = container.querySelector(
			'a[href="/events/HgJ4A7Vw"]',
		) as HTMLAnchorElement | null;
		expect(fallback?.textContent).toBe("auth.bindPhone.redirectNow");

		await waitForLeave();
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);

		await unmount();
	});

	it("手机号没有账号（挂到当前账号）→ 普通绑定成功提示，不说「已合并」", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.bindPhone.mockResolvedValue({
			data: { merged: false, userId: "user-placeholder" },
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(container.textContent).toContain(
			"auth.bindPhone.bindingSuccess",
		);
		expect(container.textContent).not.toContain(
			"auth.bindPhone.mergedIntoExisting",
		);

		// 同样在成功提示后回到去向（没带 redirectTo → 默认落点）
		await waitForLeave();
		expect(leaveTargets()).toEqual([DEFAULT]);

		await unmount();
	});

	it("验证码错误 → 验证码框与整页都提示，不刷新会话、不跳转", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.bindPhone.mockResolvedValue({
			error: { code: "INVALID_OTP", message: "Invalid OTP" },
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(container.textContent).toContain(
			"auth.bindPhone.errors.codeExpiredOrIncorrect",
		);
		expect(slots.reloadSession).not.toHaveBeenCalled();
		expect(leaveTargets()).toEqual([]);

		await unmount();
	});

	it("已登录原账号但临时账号没能并入 → 停下说明原因，点「继续」才整页跳转", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		slots.bindPhone.mockResolvedValue({
			data: {
				merged: false,
				userId: "user-x",
				mergeError: "PLACEHOLDER_HAS_DATA",
			},
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(container.textContent).toContain(
			"auth.bindPhone.mergeBlockedHasData",
		);
		expect(leaveTargets()).toEqual([]);

		await clickElement(
			buttonByText(container, "auth.bindPhone.mergeContinue") as Element,
		);

		expect(
			buttonByText(container, "auth.bindPhone.mergeContinue"),
		).toBeUndefined();
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);
		expect(replaceTargets()).toEqual([]);

		await unmount();
	});

	it("reloadSession 偶发抛错 → 不覆盖已成功的绑定，仍显示提示并跳转", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		slots.bindPhone.mockResolvedValue({
			data: { merged: true, userId: "user-original" },
		});
		slots.reloadSession.mockRejectedValueOnce(new Error("transient"));
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(container.textContent).toContain(
			"auth.bindPhone.mergedIntoExisting",
		);
		expect(container.textContent).not.toContain(
			"auth.bindPhone.errors.bindingFailed",
		);

		await waitForLeave();
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);

		await unmount();
	});

	it("点「退出当前微信」→ 调用 signOut 后整页去登录页（不走被污染的路由缓存）", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.signOut.mockImplementationOnce(
			({
				fetchOptions,
			}: {
				fetchOptions?: { onSuccess?: () => void };
			}) => {
				fetchOptions?.onSuccess?.();
			},
		);
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.signOutAndUseOtherLogin",
			) as Element,
		);

		expect(slots.signOut).toHaveBeenCalledTimes(1);
		expect(leaveTargets()).toEqual(["/auth/login"]);
		expect(replaceTargets()).toEqual([]);

		await unmount();
	});

	it("登录态已失效 → 整页回登录页", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.bindPhone.mockResolvedValue({
			error: { code: "UNAUTHENTICATED", message: "unauthenticated" },
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));

		expect(leaveTargets()).toEqual(["/auth/login"]);

		await unmount();
	});
});

describe("BindPhoneForm · 微信首次登录：用邮箱账号绑定", () => {
	it("展开后提交邮箱密码（独立 form，不触发手机号表单）→ 展示合并提示后回到去向", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailToggle",
			) as Element,
		);
		// 邮箱绑定拥有独立的 <form>，不嵌套在手机号 <form> 内
		const forms = container.querySelectorAll("form");
		expect(forms).toHaveLength(2);
		const inputs = container.querySelectorAll("input");
		expect(inputs).toHaveLength(3); // 手机号 + 邮箱 + 密码
		await typeInto(inputs[1], "organizer@example.com");
		await typeInto(inputs[2], "correct horse");

		await submitForm(forms[1] as HTMLFormElement);

		expect(slots.sendPhoneOTP).not.toHaveBeenCalled();
		expect(slots.bindEmail).toHaveBeenCalledWith({
			email: "organizer@example.com",
			password: "correct horse",
		});
		expect(container.textContent).toContain(
			"auth.bindPhone.mergedIntoExisting",
		);

		await waitForLeave();
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);
		expect(replaceTargets()).toEqual([]);

		await unmount();
	});

	it("邮箱绑定返回 mergeError → 停下说明原因，点「继续」才整页跳转（不吞错误）", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("/events/HgJ4A7Vw")}`;
		slots.bindEmail.mockResolvedValue({
			data: {
				merged: false,
				userId: "user-email",
				mergeError: "PLACEHOLDER_HAS_DATA",
			},
		});
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailToggle",
			) as Element,
		);
		const inputs = container.querySelectorAll("input");
		await typeInto(inputs[1], "organizer@example.com");
		await typeInto(inputs[2], "correct horse");
		await submitForm(
			container.querySelectorAll("form")[1] as HTMLFormElement,
		);

		expect(container.textContent).toContain(
			"auth.bindPhone.mergeBlockedHasData",
		);
		expect(leaveTargets()).toEqual([]);

		await clickElement(
			buttonByText(container, "auth.bindPhone.mergeContinue") as Element,
		);
		expect(leaveTargets()).toEqual(["/events/HgJ4A7Vw"]);

		await unmount();
	});

	it("邮箱账号开启两步验证 → 原地给出专门说明，不跳转、不登出", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.bindEmail.mockResolvedValue({
			error: {
				code: "TWO_FACTOR_REQUIRED",
				message: "TWO_FACTOR_REQUIRED",
			},
		});
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailToggle",
			) as Element,
		);
		const inputs = container.querySelectorAll("input");
		await typeInto(inputs[1], "2fa@example.com");
		await typeInto(inputs[2], "correct horse");
		await submitForm(
			container.querySelectorAll("form")[1] as HTMLFormElement,
		);

		expect(container.textContent).toContain(
			"auth.bindPhone.errors.twoFactorRequired",
		);
		expect(leaveTargets()).toEqual([]);

		await unmount();
	});

	it("邮箱或密码错误 → 原地提示，不跳转", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.bindEmail.mockResolvedValue({
			error: {
				code: "INVALID_CREDENTIALS",
				message: "invalid email or password",
			},
		});
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailToggle",
			) as Element,
		);
		const inputs = container.querySelectorAll("input");
		await typeInto(inputs[1], "organizer@example.com");
		await typeInto(inputs[2], "wrong");
		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailSubmit",
			) as Element,
		);

		expect(container.textContent).toContain(
			"auth.bindPhone.errors.emailOrPasswordWrong",
		);
		expect(leaveTargets()).toEqual([]);

		await unmount();
	});

	it("留空不提交", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		const { container, unmount } = await mountForm();

		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailToggle",
			) as Element,
		);
		await clickElement(
			buttonByText(
				container,
				"auth.bindPhone.bindWithEmailSubmit",
			) as Element,
		);

		expect(slots.bindEmail).not.toHaveBeenCalled();

		await unmount();
	});
});

describe("BindPhoneForm · 回跳目标只接受站内路径（微信首次登录同样适用）", () => {
	it("站外 redirectTo → 回落默认落点", async () => {
		slots.user = WECHAT_PLACEHOLDER;
		slots.query = `redirectTo=${encodeURIComponent("https://evil.example/phish")}`;
		slots.bindPhone.mockResolvedValue({
			data: { merged: true, userId: "user-x" },
		});
		const { container, unmount } = await mountForm();

		await submitForm(await reachOtpStep(container));
		await waitForLeave();

		expect(leaveTargets()).toEqual([DEFAULT]);

		await unmount();
	});
});
