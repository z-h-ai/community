import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01 回归修复：相册页「去登录」链接的 callbackUrl 改为站内相对路径。
//
// 回归成因：本页此前把 window.location.href（带 origin 的站内绝对地址）作为
// callbackUrl。TEAM-QR-01 把 proxy 的登录回跳收紧为「只收相对路径」后，已登录
// 用户点「去登录」会被 proxy 回落到默认落点 /events，回不到相册页。
// 修法：当前页地址先归一成相对路径（path + query），再拼登录入口。
//
// 验证口径（评审要求）：不停留在链接文本——把相册页实际生成的登录链接喂给真实
// proxy()，断言已登录访客最终落回同一相册页。

const { getSession } = vi.hoisted(() => ({
	getSession: vi.fn(),
}));

vi.mock("@community/lib-shared/middleware-helpers", () => ({
	getSession,
	getOrganizationsForSession: vi.fn(async () => []),
}));

import { buildPhotosLoginHref } from "@/modules/public/events/photos/login-callback";

import { proxy } from "@/proxy";

const ORIGIN = "https://community.example";
const SESSION = {
	user: { id: "user-1", onboardingComplete: true, locale: "zh" },
	session: { id: "session-1" },
};

const here = dirname(fileURLToPath(import.meta.url));
// here = src/modules/public/events/photos/__tests__ → 上溯 5 级到 src/
const srcDir = resolve(here, "../../../../..");
const photosPageSource = readFileSync(
	resolve(srcDir, "app/(main)/(public)/events/[eventId]/photos/page.tsx"),
	"utf8",
);

/** 已登录访客从相册页点「去登录」：登录链接经 proxy 后的最终落点 */
async function landingAfterLoginClick(photosUrl: string) {
	const loginHref = buildPhotosLoginHref(
		photosUrl,
		new URL(photosUrl).origin,
	);
	const response = await proxy(new NextRequest(`${ORIGIN}${loginHref}`));
	return { loginHref, response, location: response.headers.get("location") };
}

beforeEach(() => {
	getSession.mockResolvedValue(SESSION);
});

describe("相册页「去登录」：已登录访客回到同一相册页", () => {
	it("callbackUrl 为站内相对路径；经 proxy 后落回原相册页（含 query）", async () => {
		const photosUrl = `${ORIGIN}/events/HgJ4A7Vw/photos?tab=mine`;

		const { loginHref, response, location } =
			await landingAfterLoginClick(photosUrl);

		expect(loginHref.startsWith("/auth/login?callbackUrl=")).toBe(true);
		// 参数值不带 origin
		expect(decodeURIComponent(loginHref)).not.toContain("://");
		expect(response.status).toBe(307);
		expect(location).toBe(photosUrl);
	});

	it("hash 锚点也保留", async () => {
		const photosUrl = `${ORIGIN}/events/HgJ4A7Vw/photos?tab=mine#grid`;

		const { location } = await landingAfterLoginClick(photosUrl);

		expect(location).toBe(photosUrl);
	});

	it("非默认端口同样按同源处理", async () => {
		const photosUrl = "http://localhost:8999/events/HgJ4A7Vw/photos";

		const { location } = await landingAfterLoginClick(photosUrl);

		// proxy 按请求自身的 origin 拼落点：这里请求发往 ORIGIN
		expect(location).toBe(`${ORIGIN}/events/HgJ4A7Vw/photos`);
	});

	it("匿名访客：登录链接保持站内，proxy 不改写", async () => {
		getSession.mockResolvedValue(null);
		const { loginHref, response } = await landingAfterLoginClick(
			`${ORIGIN}/events/HgJ4A7Vw/photos`,
		);

		expect(response.status).toBe(200);
		expect(loginHref.startsWith("/auth/login?")).toBe(true);
	});
});

describe("相册页「去登录」：回归对照与边界", () => {
	it("修复前的写法（带 origin 的绝对 callbackUrl）会被 proxy 丢回默认落点——这正是本次回归", async () => {
		const photosUrl = `${ORIGIN}/events/HgJ4A7Vw/photos?tab=mine`;
		const response = await proxy(
			new NextRequest(
				`${ORIGIN}/auth/login?callbackUrl=${encodeURIComponent(photosUrl)}`,
			),
		);

		expect(response.status).toBe(307);
		expect(response.headers.get("location")).not.toBe(photosUrl);
	});

	it("当前页不是本站地址（不应发生）→ 不带回跳参数，只去登录页", () => {
		expect(
			buildPhotosLoginHref(
				"https://community.example.evil.com/phish",
				ORIGIN,
			),
		).toBe("/auth/login");
	});

	it("相册页两处「去登录」都经由 buildPhotosLoginHref，不再把 window.location.href 当回跳参数", () => {
		expect(photosPageSource).not.toMatch(
			/callbackUrl=\$\{encodeURIComponent\(window\.location\.href\)\}/,
		);
		expect(photosPageSource).not.toMatch(
			/redirectTo=\$\{encodeURIComponent\(window\.location\.href\)\}/,
		);
		// 上传提示的「去登录」与报名引导按钮两处调用
		expect(photosPageSource.match(/buildPhotosLoginHref\(/g)).toHaveLength(
			2,
		);
	});
});
