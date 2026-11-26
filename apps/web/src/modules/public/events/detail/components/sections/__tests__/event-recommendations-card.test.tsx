import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

// vitest 环境无 jsdom（仓内无 @testing-library/react）：沿用
// profile-identity-avatar.test.tsx 的 renderToStaticMarkup 模式验证 SSR 静态
// 面与链接推导口径；mutation 点击等真实浏览器行为由 Playwright E2E 采证。

import { eventKeys } from "../../../hooks/useEventQueries";
import { recommendationFeedbackId } from "../../../hooks/useEventRecommendations";
import { EventRecommendationsCard } from "../EventRecommendationsCard";

const EVENT_ID = "evt-rec-card-1";

function makeRecommendations(
	overrides: Partial<{
		people: unknown[];
		generationReason: string;
	}>,
) {
	return {
		people: [
			{
				userId: "u-rec-1",
				name: "林一",
				username: "linyi",
				image: null,
				userRoleString: "前端工程师",
				skills: ["React", "Next.js", "Node"],
				region: "上海",
				matchReason: "与你的 React 画像高度重合，且同在上海",
				matchScore: 92,
				profileUrl: "/profile/linyi",
			},
		],
		projects: [],
		content: [],
		generatedAt: "2026-11-24T00:00:00.000Z",
		metadata: {
			participantCount: 5,
			generationReason: overrides.generationReason,
		},
		...(overrides.people ? { people: overrides.people } : {}),
	};
}

function renderCard(options: {
	recommendations: unknown;
	currentUserId?: string;
}) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	queryClient.setQueryData(
		eventKeys.recommendations(EVENT_ID),
		options.recommendations,
	);
	return renderToStaticMarkup(
		<QueryClientProvider client={queryClient}>
			<EventRecommendationsCard
				event={{ id: EVENT_ID } as never}
				currentUserId={options.currentUserId}
			/>
		</QueryClientProvider>,
	);
}

describe("EventRecommendationsCard SSR（DEF-EVENTS-025）", () => {
	it("登录用户：直出推荐人卡（姓名/匹配理由/技能标签/匹配度）", () => {
		const html = renderCard({
			recommendations: makeRecommendations({}),
			currentUserId: "u-me",
		});
		expect(html).toContain("为你推荐");
		expect(html).toContain("换一批");
		expect(html).toContain("林一");
		expect(html).toContain("与你的 React 画像高度重合，且同在上海");
		expect(html).toContain("React");
		expect(html).toContain("匹配 92%");
		expect(html).toContain("这条推荐对你有帮助吗？");
		expect(html).toContain("有用");
		expect(html).toContain("不相关");
	});

	it("推荐链接不采信服务端死路径 /profile/*，按 username 推导 /u/*", () => {
		const html = renderCard({
			recommendations: makeRecommendations({}),
			currentUserId: "u-me",
		});
		expect(html).toContain('href="/u/linyi"');
		expect(html).not.toContain('href="/profile/linyi"');
	});

	it("空推荐：以 generationReason 兜底（参与者太少场景）", () => {
		const html = renderCard({
			recommendations: makeRecommendations({
				people: [],
				generationReason: "参与者太少，暂无推荐",
			}),
			currentUserId: "u-me",
		});
		expect(html).toContain("参与者太少，暂无推荐");
		expect(html).not.toContain("林一");
	});

	it("匿名用户：整卡不渲染（页签已有登录闸，不露不可反馈推荐位）", () => {
		const html = renderCard({
			recommendations: makeRecommendations({}),
			currentUserId: undefined,
		});
		expect(html).toBe("");
	});

	it("反馈 id 为自描述组合（event-<eventId>-user-<userId>）", () => {
		expect(recommendationFeedbackId(EVENT_ID, "u-rec-1")).toBe(
			`event-${EVENT_ID}-user-u-rec-1`,
		);
	});
});
