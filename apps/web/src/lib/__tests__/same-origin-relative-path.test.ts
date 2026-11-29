import { describe, expect, it } from "vitest";

import { toSameOriginRelativePath } from "../safe-redirect-path";

// TEAM-QR-01 回归修复：把「站内绝对地址」归一成相对路径的纯函数。
//
// 用途：凡是用 window.location.href 这类「带 origin 的当前页地址」拼回跳参数的地方
// （如相册页「去登录」），先经本函数归一。proxy 的回跳白名单只收相对路径，
// 绝对地址（哪怕是同源）会被整体丢弃。同源判定按 URL 规范化后的 origin 精确比较
// （scheme + host + port），不做前缀匹配，不接受 userinfo。

const ORIGIN = "https://community.example";

describe("toSameOriginRelativePath · 同源绝对地址 → 相对路径", () => {
	it("path + query + hash 原样保留，不带 origin", () => {
		expect(
			toSameOriginRelativePath(
				`${ORIGIN}/events/HgJ4A7Vw/photos?tab=mine#grid`,
				ORIGIN,
			),
		).toBe("/events/HgJ4A7Vw/photos?tab=mine#grid");
	});

	it("已编码的路径段不被二次改写", () => {
		expect(
			toSameOriginRelativePath(
				`${ORIGIN}/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123?from=qr`,
				ORIGIN,
			),
		).toBe("/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123?from=qr");
	});

	it("端口参与同源比较：同端口 → 相对路径", () => {
		expect(
			toSameOriginRelativePath(
				"http://localhost:8999/events/e1/photos",
				"http://localhost:8999",
			),
		).toBe("/events/e1/photos");
	});

	it("缺省端口与显式端口视为同源（按规范化后的 origin 比较）", () => {
		expect(toSameOriginRelativePath(`${ORIGIN}:443/x`, ORIGIN)).toBe("/x");
	});
});

describe("toSameOriginRelativePath · 形似同源一律拒绝", () => {
	it("后缀拼接域名：community.example.evil.com", () => {
		expect(
			toSameOriginRelativePath(
				"https://community.example.evil.com/x",
				ORIGIN,
			),
		).toBeNull();
	});

	it("前缀子域名不算同源：evil-community.example", () => {
		expect(
			toSameOriginRelativePath(
				"https://evil.community.example/x",
				ORIGIN,
			),
		).toBeNull();
	});

	it("scheme 不同：http 与 https", () => {
		expect(
			toSameOriginRelativePath("http://community.example/x", ORIGIN),
		).toBeNull();
	});

	it("端口不同", () => {
		expect(
			toSameOriginRelativePath(
				"https://community.example:8443/x",
				ORIGIN,
			),
		).toBeNull();
	});

	it("userinfo 冒充：community.example@evil.com 的真实主机是 evil.com", () => {
		expect(
			toSameOriginRelativePath(
				"https://community.example@evil.com/phish",
				ORIGIN,
			),
		).toBeNull();
	});

	it("user:password@community.example：主机虽对，但带 userinfo → 拒绝", () => {
		expect(
			toSameOriginRelativePath(
				"https://user:pw@community.example/x",
				ORIGIN,
			),
		).toBeNull();
	});

	it("协议相对 //host、javascript: 与非 http 协议", () => {
		expect(toSameOriginRelativePath("//evil.example/x", ORIGIN)).toBeNull();
		expect(
			toSameOriginRelativePath("javascript:alert(1)", ORIGIN),
		).toBeNull();
		expect(toSameOriginRelativePath("data:text/html,x", ORIGIN)).toBeNull();
	});

	it("归一后落成协议相对形态（原路径以 // 开头）→ null，不能当回跳参数", () => {
		// https://community.example//evil.example/x 的主机仍是本站，但 pathname 是
		// //evil.example/x；原样拿去回跳会被解析成站外
		expect(
			toSameOriginRelativePath(`${ORIGIN}//evil.example/x`, ORIGIN),
		).toBeNull();
	});

	it("路径里的空格 / 控制字符由 URL 解析器百分号编码，归一结果是安全的相对路径", () => {
		expect(toSameOriginRelativePath(`${ORIGIN}/a b`, ORIGIN)).toBe(
			"/a%20b",
		);
		expect(toSameOriginRelativePath(`${ORIGIN}/a\tb`, ORIGIN)).toBe("/ab");
	});
});

describe("toSameOriginRelativePath · 相对路径与空值输入", () => {
	it("相对路径输入按 origin 解析：安全的原样返回", () => {
		expect(toSameOriginRelativePath("/events/e1?tab=1", ORIGIN)).toBe(
			"/events/e1?tab=1",
		);
	});

	it("空串解析成根路径", () => {
		expect(toSameOriginRelativePath("", ORIGIN)).toBe("/");
	});

	it("不合法的 origin → null（不抛错）", () => {
		expect(toSameOriginRelativePath("/x", "not a url")).toBeNull();
	});
});
