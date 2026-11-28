import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// TEAM-QR-01：入队页展示组件静态渲染（各状态）。
//
// vitest 环境无 jsdom（仓内无 @testing-library/react）：沿用
// event-recommendations-card.test.tsx 的 renderToStaticMarkup 模式验证各状态
// 的静态面；点击 / mutation 等真实浏览器行为由 Playwright E2E 采证。

import type { TeamJoinPreview } from "@/features/event-submissions/types";

import { TeamJoinInvalid, TeamJoinPanel } from "../TeamJoinPanel";

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
	}: {
		href: string;
		children: React.ReactNode;
	}) => <a href={href}>{children}</a>,
}));

const PREVIEW: TeamJoinPreview = {
	teamName: "火花队",
	leaderName: "林一",
	memberCount: 3,
	maxTeamSize: 5,
	eventTitle: "花火黑客松",
	eventEnded: false,
	joined: false,
	canJoin: true,
	reason: null,
};

const SUBMISSION_PATH = "/events/HgJ4A7Vw/submissions/sub-1";
const LOGIN_HREF = `/auth/login?redirectTo=${encodeURIComponent(
	"/events/HgJ4A7Vw/submissions/sub-1/join/tok-1",
)}`;

function render(
	overrides: Partial<TeamJoinPreview> = {},
	attempt: { kind: string; message?: string } = { kind: "idle" },
) {
	return renderToStaticMarkup(
		<TeamJoinPanel
			preview={{ ...PREVIEW, ...overrides }}
			submissionPath={SUBMISSION_PATH}
			loginHref={LOGIN_HREF}
			attempt={attempt as never}
			onJoin={() => {}}
		/>,
	);
}

/** 入队按钮的起始标签（未渲染时为 null） */
function joinButton(html: string) {
	const match = /<button[^>]*data-testid="team-join-button"[^>]*>/.exec(html);
	return match?.[0] ?? null;
}

/**
 * 是否带原生 disabled 属性。不能对整段标签做 toContain("disabled")：
 * className 里有 disabled:opacity-40 等 Tailwind 变体，同样含该子串。
 */
function isDisabled(html: string) {
	const tag = joinButton(html);
	return tag !== null && /\sdisabled(?:="")?(?=[\s>])/.test(tag);
}

describe("TeamJoinPanel · 可入队", () => {
	it("展示活动名 / 队伍名 / 队长 / 人数 N / M，按钮可点", () => {
		const html = render();

		expect(html).toContain("花火黑客松");
		expect(html).toContain("火花队");
		expect(html).toContain("林一");
		// N = 队长 + 队员（与容量口径一致：1 队长 + 3 队员，上限 5）
		expect(html).toContain("4 / 5");
		expect(joinButton(html)).not.toBeNull();
		expect(isDisabled(html)).toBe(false);
		expect(html).not.toContain("查看作品");
	});
});

describe("TeamJoinPanel · 不可入队（按钮禁用并说明原因）", () => {
	it.each([
		["team_full", "队伍已满"],
		["registration_required", "请先报名活动，审核通过后再加入队伍"],
		["already_in_other_team", "你已在该活动的其他队伍中"],
		["event_ended", "活动已结束，无法加入队伍"],
	])("reason=%s → 禁用 + 文案", (reason, message) => {
		const html = render({ canJoin: false, reason: reason as never });

		expect(isDisabled(html)).toBe(true);
		expect(html).toContain(message);
	});

	it("login_required → 禁用 + 登录入口（带回跳）", () => {
		const html = render({ canJoin: false, reason: "login_required" });

		expect(isDisabled(html)).toBe(true);
		expect(html).toContain("请先登录");
		expect(html).toContain(`href="${LOGIN_HREF.replaceAll("&", "&amp;")}"`);
	});
});

describe("TeamJoinPanel · 已在队伍 / 刚加入", () => {
	it("preview.joined → 「你已在…队伍中」+ 作品链接，无入队按钮", () => {
		const html = render({ joined: true, canJoin: true, reason: null });

		expect(html).toContain("你已在「火花队」队伍中");
		expect(html).not.toContain("已加入「火花队」");
		expect(html).toContain(`href="${SUBMISSION_PATH}"`);
		expect(html).toContain("查看作品");
		expect(joinButton(html)).toBeNull();
	});

	it("入队成功 → 「已加入…」+ 作品链接", () => {
		const html = render({}, { kind: "joined" });

		expect(html).toContain("已加入「火花队」");
		expect(html).toContain(`href="${SUBMISSION_PATH}"`);
		expect(joinButton(html)).toBeNull();
	});
});

describe("TeamJoinPanel · 接口失败终态", () => {
	it("joining → 按钮禁用并显示进行中文案", () => {
		const html = render({}, { kind: "joining" });

		expect(isDisabled(html)).toBe(true);
		expect(html).toContain("加入中");
	});

	it("blocked（400/403/409）→ 禁用 + 服务端文案", () => {
		const html = render(
			{},
			{ kind: "blocked", message: "你已在该活动的其他队伍中" },
		);

		expect(isDisabled(html)).toBe(true);
		expect(html).toContain("你已在该活动的其他队伍中");
	});

	it("login_required（会话失效）→ 禁用 + 重新登录入口（带回跳）", () => {
		const html = render({}, { kind: "login_required" });

		expect(isDisabled(html)).toBe(true);
		expect(html).toContain("重新登录");
		expect(html).toContain(`href="${LOGIN_HREF.replaceAll("&", "&amp;")}"`);
	});

	it("invalid_invite → 邀请失效终态", () => {
		const html = render({}, { kind: "invalid_invite" });

		expect(html).toContain("邀请链接无效或已关闭");
		expect(joinButton(html)).toBeNull();
	});

	it("retryable（5xx / 网络）→ 保留可重试按钮并显示错误", () => {
		const html = render(
			{},
			{ kind: "retryable", message: "Request failed (500)" },
		);

		expect(isDisabled(html)).toBe(false);
		expect(html).toContain("Request failed (500)");
	});
});

describe("TeamJoinInvalid · 邀请失效终态", () => {
	it("说明失效原因并给出返回活动页入口", () => {
		const html = renderToStaticMarkup(
			<TeamJoinInvalid eventId="HgJ4A7Vw" />,
		);

		expect(html).toContain("邀请链接无效或已关闭");
		expect(html).toContain(`href="/events/HgJ4A7Vw"`);
		expect(html).toContain("返回活动页");
	});
});
