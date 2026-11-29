import { beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：队伍二维码邀请 + 扫码入队 接口契约。
//
// 背景：没有独立「队伍」实体——队伍 = 活动作品投稿（EventProjectSubmission），
// 队长 = Project.userId，队员 = ProjectMember 行。此前队员只能由提交者在长表单
// 里搜索添加，没有邀请 / 通知 / 自助入队。本文件钉死：
// - team-invite 管理（GET/POST/DELETE）：仅提交者/队长/活动管理员，令牌为随机串；
// - join 预览（GET）：公开、无 PII，匿名/登录分别给出 joined/canJoin/reason；
// - join 入队（POST）：401 → 令牌 404 → 活动结束 400 → 报名 403 → 他队 409 →
//   满员 400 → 幂等 200 → 事务内加锁重检后落库。

const { getSession, findEventByIdOrShortId, dbMock, txMock, notificationMock } =
	vi.hoisted(() => {
		const txMock = {
			$queryRaw: vi.fn(),
			projectMember: {
				findMany: vi.fn(),
				createMany: vi.fn(),
				deleteMany: vi.fn(),
			},
			eventProjectSubmission: { findFirst: vi.fn() },
			eventRegistration: { findUnique: vi.fn() },
		};
		const dbMock = {
			$transaction: vi.fn(),
			eventProjectSubmission: { findFirst: vi.fn(), update: vi.fn() },
			eventRegistration: { findUnique: vi.fn() },
			member: { findUnique: vi.fn() },
		};
		return {
			getSession: vi.fn(),
			findEventByIdOrShortId: vi.fn(),
			dbMock,
			txMock,
			notificationMock: {
				NotificationService: { createNotification: vi.fn() },
			},
		};
	});

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

vi.mock("@/features/notifications/service", () => notificationMock);

import app from "../../event-projects";

const SHORT_ID = "HgJ4A7Vw";
const EVENT_ID = "evt_uuid_0001";
const EVENT_TITLE = "花火黑客松";
const SUBMISSION_ID = "sub_uuid_0001";
const PROJECT_ID = "proj_uuid_0001";
const TEAM_NAME = "火花队";
const CAPTAIN_ID = "captain-1";
const CAPTAIN_NAME = "林一";
const SUBMITTER_ID = "submitter-1";
const ORGANIZER_ID = "organizer-1";
const TOKEN = "tok_current_0001";

const INVITE_URL = `/events/${SHORT_ID}/submissions/${SUBMISSION_ID}/team-invite`;
const JOIN_URL = `/events/${SHORT_ID}/submissions/${SUBMISSION_ID}/join`;

/** 内存世界：模拟 event_project_submission / project_member / event_registration 的当前状态 */
const world = {
	token: null as string | null,
	/** project_member 行（含队长的 LEADER 行，与 syncProjectMembers 落库形态一致） */
	memberIds: [] as string[],
	/**
	 * 事务外 findFirst 返回的队员快照；null = 与 memberIds 一致。故意设成与
	 * memberIds 不一致时用于验证「入队以事务内重读为准」。
	 */
	snapshotMemberIds: null as string[] | null,
	/**
	 * 本活动下的其它投稿（「他队」查询的数据面）。每行带 status 与
	 * project.isSubmission：报名时会为报名者的个人作品挂一条投稿行
	 * （routes/events/registrations.ts，isSubmission=false），它不是一支队伍。
	 */
	otherSubmissions: [] as OtherSubmissionRow[],
	registrationStatus: undefined as string | undefined,
	event: {} as Record<string, unknown>,
};

interface OtherSubmissionRow {
	id: string;
	status: string;
	project: {
		userId: string;
		isSubmission: boolean;
		members: Array<{ userId: string }>;
	};
}

/** 一支仍在生效的「真队伍」投稿：队长 other-captain，队员 other-member-1 */
function otherTeamRow(
	overrides: {
		status?: string;
		project?: Partial<OtherSubmissionRow["project"]>;
	} = {},
): OtherSubmissionRow {
	return {
		id: "other-sub",
		status: "SUBMITTED",
		...overrides,
		project: {
			userId: "other-captain",
			isSubmission: true,
			members: [{ userId: "other-member-1" }],
			...overrides.project,
		},
	};
}

/**
 * 极简 where 求值：像数据库一样只按「查询里实际写了的条件」过滤，所以查询条件
 * 漏写（比如没限定 isSubmission / status）时数据行会如实命中——这正是要抓的回归。
 * 只认他队查询会用到的键，遇到别的键直接抛错，避免 mock 悄悄放行。
 */
function matchesOtherTeamWhere(
	row: OtherSubmissionRow,
	where: Record<string, unknown>,
): boolean {
	for (const key of Object.keys(where)) {
		if (!["eventId", "id", "status", "OR"].includes(key)) {
			throw new Error(`unexpected key in other-team where: ${key}`);
		}
	}
	if (where.eventId !== EVENT_ID) return false;
	const idWhere = where.id as { not?: string } | undefined;
	if (idWhere?.not !== undefined && row.id === idWhere.not) return false;
	const statusWhere = where.status as { in?: string[] } | undefined;
	if (statusWhere?.in && !statusWhere.in.includes(row.status)) return false;
	const branches = where.OR as Array<{ project: Record<string, unknown> }>;
	return branches.some((branch) => {
		const projectWhere = branch.project;
		for (const key of Object.keys(projectWhere)) {
			if (!["isSubmission", "userId", "members"].includes(key)) {
				throw new Error(`unexpected project filter: ${key}`);
			}
		}
		if (
			"isSubmission" in projectWhere &&
			row.project.isSubmission !== projectWhere.isSubmission
		) {
			return false;
		}
		if (
			"userId" in projectWhere &&
			row.project.userId !== projectWhere.userId
		) {
			return false;
		}
		const membersWhere = projectWhere.members as
			| { some?: { userId?: string } }
			| undefined;
		if (membersWhere) {
			const some = membersWhere.some;
			if (!some || Object.keys(some).join(",") !== "userId") {
				throw new Error(
					"unexpected members filter in other-team where",
				);
			}
			if (!row.project.members.some((m) => m.userId === some.userId)) {
				return false;
			}
		}
		return true;
	});
}

function findOtherTeamRow(args: { where: Record<string, unknown> }) {
	return (
		world.otherSubmissions.find((row) =>
			matchesOtherTeamWhere(row, args.where),
		) ?? null
	);
}

function baseEvent() {
	return {
		id: EVENT_ID,
		shortId: SHORT_ID,
		title: EVENT_TITLE,
		endTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
		hackathonConfig: null,
		organizerId: ORGANIZER_ID,
		organizationId: null,
	};
}

function submissionRow() {
	return {
		id: SUBMISSION_ID,
		eventId: EVENT_ID,
		projectId: PROJECT_ID,
		userId: SUBMITTER_ID,
		title: TEAM_NAME,
		teamJoinToken: world.token,
		project: {
			id: PROJECT_ID,
			title: TEAM_NAME,
			userId: CAPTAIN_ID,
			user: { id: CAPTAIN_ID, name: CAPTAIN_NAME },
			members: (world.snapshotMemberIds ?? world.memberIds).map(
				(userId) => ({
					userId,
				}),
			),
		},
	};
}

function as(userId: string | null) {
	getSession.mockResolvedValue(userId ? { user: { id: userId } } : null);
}

function invite(method: "GET" | "POST" | "DELETE") {
	return app.request(INVITE_URL, { method });
}

function preview(token = TOKEN) {
	return app.request(`${JOIN_URL}?token=${encodeURIComponent(token)}`);
}

function postJoin(token = TOKEN) {
	return app.request(JOIN_URL, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ token }),
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	world.token = TOKEN;
	world.memberIds = [CAPTAIN_ID, "member-1"];
	world.snapshotMemberIds = null;
	world.otherSubmissions = [];
	world.registrationStatus = "APPROVED";
	world.event = baseEvent();
	notificationMock.NotificationService.createNotification.mockResolvedValue(
		{},
	);

	findEventByIdOrShortId.mockImplementation(async () => world.event);
	dbMock.$transaction.mockImplementation(async (run) => run(txMock));

	// db.eventProjectSubmission.findFirst 三种调用形态：
	// ① 他队查询（带 OR）；② 令牌反查（带 teamJoinToken）；③ 管理端点按 id + eventId 直查
	dbMock.eventProjectSubmission.findFirst.mockImplementation(
		async ({ where }) => {
			if (where.OR) return findOtherTeamRow({ where });
			if (where.teamJoinToken !== undefined) {
				return where.teamJoinToken === world.token
					? submissionRow()
					: null;
			}
			if (where.id !== SUBMISSION_ID || where.eventId !== EVENT_ID) {
				return null;
			}
			return submissionRow();
		},
	);
	txMock.eventProjectSubmission.findFirst.mockImplementation(async (args) =>
		findOtherTeamRow(args),
	);
	dbMock.eventProjectSubmission.update.mockImplementation(
		async ({ data }) => {
			world.token = data.teamJoinToken;
			return { ...submissionRow(), ...data };
		},
	);

	dbMock.eventRegistration.findUnique.mockImplementation(async () =>
		world.registrationStatus ? { status: world.registrationStatus } : null,
	);
	txMock.eventRegistration.findUnique.mockImplementation(async () =>
		world.registrationStatus ? { status: world.registrationStatus } : null,
	);
	txMock.projectMember.findMany.mockImplementation(async () =>
		world.memberIds.map((userId) => ({ userId })),
	);
	txMock.projectMember.createMany.mockResolvedValue({ count: 1 });
	dbMock.member.findUnique.mockResolvedValue(null);
});

describe("team-invite 管理（仅提交者/队长/活动管理员）", () => {
	it("匿名 → 401（GET/POST/DELETE 均不放行）", async () => {
		as(null);

		for (const method of ["GET", "POST", "DELETE"] as const) {
			const res = await invite(method);
			expect(res.status).toBe(401);
		}
		expect(dbMock.eventProjectSubmission.findFirst).not.toHaveBeenCalled();
	});

	it("队长 GET（从未创建过）→ joinPath=null + 容量/人数；活动按 id-or-shortId 解析", async () => {
		as(CAPTAIN_ID);
		world.token = null;
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];

		const res = await invite("GET");

		expect(res.status).toBe(200);
		expect(findEventByIdOrShortId).toHaveBeenCalledWith(
			SHORT_ID,
			expect.anything(),
		);
		await expect(res.json()).resolves.toEqual({
			success: true,
			data: { joinPath: null, maxTeamSize: 10, memberCount: 2 },
		});
		expect(dbMock.eventProjectSubmission.update).not.toHaveBeenCalled();
	});

	it("提交者 / 队长 / 活动组织者 / 组织管理员 → 200；普通队员 / 无关用户 → 403", async () => {
		world.token = TOKEN;

		for (const userId of [SUBMITTER_ID, CAPTAIN_ID, ORGANIZER_ID]) {
			as(userId);
			const res = await invite("GET");
			expect(res.status, `${userId} 应为管理者`).toBe(200);
		}

		for (const userId of ["member-1", "stranger-1"]) {
			as(userId);
			const res = await invite("GET");
			expect(res.status, `${userId} 不应为管理者`).toBe(403);
		}

		// 组织 owner/admin：event 归属组织，member 表命中（活动组织者另有其人）
		world.event = { ...baseEvent(), organizationId: "org-1" };
		dbMock.member.findUnique.mockResolvedValue({ role: "admin" });
		as("org-admin-1");
		expect((await invite("GET")).status).toBe(200);

		// 组织成员但非 owner/admin → 仍无权
		dbMock.member.findUnique.mockResolvedValue({ role: "member" });
		as("org-member-1");
		expect((await invite("GET")).status).toBe(403);
	});

	it("活动不存在 / 作品不属于该活动 → 404（不泄露细节）", async () => {
		as(CAPTAIN_ID);

		findEventByIdOrShortId.mockResolvedValueOnce(null);
		const missingEvent = await invite("GET");
		expect(missingEvent.status).toBe(404);
		expect(await missingEvent.text()).not.toContain(SUBMISSION_ID);

		dbMock.eventProjectSubmission.findFirst.mockResolvedValue(null);
		const missingSubmission = await invite("GET");
		expect(missingSubmission.status).toBe(404);
		expect(await missingSubmission.text()).not.toContain(SUBMISSION_ID);
		expect((await postJoin()).status).toBe(404);
	});

	it("POST 创建：返回 joinPath（令牌在路径里），令牌为随机串且不由 id 推导", async () => {
		as(CAPTAIN_ID);
		world.token = null;

		const res = await invite("POST");

		expect(res.status).toBe(200);
		const { data } = await res.json();

		expect(data.maxTeamSize).toBe(10);
		expect(data.memberCount).toBe(1);
		expect(dbMock.eventProjectSubmission.update).toHaveBeenCalledTimes(1);
		const token = world.token as string;
		expect(data.joinPath).toBe(
			`/events/${SHORT_ID}/submissions/${SUBMISSION_ID}/join/${token}`,
		);
		// 24+ 随机字节的 base64url（≥32 字符），URL 安全，不含任何可推导 id
		expect(token.length).toBeGreaterThanOrEqual(32);
		expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(token).not.toContain(SUBMISSION_ID);
		expect(token).not.toContain(EVENT_ID);
		expect(token).not.toContain(PROJECT_ID);
	});

	it("POST 轮换：旧令牌立即失效，新令牌可用", async () => {
		as(CAPTAIN_ID);
		const oldToken = world.token as string;

		const res = await invite("POST");

		expect(res.status).toBe(200);
		const newToken = world.token as string;
		expect(newToken).not.toBe(oldToken);
		expect((await preview(oldToken)).status).toBe(404);
		as("member-1");
		expect((await preview(oldToken)).status).toBe(404);
		as("joiner-1");
		expect((await postJoin(oldToken)).status).toBe(404);
		expect((await preview(newToken)).status).toBe(200);
	});

	it("DELETE 关闭邀请：joinPath 置空且落库清令牌；之后扫码一律 404", async () => {
		as(CAPTAIN_ID);

		const res = await invite("DELETE");

		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({
			success: true,
			data: { joinPath: null, maxTeamSize: 10, memberCount: 1 },
		});
		expect(dbMock.eventProjectSubmission.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { id: SUBMISSION_ID },
				data: { teamJoinToken: null },
			}),
		);
		expect((await preview()).status).toBe(404);
	});

	it("非管理者 POST / DELETE → 403，不改令牌", async () => {
		as("member-1");

		expect((await invite("POST")).status).toBe(403);
		expect((await invite("DELETE")).status).toBe(403);
		expect(dbMock.eventProjectSubmission.update).not.toHaveBeenCalled();
		expect(world.token).toBe(TOKEN);
	});

	it("maxTeamSize：有 hackathon 配置取 settings.maxTeamSize，否则沿用 MAX_TEAM_MEMBERS", async () => {
		as(CAPTAIN_ID);

		world.event = {
			...baseEvent(),
			hackathonConfig: { settings: { maxTeamSize: 3 } },
		};
		expect((await (await invite("GET")).json()).data.maxTeamSize).toBe(3);

		world.event = baseEvent();
		expect((await (await invite("GET")).json()).data.maxTeamSize).toBe(10);
	});
});

describe("join 预览（公开，无 PII）", () => {
	const PUBLIC_KEYS = [
		"canJoin",
		"eventEnded",
		"eventTitle",
		"joined",
		"leaderName",
		"maxTeamSize",
		"memberCount",
		"reason",
		"teamName",
	];

	it("匿名 → login_required，且不做任何用户态查询", async () => {
		as(null);
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];
		world.snapshotMemberIds = world.memberIds;

		const res = await preview();

		expect(res.status).toBe(200);
		const { data } = await res.json();
		expect(Object.keys(data).sort()).toEqual(PUBLIC_KEYS);
		expect(data).toEqual({
			teamName: TEAM_NAME,
			leaderName: CAPTAIN_NAME,
			memberCount: 2,
			maxTeamSize: 10,
			eventTitle: EVENT_TITLE,
			eventEnded: false,
			joined: false,
			canJoin: false,
			reason: "login_required",
		});
		// 匿名不做任何用户态查询：只反查一次令牌对应的投稿
		expect(dbMock.eventRegistration.findUnique).not.toHaveBeenCalled();
		expect(dbMock.eventProjectSubmission.findFirst).toHaveBeenCalledTimes(
			1,
		);
	});

	it("字段不含任何成员/用户的邮箱、手机号、id（PII 零下发）", async () => {
		as(null);
		const raw = await (await preview()).text();

		for (const key of [
			"email",
			"phoneNumber",
			"wechatId",
			"userId",
			CAPTAIN_ID,
			"member-1",
		]) {
			expect(raw).not.toContain(key);
		}
	});

	it("登录且可入队 → joined=false / canJoin=true / reason=null；结果 JSON 可序列化", async () => {
		as("joiner-1");

		const { data } = await (await preview()).json();

		expect(data).toMatchObject({
			joined: false,
			canJoin: true,
			reason: null,
			memberCount: 1,
			maxTeamSize: 10,
		});
		expect(JSON.parse(JSON.stringify(data))).toEqual(data);
	});

	it("登录且已是本队成员 → joined=true", async () => {
		as("member-1");
		expect((await (await preview()).json()).data.joined).toBe(true);

		as(CAPTAIN_ID);
		expect((await (await preview()).json()).data.joined).toBe(true);
	});

	it("登录态各拒绝原因与入队接口同口径", async () => {
		as("joiner-1");
		world.registrationStatus = undefined;
		expect((await (await preview()).json()).data.reason).toBe(
			"registration_required",
		);

		world.registrationStatus = "APPROVED";
		world.otherSubmissions = [
			otherTeamRow({ project: { userId: "joiner-1" } }),
		];
		expect((await (await preview()).json()).data.reason).toBe(
			"already_in_other_team",
		);

		world.otherSubmissions = [];
		world.event = {
			...baseEvent(),
			hackathonConfig: { settings: { maxTeamSize: 3 } },
		};
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];
		const full = (await (await preview()).json()).data;
		expect(full).toMatchObject({
			reason: "team_full",
			canJoin: false,
			memberCount: 2,
			maxTeamSize: 3,
		});

		world.event = { ...baseEvent(), endTime: new Date(Date.now() - 1000) };
		const ended = (await (await preview()).json()).data;
		expect(ended).toMatchObject({
			eventEnded: true,
			reason: "event_ended",
			canJoin: false,
		});
	});

	it("令牌错误 / 已关闭 / 缺失 → 404", async () => {
		as(null);
		expect((await preview("wrong-token")).status).toBe(404);
		world.token = null;
		expect((await preview()).status).toBe(404);
		expect((await app.request(JOIN_URL)).status).toBe(404);
	});
});

describe("join 入队（POST，需登录）", () => {
	it("匿名 → 401，不开事务", async () => {
		as(null);

		const res = await postJoin();

		expect(res.status).toBe(401);
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("成功入队：事务内加锁重检 → 插入 MEMBER 行；通知队长", async () => {
		as("joiner-1");

		const res = await postJoin();

		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({
			success: true,
			data: { joined: true, already: false, memberCount: 2 },
		});
		// 行锁：与「编辑保存同步成员」串行，事务内重检才有意义
		expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
		expect(txMock.projectMember.findMany).toHaveBeenCalledTimes(1);
		expect(txMock.projectMember.createMany).toHaveBeenCalledWith({
			data: [
				{ projectId: PROJECT_ID, userId: "joiner-1", role: "MEMBER" },
			],
			skipDuplicates: true,
		});
		expect(
			notificationMock.NotificationService.createNotification,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				userId: CAPTAIN_ID,
				type: "PROJECT_COLLABORATION_INVITE",
				relatedUserId: "joiner-1",
			}),
		);
	});

	it("幂等重复扫码（已是队员）→ 200 already=true，不重复插入、不重复通知", async () => {
		as("member-1");

		const res = await postJoin();

		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({
			success: true,
			data: { joined: true, already: true, memberCount: 1 },
		});
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
		expect(
			notificationMock.NotificationService.createNotification,
		).not.toHaveBeenCalled();
	});

	it("队长本人扫码 → 幂等 already=true，不会把自己写成队员", async () => {
		as(CAPTAIN_ID);

		const { data } = await (await postJoin()).json();

		expect(data).toMatchObject({ joined: true, already: true });
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("令牌错误 / 邀请已关闭 → 404（响应不区分两者）", async () => {
		as("joiner-1");

		const wrong = await postJoin("wrong-token");
		expect(wrong.status).toBe(404);

		world.token = null;
		const closed = await postJoin();
		expect(closed.status).toBe(404);
		expect(await wrong.text()).toBe(await closed.text());
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("活动已结束 → 400 指定文案", async () => {
		as("joiner-1");
		world.event = { ...baseEvent(), endTime: new Date(Date.now() - 1000) };

		const res = await postJoin();

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("活动已结束，无法加入队伍");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("未报名 / 报名已取消 → 403 指定文案", async () => {
		as("joiner-1");

		for (const status of [
			undefined,
			"CANCELLED",
			"REJECTED",
			"WAITLISTED",
		]) {
			world.registrationStatus = status;
			const res = await postJoin();
			expect(res.status, String(status)).toBe(403);
			const text = await res.text();
			expect(text).toContain("请先报名活动，再加入队伍");
			// PENDING 可入队：文案不得再声称「需要审核通过」
			expect(text).not.toContain("审核通过");
		}
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("PENDING 报名属于有效报名（ACTIVE_REGISTRATION_STATUSES 口径）→ 可入队", async () => {
		as("joiner-1");
		world.registrationStatus = "PENDING";

		const res = await postJoin();

		expect(res.status).toBe(200);
		expect(txMock.projectMember.createMany).toHaveBeenCalledTimes(1);
	});

	// 「其它队伍」= 本活动下仍在生效的「真队伍」投稿（project.isSubmission = true，
	// 状态 SUBMITTED / UNDER_REVIEW / APPROVED / AWARDED）里，该用户是队长或队员。
	// 报名时为个人作品挂的投稿行（isSubmission=false）与已驳回的投稿都不算。
	describe("「其它队伍」的判定口径", () => {
		it.each(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"])(
			"仍在生效的投稿（%s）：当队长 → 409",
			async (status) => {
				as("other-captain");
				world.otherSubmissions = [otherTeamRow({ status })];

				const res = await postJoin();

				expect(res.status).toBe(409);
				expect(await res.text()).toContain("你已在该活动的其他队伍中");
				expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
			},
		);

		it.each(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"])(
			"仍在生效的投稿（%s）：当队员 → 409",
			async (status) => {
				as("other-member-1");
				world.otherSubmissions = [otherTeamRow({ status })];

				expect((await postJoin()).status).toBe(409);
				expect((await (await preview()).json()).data.reason).toBe(
					"already_in_other_team",
				);
			},
		);

		it("他队查询：限定同活动、排除本作品、只认 isSubmission 的生效投稿", async () => {
			as("other-captain");
			world.otherSubmissions = [otherTeamRow()];

			await postJoin();

			const where =
				txMock.eventProjectSubmission.findFirst.mock.calls[0][0].where;
			expect(where).toMatchObject({
				eventId: EVENT_ID,
				id: { not: SUBMISSION_ID },
			});
			expect(where.status).toEqual({
				in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"],
			});
			expect(where.OR).toHaveLength(2);
			for (const branch of where.OR) {
				expect(branch.project.isSubmission).toBe(true);
			}
		});

		it("报名时挂上的个人作品（project.isSubmission=false）不算其它队伍 → 可入队", async () => {
			// routes/events/registrations.ts：报名携带个人作品时会建一条
			// DEMO_PROJECT 投稿行，project.userId = 报名者本人
			as("joiner-1");
			world.otherSubmissions = [
				otherTeamRow({
					status: "SUBMITTED",
					project: {
						userId: "joiner-1",
						isSubmission: false,
						members: [],
					},
				}),
			];

			const res = await postJoin();

			expect(res.status).toBe(200);
			expect(txMock.projectMember.createMany).toHaveBeenCalledTimes(1);
			expect((await (await preview()).json()).data.reason).toBeNull();
		});

		it("个人作品上的队友关系（isSubmission=false）同样不算 → 可入队", async () => {
			as("joiner-1");
			world.otherSubmissions = [
				otherTeamRow({
					project: {
						userId: "someone-else",
						isSubmission: false,
						members: [{ userId: "joiner-1" }],
					},
				}),
			];

			expect((await postJoin()).status).toBe(200);
		});

		it.each([
			["队长", { userId: "joiner-1" }],
			["队员", { userId: "other-captain" }],
		])(
			"已被驳回（REJECTED）的投稿：当%s 不算其它队伍 → 可入队",
			async (_role, project) => {
				as("joiner-1");
				world.otherSubmissions = [
					otherTeamRow({
						status: "REJECTED",
						project: {
							...project,
							isSubmission: true,
							members: [{ userId: "joiner-1" }],
						},
					}),
				];

				const res = await postJoin();

				expect(res.status).toBe(200);
				expect(txMock.projectMember.createMany).toHaveBeenCalledTimes(
					1,
				);
			},
		);

		it("生效状态集合之外的状态一律不拦截（白名单，而非只排除 REJECTED）", async () => {
			as("joiner-1");
			world.otherSubmissions = [
				otherTeamRow({ status: "SOME_FUTURE_STATUS" }),
			];

			expect((await postJoin()).status).toBe(200);
		});
	});

	it("队伍已满（hackathon maxTeamSize=3：队长 + 2 队员）→ 400「队伍已满」", async () => {
		as("joiner-1");
		world.event = {
			...baseEvent(),
			hackathonConfig: { settings: { maxTeamSize: 3 } },
		};
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];

		const res = await postJoin();

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍已满");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("队伍已满（无 hackathon 配置：队长 + 9 队员 = MAX_TEAM_MEMBERS）→ 400", async () => {
		as("joiner-1");
		world.memberIds = [
			CAPTAIN_ID,
			...Array.from({ length: 9 }, (_, index) => `member-${index}`),
		];

		const res = await postJoin();

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍已满");
	});

	it("满员队伍的现有队员重复扫码 → 200 already=true（幂等不被满员拦截）", async () => {
		as("member-1");
		world.event = {
			...baseEvent(),
			hackathonConfig: { settings: { maxTeamSize: 3 } },
		};
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];

		const res = await postJoin();

		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({
			success: true,
			data: { joined: true, already: true, memberCount: 2 },
		});
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("事务内重检为准：事务外快照显示还有名额、事务内已满 → 400 不落库", async () => {
		as("joiner-1");
		world.snapshotMemberIds = [CAPTAIN_ID, "member-1"];
		world.memberIds = [CAPTAIN_ID, "member-1", "member-2"];
		world.event = {
			...baseEvent(),
			hackathonConfig: { settings: { maxTeamSize: 3 } },
		};

		const res = await postJoin();

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("队伍已满");
		expect(txMock.projectMember.createMany).not.toHaveBeenCalled();
	});

	it("通知队长失败不影响入队结果", async () => {
		as("joiner-1");
		notificationMock.NotificationService.createNotification.mockRejectedValue(
			new Error("notification down"),
		);

		const res = await postJoin();

		expect(res.status).toBe(200);
		expect(txMock.projectMember.createMany).toHaveBeenCalledTimes(1);
	});

	it("令牌缺失（空串）按无效令牌 404；请求体缺 token 字段 → 400", async () => {
		as("joiner-1");

		expect((await postJoin("")).status).toBe(404);

		const missing = await app.request(JOIN_URL, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({}),
		});
		expect(missing.status).toBe(400);
	});

	it("超长令牌（> 128 字符）→ 400，不查库不开事务", async () => {
		as("joiner-1");

		const res = await postJoin("x".repeat(129));

		expect(res.status).toBe(400);
		expect(dbMock.eventProjectSubmission.findFirst).not.toHaveBeenCalled();
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("令牌恰为 128 字符仍在界内 → 按无效令牌 404", async () => {
		as("joiner-1");

		expect((await postJoin("x".repeat(128))).status).toBe(404);
	});
});
