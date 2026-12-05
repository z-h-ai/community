import { describe, expect, it } from "vitest";

/**
 * add-event-submission-showcase §5：作品外链入口安全白名单（纯函数回归）。
 * 只接受 http/https；返回 trim 后的原字符串，不做 href 规范化改写。
 */
import { getSafeExternalUrl } from "../safe-external-url";

describe("getSafeExternalUrl（接受的外链）", () => {
	it("https 链接原样返回（trim 后）", () => {
		expect(getSafeExternalUrl("https://example.com")).toBe(
			"https://example.com",
		);
	});

	it("http 链接原样返回", () => {
		expect(getSafeExternalUrl("http://example.com")).toBe(
			"http://example.com",
		);
	});

	it("带路径和查询参数的链接原样返回，不做 href 改写", () => {
		expect(
			getSafeExternalUrl("https://example.com/demo?tab=preview&id=42"),
		).toBe("https://example.com/demo?tab=preview&id=42");
	});

	it("首尾空白被 trim，返回 trim 后的字符串", () => {
		expect(getSafeExternalUrl("  https://a.com  ")).toBe("https://a.com");
	});
});

describe("getSafeExternalUrl（拒绝的输入）", () => {
	it("javascript: 协议拒绝", () => {
		expect(getSafeExternalUrl("javascript:alert(1)")).toBeNull();
	});

	it("data: 协议拒绝", () => {
		expect(getSafeExternalUrl("data:text/html,<script>")).toBeNull();
	});

	it("ftp: 协议拒绝", () => {
		expect(getSafeExternalUrl("ftp://a.com")).toBeNull();
	});

	it("协议相对地址（//example.com）拒绝", () => {
		expect(getSafeExternalUrl("//example.com")).toBeNull();
	});

	it("站内相对路径拒绝", () => {
		expect(getSafeExternalUrl("/relative")).toBeNull();
	});

	it("trim 后内部仍含空白拒绝", () => {
		expect(getSafeExternalUrl("https://a.com x")).toBeNull();
	});

	it("trim 后内部仍含控制字符拒绝", () => {
		expect(getSafeExternalUrl("https://a.com\u0000")).toBeNull();
	});

	it("空串拒绝", () => {
		expect(getSafeExternalUrl("")).toBeNull();
	});

	it("纯空白拒绝", () => {
		expect(getSafeExternalUrl("   ")).toBeNull();
	});

	it("null 拒绝", () => {
		expect(getSafeExternalUrl(null)).toBeNull();
	});

	it("undefined 拒绝", () => {
		expect(getSafeExternalUrl(undefined)).toBeNull();
	});
});
