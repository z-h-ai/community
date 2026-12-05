import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// 任务 3.1–3.4：详情页大屏/移动端布局与链接入口。
//
// vitest 环境无 jsdom（仓内无 @testing-library/react）：沿用
// team-join-panel.test.tsx 的 renderToStaticMarkup 静态渲染模式，验证
// E2E 验收钩子（data-detail-root / data-detail-media / data-detail-info、
// 「打开作品页面」「投屏模式」「放大二维码」）与媒体链回退纯函数；
// 滚动/点击等真实浏览器行为由 Playwright E2E 采证。

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
		...rest
	}: {
		href: string;
		children?: React.ReactNode;
	}) => (
		<a href={href} {...rest}>
			{children}
		</a>
	),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: vi.fn() }),
	usePathname: () => "/events/e1/submissions/s1",
}));

vi.mock("next-intl", () => ({
	useLocale: () => "zh",
}));

vi.mock("@/modules/account/auth/hooks/use-session", () => ({
	useSession: () => ({ user: { id: "u1", name: "作者" } }),
}));

vi.mock("@tanstack/react-query", () => ({
	useQuery: () => ({ data: undefined }),
}));

vi.mock("@/features/event-submissions/hooks", () => ({
	useEventSubmissions: () => ({ data: undefined }),
	useVoteSubmission: () => ({ mutateAsync: vi.fn(), isPending: false }),
	useUnvoteSubmission: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("../useEventRegistrationStatus", () => ({
	useEventRegistrationStatus: () => ({ data: null, isLoading: false }),
}));

import { SubmissionDetail, getDetailMediaFallbacks } from "../SubmissionDetail";
import type { GallerySubmission } from "../demo-view";
import { getSubmissionMediaForDetail } from "../types";

const attachment = (
	over: Partial<GallerySubmission["attachments"][number]>,
) => ({
	id: "a1",
	fileName: "a.mp4",
	fileUrl: "/api/uploads/file/b/a.mp4",
	fileType: "video",
	fileSize: 10,
	order: 0,
	...over,
});

const submission = (over: Partial<GallerySubmission>) =>
	({
		id: "s1",
		submissionId: "s1",
		projectId: "p1",
		eventId: "e1",
		name: "作品",
		tagline: "一句话介绍",
		description: "<p>介绍正文</p>",
		demoUrl: "https://example.com",
		communityUseAuthorization: true,
		status: "SUBMITTED",
		voteCount: 3,
		attachments: [],
		teamLeader: { id: "u1", name: "作者", avatar: null },
		teamMembers: [],
		teamSize: 1,
		submitter: { id: "u1", name: "作者" },
		event: { id: "e1", title: "活动" },
		...over,
	}) as unknown as GallerySubmission;

const pageSnapshot = (url: string) => ({
	url,
	capturedAt: "2026-01-01T00:00:00.000Z",
	width: 1920,
	height: 1080,
	source: "capture" as const,
});

function render(overrides: Partial<GallerySubmission> = {}) {
	return renderToStaticMarkup(
		<SubmissionDetail
			submission={submission(overrides)}
			submissionUrl="https://site.test/events/e1/submissions/s1"
			showResults
			dataSource="live"
		/>,
	);
}

/** 取起始标签（未渲染时为 null） */
function openTag(html: string, label: string) {
	const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = new RegExp(`<a[^>]*aria-label="${escaped}"[^>]*>`).exec(html);
	return match?.[0] ?? null;
}

describe("getDetailMediaFallbacks（详情页媒体链回退）", () => {
	it("首项是视频附件时，回退序列为 图片附件 → 封面图 → 网页快照", () => {
		const s = submission({
			attachments: [
				attachment({ id: "v1", fileType: "video", fileUrl: "/v.mp4" }),
				attachment({
					id: "i1",
					fileType: "image",
					fileName: "i.png",
					fileUrl: "/i.png",
				}),
			],
			coverImage: "/cover.png",
			pageSnapshot: pageSnapshot("/snap.png"),
		});
		expect(getDetailMediaFallbacks(s)).toEqual([
			{
				type: "image",
				url: "/i.png",
				name: "i.png",
				origin: "attachment",
			},
			{ type: "image", url: "/cover.png", name: "作品", origin: "cover" },
			{
				type: "image",
				url: "/snap.png",
				name: "作品",
				origin: "snapshot",
			},
		]);
	});

	it("回退序列不包含第二个视频附件（链中只有一个视频位）", () => {
		const s = submission({
			attachments: [
				attachment({ id: "v1", fileType: "video", fileUrl: "/v1.mp4" }),
				attachment({
					id: "v2",
					fileType: "video",
					fileName: "v2.mp4",
					fileUrl: "/v2.mp4",
				}),
			],
		});
		expect(getDetailMediaFallbacks(s)).toEqual([]);
	});

	it("按 url 去重：图片附件与封面同 url 时封面不重复出现，回退序列为空", () => {
		const s = submission({
			attachments: [
				attachment({
					id: "i1",
					fileType: "image",
					fileName: "same.png",
					fileUrl: "/same.png",
				}),
			],
			coverImage: "/same.png",
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "image",
			url: "/same.png",
			name: "same.png",
			origin: "attachment",
		});
		expect(getDetailMediaFallbacks(s)).toEqual([]);
	});

	it("只有封面 + 快照 → 封面是首项，回退序列只剩快照", () => {
		const s = submission({
			coverImage: "/cover.png",
			pageSnapshot: pageSnapshot("/snap.png"),
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "image",
			url: "/cover.png",
			name: "作品",
			origin: "cover",
		});
		expect(getDetailMediaFallbacks(s)).toEqual([
			{
				type: "image",
				url: "/snap.png",
				name: "作品",
				origin: "snapshot",
			},
		]);
	});

	it("无任何素材 → 空数组", () => {
		expect(getDetailMediaFallbacks(submission())).toEqual([]);
	});

	it("链首与 getSubmissionMediaForDetail 一致（首项 + 回退 = 完整链）", () => {
		const cases = [
			submission(),
			submission({ coverImage: "/cover.png" }),
			submission({ pageSnapshot: pageSnapshot("/snap.png") }),
			submission({
				attachments: [
					attachment({
						id: "v1",
						fileType: "video",
						fileUrl: "/v.mp4",
					}),
				],
			}),
			submission({
				attachments: [
					attachment({
						id: "i1",
						fileType: "image",
						fileName: "i.png",
						fileUrl: "/i.png",
					}),
				],
				coverImage: "/cover.png",
			}),
		];
		for (const s of cases) {
			const head = getSubmissionMediaForDetail(s);
			const fallbacks = getDetailMediaFallbacks(s);
			if (head) {
				// 首项加载失败回退到的第一项必须不同于首项
				expect(head.url).not.toBe(fallbacks[0]?.url);
			} else {
				expect(fallbacks).toEqual([]);
			}
		}
		// 具体一例：视频首项 + 图片回退
		const s = submission({
			attachments: [
				attachment({ id: "v1", fileType: "video", fileUrl: "/v.mp4" }),
				attachment({
					id: "i1",
					fileType: "image",
					fileName: "i.png",
					fileUrl: "/i.png",
				}),
			],
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "video",
			url: "/v.mp4",
			name: "a.mp4",
		});
		expect(getDetailMediaFallbacks(s)[0]).toEqual({
			type: "image",
			url: "/i.png",
			name: "i.png",
			origin: "attachment",
		});
	});
});

describe("SubmissionDetail 静态渲染（E2E 验收钩子）", () => {
	it("根节点带 data-detail-root，媒体列在信息列之前，附件最后", () => {
		// 视频附件作主媒体，图片附件落到缩略区（首项附件不进缩略区）
		const html = render({
			attachments: [
				attachment({ id: "v1", fileType: "video", fileUrl: "/v.mp4" }),
				attachment({
					id: "i1",
					fileType: "image",
					fileName: "i.png",
					fileUrl: "/i.png",
				}),
			],
		});
		expect(html).toContain('data-detail-root=""');
		expect(html).toContain('data-detail-media=""');
		expect(html).toContain('data-detail-info=""');
		const mediaIndex = html.indexOf('data-detail-media=""');
		const infoIndex = html.indexOf('data-detail-info=""');
		const thumbsIndex = html.indexOf('alt="i.png"');
		expect(mediaIndex).toBeGreaterThan(-1);
		expect(infoIndex).toBeGreaterThan(mediaIndex);
		expect(thumbsIndex).toBeGreaterThan(infoIndex);
	});

	it("https 链接 → 常驻「打开作品页面」，新标签页 + noopener", () => {
		const html = render({ coverImage: "/cover.png" });
		const anchor = openTag(html, "打开作品页面");
		expect(anchor).not.toBeNull();
		expect(anchor).toContain('target="_blank"');
		expect(anchor).toContain('rel="noreferrer noopener"');
		expect(html.split('aria-label="打开作品页面"').length - 1).toBe(1);
	});

	it("非 http/https 链接 → 不渲染任何入口", () => {
		const html = render({ demoUrl: "javascript:alert(1)" });
		expect(html).not.toContain('aria-label="打开作品页面"');
	});

	it("无素材但有链接 → 占位卡（暂无截图或封面）整体可点", () => {
		const html = render({ attachments: [] });
		expect(html).toContain("暂无截图或封面");
		const anchor = openTag(html, "打开作品页面");
		expect(anchor).not.toBeNull();
		expect(anchor).toContain('target="_blank"');
	});

	it("「投屏模式」入口唯一，href 含 /submissions/slides 且带当前作品 id", () => {
		const html = render();
		expect(html.split('aria-label="投屏模式"').length - 1).toBe(1);
		const anchor = openTag(html, "投屏模式");
		expect(anchor).not.toBeNull();
		expect(anchor).toContain(
			'href="/events/e1/submissions/slides?start=s1"',
		);
	});

	it("来源项目 / 来源活动入口保留（qa 合同 testid + href，审查 B2）", () => {
		const html = render();
		expect(
			html.split('data-testid="community-origin-project"').length - 1,
		).toBe(1);
		expect(
			html.split('data-testid="community-origin-event"').length - 1,
		).toBe(1);
		const project =
			/<a[^>]*data-testid="community-origin-project"[^>]*>/.exec(
				html,
			)?.[0] ?? "";
		const event =
			/<a[^>]*data-testid="community-origin-event"[^>]*>/.exec(
				html,
			)?.[0] ?? "";
		expect(project).toContain('href="/projects/p1"');
		expect(event).toContain('href="/events/e1"');
		// 手机窄屏来源项目收成纯图标 → aria-label 兜底可访问名称
		expect(project).toContain('aria-label="来源项目"');
		expect(html).toContain("来源活动");
	});

	it("无 projectId → 只渲染来源活动入口（来源项目不渲染）", () => {
		const html = render({ projectId: null });
		expect(html).not.toContain('data-testid="community-origin-project"');
		expect(html).toContain('data-testid="community-origin-event"');
	});

	it("二维码放大按钮 aria-label 保持「放大二维码」", () => {
		const html = render();
		expect(html.split('aria-label="放大二维码"').length - 1).toBe(1);
	});

	it("投票按钮与票数标记保留", () => {
		// 投票人不能是队长（无法给自己的作品投票），换一位队长
		const html = render({
			teamLeader: { id: "leader-1", name: "队长", avatar: null },
		});
		expect(html).toContain("投一票");
		expect(html).toContain("▲ 3 票");
	});

	it("本人作品 → 工具栏与右栏都有管理作品入口", () => {
		const html = render();
		expect(html.split(">管理作品<").length - 1).toBe(2);
	});
});
