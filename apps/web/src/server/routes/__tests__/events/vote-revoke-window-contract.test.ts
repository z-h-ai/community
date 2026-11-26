import { beforeEach, describe, expect, it, vi } from "vitest";

// DEF-EVENTS-024（B4）· TC-EVENTS-026：窗口关闭后撤票行为断言。
//
// 票体断言核实（B4 源码 + openspec 合同复核）→ **票体断言与权威合同相抵，
// 不硬修**。openspec/specs/hackathon-voting-modes/spec.md「投票资格与时间
// 窗口」明确约定：
//   GIVEN Event.votingOpen 为 false（或投票已结束）
//   WHEN 用户尝试投票【或取消投票】
//   THEN 系统拒绝请求，并返回明确的「投票已关闭」错误
// 即「窗口关闭后撤票被拒」恰是合同要求的行为（revokeVote 复用
// validateVotingEligibility 的 VOTING_CLOSED/VOTING_ENDED 闸）。
// 票体引用的「撤票恢复额度」对应同 spec FIXED_QUOTA「取消投票后恢复
// 配额」场景——该场景的窗口语义在窗口开启内成立，主链已满足
//（revokeVote 删票后返回 remainingVotes 回升）。
//
// 本测试按 openspec 合同钉死现行为（防未来误「修」破坏合同）：
// 1. votingOpen=false → 撤票 403 VOTING_CLOSED；
// 2. endTime 已过 → 撤票 400 VOTING_ENDED；
// 3. 窗口内撤票 → 200 且 remainingVotes 恢复（额度回补）。

const { getSession, dbMock } = vi.hoisted(() => ({
	getSession: vi.fn(),
	dbMock: {
		eventProjectSubmission: {
			findUnique: vi.fn(),
			findFirst: vi.fn(),
		},
		eventRegistration: {
			findUnique: vi.fn(),
		},
		projectVote: {
			findUnique: vi.fn(),
			create: vi.fn(),
			delete: vi.fn(),
			count: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import app from "../../event-projects";

const SESSION = { user: { id: "voter-1" } };

function buildSubmission(eventOverrides: Record<string, unknown>) {
	return {
		id: "sub-1",
		eventId: "event-1",
		projectId: "project-1",
		status: "APPROVED",
		customFields: null,
		project: {
			id: "project-1",
			userId: "someone-else",
			title: "他人作品",
			communityUseAuth: true,
			customFields: null,
			members: [{ userId: "someone-else" }],
		},
		event: {
			id: "event-1",
			type: "HACKATHON",
			submissionsEnabled: true,
			requireProjectSubmission: true,
			submissionsOpen: true,
			votingOpen: true,
			endTime: null,
			hackathonConfig: null,
			...eventOverrides,
		},
		teamLeader: null,
		user: { id: "someone-else" },
	};
}

function deleteVote() {
	return app.request("/submissions/sub-1/vote", {
		method: "DELETE",
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(SESSION);
	// 撤票前置：用户已有该作品投票记录（NOT_VOTED 闸先于窗口闸）
	dbMock.projectVote.findUnique.mockResolvedValue({
		id: "vote-1",
		projectId: "project-1",
		userId: "voter-1",
		eventId: "event-1",
	});
	// 资格闸前置：voter-1 为 APPROVED 参与者（scope=PARTICIPANTS 放行）
	dbMock.eventRegistration.findUnique.mockResolvedValue({
		id: "reg-1",
		eventId: "event-1",
		userId: "voter-1",
		status: "APPROVED",
	});
});

describe("撤票 × 投票窗口合同（DEF-EVENTS-024 / openspec hackathon-voting-modes）", () => {
	it("votingOpen=false → 撤票 403 VOTING_CLOSED（合同：关闭期取消投票同被拒）", async () => {
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission({ votingOpen: false }),
		);

		const res = await deleteVote();

		expect(res.status).toBe(403);
		const payload = await res.json();
		expect(payload.error).toBe("VOTING_CLOSED");
		// 未触达删票写路径
		expect(dbMock.projectVote.delete).not.toHaveBeenCalled();
	});

	it("endTime 已过 → 撤票 400 VOTING_ENDED（合同：投票已结束取消投票同被拒）", async () => {
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission({
				endTime: new Date(Date.now() - 60_000),
			}),
		);

		const res = await deleteVote();

		expect(res.status).toBe(400);
		const payload = await res.json();
		expect(payload.error).toBe("VOTING_ENDED");
		expect(dbMock.projectVote.delete).not.toHaveBeenCalled();
	});

	it("窗口内撤票 → 200 且 remainingVotes 恢复（合同：取消投票后恢复配额）", async () => {
		// 配额 3：撤票前已用 3 票 → 撤 1 票后剩余 1
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission({}),
		);
		dbMock.projectVote.findUnique.mockResolvedValue({
			id: "vote-1",
			projectId: "project-1",
			userId: "voter-1",
			eventId: "event-1",
		});
		dbMock.projectVote.delete.mockResolvedValue({});
		dbMock.projectVote.count
			.mockResolvedValueOnce(2) // 撤票后该作品票数
			.mockResolvedValueOnce(2); // 撤票后本人全场已用票数

		const res = await deleteVote();

		expect(res.status).toBe(200);
		const payload = await res.json();
		expect(payload.success).toBe(true);
		expect(payload.voteCount).toBe(2);
		expect(payload.remainingVotes).toBe(1);
		expect(dbMock.projectVote.delete).toHaveBeenCalledTimes(1);
	});
});
