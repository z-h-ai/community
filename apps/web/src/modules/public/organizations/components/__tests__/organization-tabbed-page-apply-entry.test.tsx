import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// DEF-ORG-001（B2）：组织页「申请加入」入口状态机（服务端同源四态）：
// 成员=状态文案；PENDING=审核中文案；登录非成员=直达 apply；
// 匿名=登录回跳 apply。仓内无 jsdom/testing-library，沿用
// profile-identity-avatar.test.tsx 的 renderToStaticMarkup 模式验证
// SSR 初值；真实浏览器行为由 Playwright E2E 采证。

const mockOrganization = {
	id: "org-id-001",
	name: "测试组织",
	slug: "org-slug-001",
	summary: "一个用于测试的组织",
	description: null,
	location: null,
	tags: [],
	logo: null,
	coverImage: null,
	audienceQrCode: null,
	memberQrCode: null,
};

vi.mock("@/modules/public/organizations/hooks/useOrganizationBySlug", () => ({
	useOrganizationBySlug: () => ({
		data: mockOrganization,
		isLoading: false,
		error: null,
	}),
}));

// vitest.config 的 alias 未映射 @account/*（既有基建缺口）：按源码内
// 原始 specifier 字符串拦截，打通组件加载
vi.mock("@account/organizations/components/OrganizationSwitcher", () => ({
	OrganizationSwitcher: () => null,
}));

// 重型子组件（react-query/next-intl/router 依赖）按轻量桩替换，
// 本票只锁定头部入口状态机
vi.mock("../OrganizationTabs", () => ({
	OrganizationTabs: () => null,
}));
vi.mock("../OrganizationOverview", () => ({
	OrganizationOverview: () => null,
}));
vi.mock("../OrganizationEvents", () => ({
	OrganizationEvents: () => null,
}));
vi.mock("../OrganizationMembersTab", () => ({
	OrganizationMembersTab: () => null,
}));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(),
	useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { OrganizationTabbedPage } from "../OrganizationTabbedPage";

const baseProps = {
	slug: "org-slug-001",
	defaultTab: "overview" as const,
	isMemberAdmin: false,
};

function renderEntry(props: {
	isMember: boolean;
	isSignedIn: boolean;
	hasPendingApplication: boolean;
}) {
	return renderToStaticMarkup(
		React.createElement(OrganizationTabbedPage, {
			...baseProps,
			...props,
		}),
	);
}

describe("OrganizationTabbedPage 申请加入入口（DEF-ORG-001）", () => {
	it("登录非成员渲染直达 apply 的主 CTA", () => {
		const html = renderEntry({
			isMember: false,
			isSignedIn: true,
			hasPendingApplication: false,
		});
		expect(html).toMatch(/申请加入/);
		expect(html).toMatch(/href="\/orgs\/org-slug-001\/apply"/);
		expect(html).not.toMatch(/已是组织成员/);
		expect(html).not.toMatch(/已申请 · 等待组织审核/);
	});

	it("匿名用户落登录页并回跳 apply（redirectTo 编码）", () => {
		const html = renderEntry({
			isMember: false,
			isSignedIn: false,
			hasPendingApplication: false,
		});
		expect(html).toMatch(/申请加入/);
		expect(html).toMatch(
			/href="\/auth\/login\?redirectTo=%2Forgs%2Forg-slug-001%2Fapply"/,
		);
		expect(html).toMatch(/登录后可申请加入/);
	});

	it("已有 PENDING 申请只显示审核中状态文案，不给 apply 链接", () => {
		const html = renderEntry({
			isMember: false,
			isSignedIn: true,
			hasPendingApplication: true,
		});
		expect(html).toMatch(/已申请 · 等待组织审核/);
		expect(html).not.toMatch(/apply/);
		expect(html).not.toMatch(/申请加入/);
	});

	it("PENDING 分支补撤回申请动作（DEF-ORG-004，WITHDRAWN 生产者 UI 侧）", () => {
		const html = renderEntry({
			isMember: false,
			isSignedIn: true,
			hasPendingApplication: true,
		});
		expect(html).toMatch(/撤回申请/);
		expect(html).toMatch(/type="button"/);
		// 成员与可申请态不出现撤回入口
		const memberHtml = renderEntry({
			isMember: true,
			isSignedIn: true,
			hasPendingApplication: false,
		});
		expect(memberHtml).not.toMatch(/撤回申请/);
		const applicantHtml = renderEntry({
			isMember: false,
			isSignedIn: true,
			hasPendingApplication: false,
		});
		expect(applicantHtml).not.toMatch(/撤回申请/);
	});

	it("成员只显示已是成员状态文案，不给 apply 链接", () => {
		const html = renderEntry({
			isMember: true,
			isSignedIn: true,
			hasPendingApplication: false,
		});
		expect(html).toMatch(/已是组织成员/);
		expect(html).not.toMatch(/apply/);
		expect(html).not.toMatch(/申请加入/);
	});

	it("成员即便有历史申请记录也不显示审核中文案", () => {
		const html = renderEntry({
			isMember: true,
			isSignedIn: true,
			hasPendingApplication: true,
		});
		expect(html).toMatch(/已是组织成员/);
		expect(html).not.toMatch(/已申请 · 等待组织审核/);
	});
});
