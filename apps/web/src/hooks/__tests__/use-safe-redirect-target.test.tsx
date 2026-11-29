// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resolveProfileRedirectTarget } from "@/lib/safe-redirect-path";

import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";

import { enableReactActEnvironment, mountClient } from "@/test/client-mount";

/**
 * TEAM-QR-01 安全跟进：客户端回跳参数的统一读取口 + 「资料完善后跳转」解析。
 *
 * useSafeRedirectTarget 是各登录 / 绑定 / 引导 / 创建页读取 redirectTo（或
 * returnTo）的唯一入口：读到的值已经过站内白名单校验，调用方拿到的字符串可以
 * 直接交给 router.replace / router.push。本文件用探针组件在 jsdom 下真实渲染
 * 验证 hook 行为；纯函数 resolveProfileRedirectTarget 直接单测。
 */

const slots = vi.hoisted(() => ({ query: "" }));

vi.mock("next/navigation", () => {
	const cache = new Map<string, URLSearchParams>();
	return {
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

interface ProbeProps {
	fallback: string;
	paramNames?: readonly string[];
}

function Probe({ fallback, paramNames }: ProbeProps) {
	const target = useSafeRedirectTarget({ fallback, paramNames });
	return <output data-testid="target">{target}</output>;
}

async function readTarget(props: ProbeProps) {
	const { container, unmount } = await mountClient(<Probe {...props} />);
	const text = container.querySelector('[data-testid="target"]')?.textContent;
	await unmount();
	return text ?? "";
}

const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123?from=qr";

beforeEach(() => {
	enableReactActEnvironment();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useSafeRedirectTarget · redirectTo", () => {
	it("未传 → 回落调用方给的默认落点", async () => {
		slots.query = "";
		expect(await readTarget({ fallback: "/events" })).toBe("/events");
	});

	it("站内相对路径（含 query 与路径段里的令牌）→ 原样返回", async () => {
		slots.query = `phoneNumber=%2B8613800000000&redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		expect(await readTarget({ fallback: "/events" })).toBe(JOIN_PAGE);
	});

	it.each([
		["绝对地址", "https://evil.example/phish"],
		["同源绝对地址也只收相对路径", "https://community.example/events"],
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["tab 注入", "/\t/evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
		["不以 / 开头", "events/x"],
		["空串", ""],
	])("非法形态（%s）→ 回落默认落点", async (_label, value) => {
		slots.query = `redirectTo=${encodeURIComponent(value)}`;
		expect(await readTarget({ fallback: "/events" })).toBe("/events");
	});

	it("各调用方的默认落点原样生效（不写死某个页面）", async () => {
		slots.query = `redirectTo=${encodeURIComponent("https://evil.example")}`;
		expect(await readTarget({ fallback: "/" })).toBe("/");
		expect(await readTarget({ fallback: "/projects" })).toBe("/projects");
	});

	it("默认落点本身不安全 → 回落根路径", async () => {
		slots.query = "";
		expect(await readTarget({ fallback: "https://evil.example" })).toBe(
			"/",
		);
	});
});

describe("useSafeRedirectTarget · 自定义参数名", () => {
	it('paramNames=["returnTo"] 读 returnTo 而不是 redirectTo', async () => {
		slots.query = `returnTo=${encodeURIComponent("/events/HgJ4A7Vw?tab=works")}&redirectTo=/ignored`;
		expect(
			await readTarget({
				fallback: "/projects",
				paramNames: ["returnTo"],
			}),
		).toBe("/events/HgJ4A7Vw?tab=works");
	});

	it("自定义参数名的非法值同样回落默认落点", async () => {
		slots.query = `returnTo=${encodeURIComponent("//evil.example/phish")}`;
		expect(
			await readTarget({
				fallback: "/projects",
				paramNames: ["returnTo"],
			}),
		).toBe("/projects");
	});

	it("多个参数名按顺序取第一个安全值", async () => {
		slots.query = `redirectTo=${encodeURIComponent("https://evil.example")}&callbackUrl=${encodeURIComponent("/me")}`;
		expect(
			await readTarget({
				fallback: "/events",
				paramNames: ["redirectTo", "callbackUrl"],
			}),
		).toBe("/me");
	});
});

describe("resolveProfileRedirectTarget · 资料完善后的跳转（路径或用户名）", () => {
	it("站内路径 → 原样作为跳转目标", () => {
		expect(resolveProfileRedirectTarget("/u/alice")).toBe("/u/alice");
		expect(resolveProfileRedirectTarget("/events/e1?tab=1")).toBe(
			"/events/e1?tab=1",
		);
	});

	it("裸用户名（不以 / 开头）→ /u/<用户名>（既有行为）", () => {
		expect(resolveProfileRedirectTarget("alice")).toBe("/u/alice");
	});

	it("不以 / 开头的任意值都只会得到 /u/… 站内路径，不可能离站", () => {
		// 旧实现同样把这些值当用户名；结果恒为同源路径，这里只钉「不离站」
		for (const value of [
			"javascript:alert(1)",
			"https://evil.example/phish",
			"alice?next=https://evil.example",
			"ali\\ce",
			"\t//evil.example",
		]) {
			const target = resolveProfileRedirectTarget(value);
			expect(target, JSON.stringify(value)).toMatch(/^\/u\//);
			expect(target, JSON.stringify(value)).not.toMatch(/^\/u\/\//);
		}
	});

	it("空值 → 不跳转", () => {
		expect(resolveProfileRedirectTarget(null)).toBeNull();
		expect(resolveProfileRedirectTarget(undefined)).toBeNull();
		expect(resolveProfileRedirectTarget("")).toBeNull();
	});

	// 以 / 开头却不过白名单的值：WHATWG 会解析成站外，必须拒绝
	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["tab 注入", "/\t/evil.example"],
	])("非法形态（%s）→ 不当跳转地址也不当用户名，不跳转", (_label, value) => {
		expect(resolveProfileRedirectTarget(value)).toBeNull();
	});
});
