import { beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01 评审修正（P2）：队伍容量统一按「总人数」（1 队长 + 队员）计。
//
// 修复前两套口径：扫码入队按总人数判满（resolveTeamMaxSize），而创建 / 编辑保存
// 只受 zod 的 teamMemberIds.max(10) 约束（队员数）。于是 maxTeamSize=5 的活动表单
// 能加 10 个队员（扫码入队却 5 人即满）；没配 hackathonConfig 的活动表单能到 11 人
// （扫码入队 10 人即满）。现在创建与编辑保存（含 knownTeamMemberIds 合并）都按
// 同一个 resolveTeamMaxSize(event.hackathonConfig) 校验：队员数 ≤ 容量 − 1。

const { getSession, findEventByIdOrShortId, dbMock, txMock } = vi.hoisted(
	() => {
		const txMock = {
			$queryRaw: vi.fn(),
			project: { create: vi.fn(), update: vi.fn() },
			projectMember: {
				findMany: vi.fn(),
				createMany: vi.fn(),
				deleteMany: vi.fn(),
			},
			projectAttachment: { deleteMany: vi.fn(), createMany: vi.fn() },
			eventProjectSubmission: { update: vi.fn(), create: vi.fn() },
		};
		const dbMock = {
			$transaction: vi.fn(),
			project: {},
			eventProjectSubmission: {
				findUnique: vi.fn(),
				create: vi.fn(),
			},
			eventRegistration: { findUnique: vi.fn() },
			member: { findUnique: vi.fn() },
			user: { count: vi.fn() },
		};
		return {
			getSession: vi.fn(),
			findEventByIdOrShortId: vi.fn(),
			dbMock,
			txMock,
		};
	},
);

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

// HH-ITER-R1-A6：创建时快照必填 → create 路径会走图片审核链，按既有
// 范式 mock 放行（update-event-deadline-guard.test.ts 同款）
vi.mock("@community/lib-server/content-moderation", () => ({
	ContentType: {
		EVENT_TITLE: "EVENT_TITLE",
		EVENT_SHORT_DESCRIPTION: "EVENT_SHORT_DESCRIPTION",
		EVENT_RICH_CONTENT: "EVENT_RICH_CONTENT",
	},
	createContentValidator: () => async () => ({ isValid: true, errors: [] }),
	ensureImageSafe: vi.fn(async () => ({
		isApproved: true,
		reason: null,
		result: {},
	})),
}));
vi.mock("@/features/notifications/service", () => ({
	NotificationService: { createNotification: vi.fn() },
}));

import app from "../../event-projects";

const EVENT_ID = "evt_uuid_0001";
const SHORT_ID = "HgJ4A7Vw";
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

function eventRow() {
	return {
		id: EVENT_ID,
		shortId: SHORT_ID,
		title: "花火黑客松",
		type: "HACKATHON",
		organizerId: "organizer-1",
		organizationId: null,
		requireProjectSubmission: true,
		submissionsEnabled: null,
		submissionFormConfig: null,
		projectSubmissionDeadline: null,
		endTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
		hackathonConfig,
		submissionsOpen: true,
		votingOpen: true,
	};
}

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
			submittedAt: new Date(),
			user: userRow(CAPTAIN_ID),
			members: storedMemberIds.map((userId) => ({
				userId,
				role: userId === CAPTAIN_ID ? "LEADER" : "MEMBER",
				user: userRow(userId),
			})),
			_count: { votes: 0, members: storedMemberIds.length },
		},
		event: eventRow(),
		user: userRow(CAPTAIN_ID),
		reviewer: null,
		awards: [],
	};
}

function memberIds(count: number) {
	return Array.from({ length: count }, (_, index) => `member-${index + 1}`);
}

function createSubmission(payload: Record<string, unknown>) {
	return app.request(`/events/${SHORT_ID}/submissions`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			name: "火花队作品",
			communityUseAuthorization: true,
			// HH-ITER-R1-A6：创建时网页快照必填（闸在处理器，PATCH 不加）
			pageSnapshot: {
				url: "/api/uploads/file/team-capacity-snapshot.png",
				capturedAt: null,
				width: null,
				height: null,
				source: "upload",
			},
			...payload,
		}),
	});
}

function patchSubmission(payload: Record<string, unknown>) {
	return app.request(`/submissions/${SUBMISSION_ID}`, {
		method: "PATCH",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload),
	});
}

function syncedMemberIds() {
	const call = txMock.projectMember.createMany.mock.calls[0]?.[0] as
		| { data: Array<{ userId: string }> }
		| undefined;
	return (call?.data ?? []).map((row) => row.userId).sort();
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue({ user: { id: CAPTAIN_ID } });
	hackathonConfig = null;
	storedMemberIds = [CAPTAIN_ID];
	findEventByIdOrShortId.mockImplementation(async () => eventRow());
	dbMock.$transaction.mockImplementation(async (run) => run(txMock));
	dbMock.eventProjectSubmission.findUnique.mockImplementation(async () =>
		storedSubmission(),
	);
	dbMock.eventRegistration.findUnique.mockResolvedValue({
		status: "APPROVED",
	});
	// ensureUsersExist：count = 传入的 id 个数
	dbMock.user.count.mockImplementation(async ({ where }) =>
		Array.isArray(where.id.in) ? where.id.in.length : 0,
	);
	// 创建路由在事务内 tx.project.create 建作品（快照需要这些字段）
	txMock.project.create.mockImplementation(async ({ data }) => ({
		id: PROJECT_ID,
		stage: "IDEA_VALIDATION",
		screenshots: [],
		submittedAt: new Date(),
		...data,
	}));
	txMock.projectAttachment.deleteMany.mockResolvedValue({ count: 0 });
	txMock.projectAttachment.createMany.mockResolvedValue({ count: 0 });
	txMock.eventProjectSubmission.create.mockResolvedValue({
		id: SUBMISSION_ID,
	});
	txMock.projectMember.findMany.mockImplementation(async () =>
		storedMemberIds.map((userId) => ({ userId })),
	);
	txMock.projectMember.createMany.mockResolvedValue({ count: 1 });
});

describe("创建作品：队员数受活动容量约束（总人数 = 1 队长 + 队员）", () => {
	it("maxTeamSize=5：5 个队员（共 6 人）→ 400「队伍人数已达上限」，不落库", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };

		const res = await createSubmission({ teamMemberIds: memberIds(5) });

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍人数已达上限");
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("maxTeamSize=5：4 个队员（共 5 人，恰好满员）→ 201", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };

		const res = await createSubmission({ teamMemberIds: memberIds(4) });

		expect(res.status).toBe(201);
		expect(syncedMemberIds()).toEqual([CAPTAIN_ID, ...memberIds(4)].sort());
	});

	it("未配置 hackathonConfig：10 个队员（共 11 人）→ 400（与扫码入队的 10 人上限一致）", async () => {
		const res = await createSubmission({ teamMemberIds: memberIds(10) });

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍人数已达上限");
	});

	it("未配置 hackathonConfig：9 个队员（共 10 人）→ 201", async () => {
		const res = await createSubmission({ teamMemberIds: memberIds(9) });

		expect(res.status).toBe(201);
	});

	it("maxTeamSize=12：11 个队员 → 201（zod 外层上限不得先于真实容量拦截）", async () => {
		hackathonConfig = { settings: { maxTeamSize: 12 } };

		const res = await createSubmission({ teamMemberIds: memberIds(11) });

		expect(res.status).toBe(201);
	});

	it("maxTeamSize=20：19 个队员 → 201；20 个队员 → 400（schema 上限）", async () => {
		hackathonConfig = { settings: { maxTeamSize: 20 } };

		expect(
			(await createSubmission({ teamMemberIds: memberIds(19) })).status,
		).toBe(201);
		expect(
			(await createSubmission({ teamMemberIds: memberIds(20) })).status,
		).toBe(400);
	});

	it("maxTeamSize=1（仅队长）：1 个队员 → 400；0 个队员 → 201", async () => {
		hackathonConfig = { settings: { maxTeamSize: 1 } };

		expect(
			(await createSubmission({ teamMemberIds: memberIds(1) })).status,
		).toBe(400);
		expect((await createSubmission({ teamMemberIds: [] })).status).toBe(
			201,
		);
	});
});

describe("编辑保存（不带成员快照）：队员数受活动容量约束", () => {
	it("maxTeamSize=5：5 个队员 → 400，不落库", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };

		const res = await patchSubmission({ teamMemberIds: memberIds(5) });

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍人数已达上限");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("maxTeamSize=5：4 个队员 → 200", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };

		const res = await patchSubmission({ teamMemberIds: memberIds(4) });

		expect(res.status).toBe(200);
		expect(syncedMemberIds()).toEqual([CAPTAIN_ID, ...memberIds(4)].sort());
	});

	it("未配置 hackathonConfig：10 个队员 → 400；9 个 → 200", async () => {
		expect(
			(await patchSubmission({ teamMemberIds: memberIds(10) })).status,
		).toBe(400);
		expect(
			(await patchSubmission({ teamMemberIds: memberIds(9) })).status,
		).toBe(200);
	});

	it("没带 teamMemberIds 的保存（只改标题）不校验容量：存量超员队伍仍可改作品，且不裁人", async () => {
		// 容量收紧前已存在的队伍（maxTeamSize=5 却有 8 个队员）：只改作品信息
		// 不应被拦——否则队长必须先裁人才能改标题
		hackathonConfig = { settings: { maxTeamSize: 5 } };
		storedMemberIds = [CAPTAIN_ID, ...memberIds(8)];

		const res = await patchSubmission({ name: "只改标题" });

		expect(res.status).toBe(200);
		expect(syncedMemberIds()).toEqual(storedMemberIds.slice().sort());
	});
});

describe("编辑保存（带成员快照，合并二维码入队队员）：合并后同样受容量约束", () => {
	it("maxTeamSize=5：表单 4 个 + 加载后扫码入队 1 个 = 5 个队员（共 6 人）→ 400，不落库", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };
		const atLoad = memberIds(4);
		storedMemberIds = [CAPTAIN_ID, ...atLoad, "qr-joiner"];

		const res = await patchSubmission({
			teamMemberIds: atLoad,
			knownTeamMemberIds: [CAPTAIN_ID, ...atLoad],
		});

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍人数已达上限");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("maxTeamSize=5：表单 3 个 + 扫码入队 1 个 = 4 个队员（共 5 人）→ 200，且扫码入队的队员保留", async () => {
		hackathonConfig = { settings: { maxTeamSize: 5 } };
		const atLoad = memberIds(3);
		storedMemberIds = [CAPTAIN_ID, ...atLoad, "qr-joiner"];

		const res = await patchSubmission({
			teamMemberIds: atLoad,
			knownTeamMemberIds: [CAPTAIN_ID, ...atLoad],
		});

		expect(res.status).toBe(200);
		expect(syncedMemberIds()).toEqual(
			[CAPTAIN_ID, ...atLoad, "qr-joiner"].sort(),
		);
	});
});
