import { beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：编辑保存不得清掉「表单加载后经二维码入队」的队员。
//
// 根因：PATCH /submissions/:id 的 syncProjectMembers 是 deleteMany + createMany 的
// 整体覆盖——表单在 T0 加载成员列表，T1 队友扫码入队，T2 队长带着 T0 的旧列表
// 保存 → 刚入队的队员被静默删除。
//
// 修法：编辑表单随载荷带上加载时已知的成员快照 knownTeamMemberIds；服务端在事务内
// 锁 project 行（与入队事务串行）重读当前成员，凡「当前有、快照里没有」的成员视为
// 表单未知 → 保留。不带快照的旧客户端维持整体覆盖语义（行为零变化）。

const { getSession, dbMock, txMock } = vi.hoisted(() => {
	const txMock = {
		$queryRaw: vi.fn(),
		project: { update: vi.fn() },
		projectMember: {
			findMany: vi.fn(),
			createMany: vi.fn(),
			deleteMany: vi.fn(),
		},
		eventProjectSubmission: { update: vi.fn() },
	};
	const dbMock = {
		$transaction: vi.fn(),
		eventProjectSubmission: { findUnique: vi.fn() },
		eventRegistration: { findUnique: vi.fn() },
		member: { findUnique: vi.fn() },
		user: { count: vi.fn() },
	};
	return { getSession: vi.fn(), dbMock, txMock };
});

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import app from "../../event-projects";

const EVENT_ID = "evt_uuid_0001";
const SUBMISSION_ID = "sub_uuid_0001";
const PROJECT_ID = "proj_uuid_0001";
const CAPTAIN_ID = "captain-1";

function userRow(id: string) {
	return {
		id,
		name: id,
		image: null,
		username: null,
		email: null,
		bio: null,
		userRoleString: null,
		phoneNumber: null,
		wechatId: null,
		region: null,
		currentWorkOn: null,
	};
}

/** 库内当前 project_member 行（含队长 LEADER 行） */
let storedMemberIds: string[];
/** 活动的 hackathonConfig（null = 未配置，容量回落 MAX_TEAM_MEMBERS） */
let hackathonConfig: Record<string, unknown> | null;

function storedSubmission() {
	return {
		id: SUBMISSION_ID,
		eventId: EVENT_ID,
		projectId: PROJECT_ID,
		userId: CAPTAIN_ID,
		status: "SUBMITTED",
		title: "火花队作品",
		description: "",
		demoUrl: null,
		project: {
			id: PROJECT_ID,
			userId: CAPTAIN_ID,
			title: "火花队作品",
			tagline: null,
			description: null,
			url: null,
			communityUseAuth: true,
			customFields: null,
			attachments: [],
			screenshots: [],
			user: userRow(CAPTAIN_ID),
			members: storedMemberIds.map((userId) => ({
				userId,
				role: userId === CAPTAIN_ID ? "LEADER" : "MEMBER",
				user: userRow(userId),
			})),
			_count: { votes: 0, members: storedMemberIds.length },
		},
		event: {
			id: EVENT_ID,
			title: "花火黑客松",
			type: "HACKATHON",
			requireProjectSubmission: true,
			submissionsEnabled: null,
			submissionFormConfig: null,
			hackathonConfig,
			organizerId: "organizer-1",
			organizationId: null,
		},
		user: userRow(CAPTAIN_ID),
		reviewer: null,
		awards: [],
	};
}

function patch(payload: Record<string, unknown>) {
	return app.request(`/submissions/${SUBMISSION_ID}`, {
		method: "PATCH",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload),
	});
}

function syncedIds() {
	const call = txMock.projectMember.createMany.mock.calls[0]?.[0] as
		| { data: Array<{ userId: string; role: string }> }
		| undefined;
	return (call?.data ?? []).map((row) => row.userId).sort();
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue({ user: { id: CAPTAIN_ID } });
	storedMemberIds = [CAPTAIN_ID, "member-a"];
	hackathonConfig = null;
	dbMock.$transaction.mockImplementation(async (run) => run(txMock));
	dbMock.eventProjectSubmission.findUnique.mockImplementation(async () =>
		storedSubmission(),
	);
	dbMock.user.count.mockImplementation(async ({ where }) =>
		Array.isArray(where.id.in) ? where.id.in.length : 0,
	);
	dbMock.eventRegistration.findUnique.mockResolvedValue({
		status: "APPROVED",
	});
	txMock.$queryRaw.mockResolvedValue([{ id: PROJECT_ID }]);
	txMock.projectMember.findMany.mockImplementation(async () =>
		storedMemberIds.map((userId) => ({ userId })),
	);
	txMock.projectMember.createMany.mockResolvedValue({ count: 1 });
});

describe("PATCH /submissions/:id · 保留二维码入队队员（TEAM-QR-01）", () => {
	it("带 knownTeamMemberIds：加载后入队的未知成员保留，不被旧表单状态清掉", async () => {
		// T0 表单加载：队长 + member-a；T1 member-b 扫码入队；T2 队长按 T0 列表保存
		storedMemberIds = [CAPTAIN_ID, "member-a", "member-b"];

		const res = await patch({
			teamMemberIds: ["member-a"],
			knownTeamMemberIds: [CAPTAIN_ID, "member-a"],
		});

		expect(res.status).toBe(200);
		// 事务内先锁 project 行（与入队事务串行）再重读成员
		expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
		expect(txMock.projectMember.findMany).toHaveBeenCalledTimes(1);
		expect(syncedIds()).toEqual([CAPTAIN_ID, "member-a", "member-b"]);
		const roles = Object.fromEntries(
			(
				txMock.projectMember.createMany.mock.calls[0][0].data as Array<{
					userId: string;
					role: string;
				}>
			).map((row) => [row.userId, row.role]),
		);
		expect(roles).toEqual({
			[CAPTAIN_ID]: "LEADER",
			"member-a": "MEMBER",
			"member-b": "MEMBER",
		});
	});

	it("不带 knownTeamMemberIds（旧客户端/其它 API 消费方）：整体覆盖语义零变化", async () => {
		storedMemberIds = [CAPTAIN_ID, "member-a", "member-b"];

		const res = await patch({ teamMemberIds: ["member-a"] });

		expect(res.status).toBe(200);
		expect(syncedIds()).toEqual([CAPTAIN_ID, "member-a"]);
		expect(txMock.$queryRaw).not.toHaveBeenCalled();
	});

	it("队长显式移除仍生效：快照里已知的成员被移除", async () => {
		storedMemberIds = [CAPTAIN_ID, "member-a", "member-b"];

		const res = await patch({
			teamMemberIds: ["member-a"],
			knownTeamMemberIds: [CAPTAIN_ID, "member-a", "member-b"],
		});

		expect(res.status).toBe(200);
		expect(syncedIds()).toEqual([CAPTAIN_ID, "member-a"]);
	});

	it("合并后超过活动容量（总人数）→ 400，不落库", async () => {
		// TEAM-QR-01 评审修正：容量 = 1 队长 + 队员 ≤ resolveTeamMaxSize。
		// maxTeamSize=5 时表单 4 个队员本身合法，合并扫码入队的 1 个后共 6 人 → 拒绝
		hackathonConfig = { settings: { maxTeamSize: 5 } };
		const four = ["m1", "m2", "m3", "m4"];
		storedMemberIds = [CAPTAIN_ID, ...four, "qr-joiner"];

		const res = await patch({
			teamMemberIds: four,
			knownTeamMemberIds: [CAPTAIN_ID, ...four],
		});

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍人数已达上限");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("更换队长不受影响：旧队长不会因「未知成员保留」被降级成队员", async () => {
		storedMemberIds = [CAPTAIN_ID, "member-a"];

		const res = await patch({
			teamLeaderId: "member-a",
			teamMemberIds: [],
			knownTeamMemberIds: [CAPTAIN_ID, "member-a"],
		});

		expect(res.status).toBe(200);
		expect(syncedIds()).toEqual(["member-a"]);
		expect(
			txMock.projectMember.createMany.mock.calls[0][0].data[0],
		).toMatchObject({ userId: "member-a", role: "LEADER" });
	});
});
