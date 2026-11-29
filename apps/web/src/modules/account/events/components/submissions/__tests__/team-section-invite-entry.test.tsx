import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// TEAM-QR-01：团队成员区块的「二维码邀请」入口接线。
// - 编辑已有作品（submissionId 已知）→ 出「二维码邀请」按钮，弹窗拿到正确的活动/作品参数；
// - 新建作品（尚无 submissionId）→ 仅出一行提示：作品创建后才能生成邀请二维码。

vi.mock("../UserSearchCombobox", () => ({
	UserSearchCombobox: ({ triggerLabel }: { triggerLabel: string }) =>
		React.createElement("button", { type: "button" }, triggerLabel),
}));

vi.mock("../TeamInviteDialog", () => ({
	TeamInviteDialog: (props: {
		eventId: string;
		submissionId: string;
		submissionName: string;
	}) =>
		React.createElement(
			"div",
			{ "data-testid": "team-invite-dialog" },
			`${props.eventId}|${props.submissionId}|${props.submissionName}`,
		),
}));

import { TeamSection } from "../TeamSection";

const LEADER = { id: "captain-1", name: "林一" };
const MEMBERS = [
	{ id: "member-1", name: "王一" },
	{ id: "member-2", name: "赵二" },
];

function render(props: Partial<React.ComponentProps<typeof TeamSection>> = {}) {
	return renderToStaticMarkup(
		<TeamSection
			eventId="evt-1"
			leader={LEADER}
			onLeaderChange={() => {}}
			members={MEMBERS}
			onMembersChange={() => {}}
			currentUserId="captain-1"
			{...props}
		/>,
	);
}

describe("TeamSection · 二维码邀请入口", () => {
	it("编辑已有作品 → 出「二维码邀请」入口并传入活动 / 作品参数", () => {
		const html = render({
			submissionId: "sub-1",
			submissionName: "火花队作品",
		});

		expect(html).toContain("二维码邀请");
		expect(html).toContain('data-testid="team-invite-dialog"');
		expect(html).toContain("evt-1|sub-1|火花队作品");
		expect(html).not.toContain("作品创建后可生成邀请二维码");
	});

	it("新建作品（无 submissionId）→ 仅一行提示，不挂邀请弹窗", () => {
		const html = render({ submissionName: "草稿名" });

		expect(html).toContain("作品创建后可生成邀请二维码");
		expect(html).not.toContain('data-testid="team-invite-dialog"');
	});

	it("maxMembers 来自活动容量（maxTeamSize − 队长）：人数与上限提示跟着走", () => {
		// 0 个队员时出空态提示
		const empty = render({
			submissionId: "sub-1",
			submissionName: "火花队作品",
			members: [],
			maxMembers: 4,
		});
		expect(empty).toContain("0 / 4");
		expect(empty).toContain("最多可添加 4 人");
		expect(empty).toContain("含队长共 5 人");

		const html = render({
			submissionId: "sub-1",
			submissionName: "火花队作品",
			maxMembers: 4,
		});
		expect(html).toContain("2 / 4");
	});

	it("既有手动添加成员行为不变（队长 / 队员 / 人数 / 更换队长 / 添加队员）", () => {
		const html = render({
			submissionId: "sub-1",
			submissionName: "火花队作品",
		});

		expect(html).toContain("林一");
		expect(html).toContain("王一");
		expect(html).toContain("赵二");
		// 队员名额 = 默认容量 10 − 队长（与扫码入队 / 保存校验同口径）
		expect(html).toContain("2 / 9");
		expect(html).not.toContain("2 / 10");
		expect(html).toContain("更换队长");
		expect(html).toContain("添加队员");
		expect(html).toContain("活动报名者");
		expect(html).toContain("全站用户");
	});
});
