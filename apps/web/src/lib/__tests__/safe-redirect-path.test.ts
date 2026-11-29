import { describe, expect, it } from "vitest";

import {
	isSafeRedirectPath,
	pickSafeRedirectPath,
} from "../safe-redirect-path";

// TEAM-QR-01：登录回跳地址白名单校验（纯函数）。
//
// proxy.ts 的 /auth 分支把 ?redirectTo= / ?callbackUrl= 原样拼进
// `new URL(redirectUrl, origin)` 后 307——攻击者构造
// /auth/login?redirectTo=https://evil.com 即可把已登录用户带离本站（开放重定向）。
// 入队链接依赖这条回跳链（扫码 → 登录 → 回到入队页），故在此收口：
// 只接受「以单个 / 开头的站内相对路径」。

describe("isSafeRedirectPath", () => {
	it("站内相对路径 → 放行（含 query / hash / 中文 / 编码段）", () => {
		for (const value of [
			"/",
			"/events",
			"/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123",
			"/events/HgJ4A7Vw/submissions?tab=mine&sort=votes#top",
			"/events/%E8%8A%B1%E7%81%AB?page=1",
			"/a/b/../../c",
		]) {
			expect(isSafeRedirectPath(value), value).toBe(true);
		}
	});

	it("绝对 URL / 协议相对 URL → 拒绝", () => {
		for (const value of [
			"https://evil.com",
			"http://community.example/events",
			"//evil.com",
			"///evil.com",
			"//community.example/events",
			"javascript:alert(1)",
			"data:text/html,<script>alert(1)</script>",
		]) {
			expect(isSafeRedirectPath(value), value).toBe(false);
		}
	});

	it("反斜杠 → 拒绝（WHATWG URL 把 \\ 当 /，/\\evil.com 等价 //evil.com）", () => {
		for (const value of [
			"/\\evil.com",
			"\\\\evil.com",
			"/events\\x",
			"/a\\..\\b",
		]) {
			expect(isSafeRedirectPath(value), JSON.stringify(value)).toBe(
				false,
			);
		}
	});

	it("控制字符 / 制表换行 → 拒绝（URL 解析会先剥掉 tab/换行，/\\t/evil.com 变 //evil.com）", () => {
		for (const value of [
			"/\t/evil.com",
			"/\n/evil.com",
			"/\r\n/evil.com",
			"/events\u0000",
			"/events\u007F",
		]) {
			expect(isSafeRedirectPath(value), JSON.stringify(value)).toBe(
				false,
			);
		}
	});

	it("不以 / 开头、空值、空白包裹 → 拒绝", () => {
		for (const value of [
			"",
			"events",
			"events/x",
			"?tab=1",
			"#top",
			" /events",
			"/events ",
			"\t/events",
		]) {
			expect(isSafeRedirectPath(value), JSON.stringify(value)).toBe(
				false,
			);
		}
	});

	it("非字符串 → 拒绝", () => {
		expect(isSafeRedirectPath(null)).toBe(false);
		expect(isSafeRedirectPath(undefined)).toBe(false);
		expect(isSafeRedirectPath(0)).toBe(false);
	});
});

describe("pickSafeRedirectPath", () => {
	const FALLBACK = "/events";

	it("按顺序取第一个安全值；全部不安全 → 回落默认值", () => {
		expect(pickSafeRedirectPath(["/a", "/b"], FALLBACK)).toBe("/a");
		expect(pickSafeRedirectPath([null, undefined, "/b"], FALLBACK)).toBe(
			"/b",
		);
		expect(
			pickSafeRedirectPath(["https://evil.com", "//evil.com"], FALLBACK),
		).toBe(FALLBACK);
		expect(pickSafeRedirectPath([], FALLBACK)).toBe(FALLBACK);
	});

	it("默认值本身不安全时回落到根路径（防御性，不把风险带出去）", () => {
		expect(pickSafeRedirectPath([], "https://evil.com")).toBe("/");
	});
});
