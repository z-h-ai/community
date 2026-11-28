import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F3）：报名「关联作品」选择器只提供个人作品。
//
// 开启「需要作品关联」后，报名弹窗 / 报名页从 GET /api/projects 取当前用户的
// 作品供选择，该接口默认返回全部作品（含活动投稿流创建的 isSubmission=true
// 作品），活动作品因此可被挂到另一场活动的报名上。两个选择器统一经由本 helper
// 取数，显式带 ?personalOnly=true；「我的作品」等默认调用面不受影响。

import { fetchRegistrationProjectOptions } from "../registration-project-picker";

function jsonResponse(body: unknown, status: number) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});
}

function requestedUrl(fetchMock: ReturnType<typeof vi.fn>) {
	expect(fetchMock).toHaveBeenCalledTimes(1);
	expect(fetchMock.mock.calls[0][1]).toBeUndefined();
	return new URL(
		fetchMock.mock.calls[0][0] as string,
		"http://localhost",
	);
}

describe("fetchRegistrationProjectOptions（报名关联作品选择器）", () => {
	const fetchMock = vi.fn();

	beforeEach(() => {
		fetchMock.mockReset();
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("请求 GET /api/projects 且携带 personalOnly=true", async () => {
		fetchMock.mockResolvedValue(
			jsonResponse({ projects: [{ id: "personal-1" }] }, 200),
		);

		const projects = await fetchRegistrationProjectOptions();

		const url = requestedUrl(fetchMock);
		expect(url.pathname).toBe("/api/projects");
		expect(url.searchParams.get("personalOnly")).toBe("true");
		expect(projects).toStrictEqual([{ id: "personal-1" }]);
	});

	it("接口非 2xx → 返回 null（调用方保持已有列表不变，沿用原语义）", async () => {
		fetchMock.mockResolvedValue(jsonResponse({ error: "Unauthorized" }, 401));

		await expect(fetchRegistrationProjectOptions()).resolves.toBeNull();
	});

	it("响应缺 projects 字段 → 返回空列表", async () => {
		fetchMock.mockResolvedValue(jsonResponse({}, 200));

		await expect(fetchRegistrationProjectOptions()).resolves.toStrictEqual(
			[],
		);
	});

	it("网络异常原样抛出（由调用方 toast，不吞错）", async () => {
		fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

		await expect(fetchRegistrationProjectOptions()).rejects.toThrow(
			"Failed to fetch",
		);
	});
});
