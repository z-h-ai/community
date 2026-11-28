import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：队长侧「二维码邀请」弹窗内容（TeamInvitePanel）静态渲染。
// 验证：邀请未开启 / 已开启 / 加载 / 读取失败 四态，以及二维码编码的是
// 「站点 origin + joinPath」的绝对地址（手机相机扫出来必须是完整可打开的链接）。

const { hooks, confirmMock } = vi.hoisted(() => ({
	confirmMock: vi.fn(),
	hooks: {
		useTeamInvite: vi.fn(),
		useCreateTeamInvite: vi.fn(),
		useDisableTeamInvite: vi.fn(),
	},
}));

vi.mock("@/features/event-submissions/hooks", () => hooks);

vi.mock("@shared/components/ConfirmationAlertProvider", () => ({
	useConfirmationAlert: () => ({ confirm: confirmMock }),
}));

// react-qr-code 真实产物是路径矩阵，静态断言无法解码：换成透出 value 的替身
vi.mock("react-qr-code", () => ({
	default: ({ value }: { value: string }) =>
		React.createElement("svg", { "data-qr-value": value }),
}));

import { TeamInvitePanel } from "../TeamInviteDialog";

const JOIN_PATH = "/events/HgJ4A7Vw/submissions/sub-1/join/tok-1";
const ABSOLUTE_URL = `https://community.example${JOIN_PATH}`;

function stub({
	data,
	isLoading = false,
	error = null,
}: {
	data?: {
		joinPath: string | null;
		maxTeamSize: number;
		memberCount: number;
	};
	isLoading?: boolean;
	error?: unknown;
}) {
	hooks.useTeamInvite.mockReturnValue({
		data,
		isLoading,
		error,
		refetch: vi.fn(),
	});
	hooks.useCreateTeamInvite.mockReturnValue({
		mutateAsync: vi.fn(),
		isPending: false,
	});
	hooks.useDisableTeamInvite.mockReturnValue({
		mutateAsync: vi.fn(),
		isPending: false,
	});
}

function render() {
	return renderToStaticMarkup(
		<TeamInvitePanel eventId="evt-1" submissionId="sub-1" />,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	// 客户端取站点 origin 拼绝对链接（与 EventShareModal / ProfileQRDialog 同口径）
	vi.stubGlobal("window", {
		location: { origin: "https://community.example" },
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("TeamInvitePanel", () => {
	it("邀请未开启（joinPath=null）→ 出「生成邀请二维码」，不渲染二维码", () => {
		stub({ data: { joinPath: null, maxTeamSize: 5, memberCount: 1 } });

		const html = render();

		expect(html).toContain("生成邀请二维码");
		expect(html).not.toContain("data-qr-value");
		expect(html).not.toContain("重置二维码");
		expect(html).not.toContain("关闭邀请");
	});

	it("邀请已开启 → 二维码编码绝对地址；链接可复制；可重置 / 关闭；显示人数", () => {
		stub({
			data: { joinPath: JOIN_PATH, maxTeamSize: 5, memberCount: 1 },
		});

		const html = render();

		expect(html).toContain(`data-qr-value="${ABSOLUTE_URL}"`);
		expect(html).toContain(`value="${ABSOLUTE_URL}"`);
		expect(html).toContain("复制链接");
		expect(html).toContain("下载二维码");
		expect(html).toContain("重置二维码");
		expect(html).toContain("关闭邀请");
		expect(html).toContain("2 / 5");
		expect(html).not.toContain("生成邀请二维码");
	});

	it("加载中 → 加载态", () => {
		stub({ data: undefined, isLoading: true });

		expect(render()).toContain("正在加载");
	});

	it("读取失败 → 失败态 + 重试", () => {
		stub({ data: undefined, error: new Error("boom") });

		const html = render();

		expect(html).toContain("邀请信息读取失败");
		expect(html).toContain("重试");
	});
});
