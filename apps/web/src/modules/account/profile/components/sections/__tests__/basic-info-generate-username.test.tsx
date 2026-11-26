import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BasicInfoSection } from "../BasicInfoSection";

/**
 * TC-ACCOUNT-010（DEF-ACCOUNT-006 · B4）：用户名生成消费面渲染回归——
 * 「自动生成」按钮仅在未设置用户名时出现（端点语义：POST
 * /api/profile/generate-username 生成即落库）；已设置用户名不出现按钮。
 * 端点行为契约（生成落库/幂等/404）由
 * server/routes/__tests__/profile-generate-username.test.ts 覆盖；
 * 按钮接线由 app/(main)/(account)/__tests__/account-endpoint-wiring.test.ts
 * 源码爬查钉死。
 */

const mocks = vi.hoisted(() => ({
	refresh: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ refresh: mocks.refresh }),
}));

vi.mock("sonner", () => ({
	toast: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
	},
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

beforeEach(() => {
	mocks.refresh.mockReset();
	mocks.toastSuccess.mockReset();
	mocks.toastError.mockReset();
});

const renderSection = (username?: string | null) =>
	renderToStaticMarkup(
		<BasicInfoSection
			initialData={{ name: "Tester", username: username ?? null }}
			onOpenDialog={() => {}}
		/>,
	);

describe("BasicInfoSection 自动生成用户名（DEF-ACCOUNT-006）", () => {
	it("未设置用户名：渲染「自动生成」按钮", () => {
		const html = renderSection(null);
		expect(html).toContain("自动生成");
	});

	it("已设置用户名：不渲染按钮（端点生成即落库，无需重复入口）", () => {
		const html = renderSection("alice");
		expect(html).not.toContain("自动生成");
	});
});
