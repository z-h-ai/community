import {
	ACTIVE_REGISTRATION_STATUSES,
	PUBLIC_SUBMISSION_STATUSES,
} from "@/features/event-submissions/constants";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { getSession } from "@/modules/shared/auth/lib/server";
import { formatEventDateShort } from "@/modules/shared/lib/format-event-date";
import { createDemoReader } from "@/server/demo";
import { db } from "@community/lib-server/database/prisma";
import { getEvents } from "@community/lib-server/database/prisma/queries/events";

/**
 * P070 首页数据面 · 工单 IMPL-R1-01 任务 2（A 合同 A-01 近期活动 / A-02 作品墙）
 *
 * 数据接线（demo 开/关两态共用同一视图模型，渲染组件不感知数据来源）：
 * - DEMO_JSON 开启：`createDemoReader()`（只读消费 server/demo 公共 API）——
 *   近期活动 `listEvents({status:"active"})`、往期 `listEvents({status:"completed"})`、
 *   社区指标 `getStats()`、作品墙 `listSubmissions(eventId)`（默认 sort=voteCount
 *   desc，与真实画廊接口同语义）取前五。
 * - DEMO_JSON 关闭：走真实读取路径——活动列表复用 lib-server `getEvents`
 *   （GET /api/events 同一查询）；作品墙镜像 `GET /api/events/:eventId/submissions`
 *   的公开可见四重门（status ∈ PUBLIC_SUBMISSION_STATUSES（与画廊同一常量）∧
 *   project.communityUseAuth ∧ project.isSubmission（活动作品，个人作品不上墙）∧
 *   提交人有有效报名），票数口径与 `serializeSubmission`
 *   的 getVoteStats 一致（project._count.votes + manualVoteAdjustment）。
 *   社区指标里的作品总数只数个人作品（isSubmission=false），与 /api/projects/public
 *   等公开作品面同口径。
 * - 真实路径失败（库不可达等）返回 `available:false`，页面呈现首个业务引导而非把
 *   异常抛进错误边界（QA-01 基线中 `/` 真实态为 200，不得回归）。
 *
 * 几何契约（qa/oracle.json + browse.spec.cjs geometry）：作品墙按票数降序取前五，
 * 顺序即 oracle `wall` 数组；testid 与 1.3:1:1 / 两列几何在渲染端落实。
 */

export interface HomeEventItem {
	/** 实体 ID（demo 用 ev-lab 等演示 ID，真实用 event.id，同一渲染路径兼容） */
	id: string;
	/** 详情路由 `/events/{shortId || id}` */
	href: string;
	title: string;
	/** 已格式化的开始时间（formatEventDateShort 口径） */
	startLabel: string;
	venue: string | null;
	coverImage: string | null;
	hostName: string | null;
	/** 活动类型标签（MEETUP/HACKATHON） */
	typeLabel: string;
	isEnded: boolean;
	/**
	 * PV-ORG-013（T-ORG-V32-03 OR-4）：活动阶段（real 路径推导，demo 投影
	 * 不填回落报名中口径）。近期列表 endTime >= now 恒成立，已开始未结束
	 * 即进行中；COMPLETED 为已结束。
	 */
	phase?: "upcoming" | "ongoing" | "ended";
	/**
	 * GAP-07 报名面：已通过报名数 / 名额上限 / 当前用户报名态。
	 * demo 从详情投影取数（approvedRegistrationCount/registration）；real 路径
	 * 由 DB 聚合接线（返工）：registeredCount = EventRegistration(APPROVED) 计数、
	 * capacity = Event.maxAttendees（可空，null 时不渲染进度条与剩余名额）、
	 * myRegistration = 当前会话用户在该场的报名态（未登录为 null）。
	 */
	registeredCount: number | null;
	capacity: number | null;
	myRegistration: "APPROVED" | "PENDING" | "WAITLISTED" | null;
}

export interface HomeWorkItem {
	/** 投稿 ID（demo sub-map 等 / 真实 submission.id） */
	id: string;
	/** 详情路由 `/events/{eventId}/submissions/{submissionId}`（A-02） */
	href: string;
	title: string;
	tagline: string | null;
	coverImage: string | null;
	/** 票数（场景隐藏票数时为 null，UI 不渲染票数件） */
	voteCount: number | null;
	/** 票数名次（1 起；隐藏票数时为 null） */
	rank: number | null;
	authorName: string | null;
}

export interface HomeStats {
	members: number;
	projects: number;
	events: number;
}

export interface HomeWall {
	eventId: string;
	eventTitle: string;
	eventHref: string;
	/** 场次短标（活动类型中文名，GAP-09 tag.ink / GAP-18 mini 封面 label 共用） */
	eventLabel: string | null;
	items: HomeWorkItem[];
	showVotes: boolean;
}

export interface HomeFeaturedSubmission {
	id: string;
	href: string;
	title: string;
	eventTitle: string;
	coverImage: string | null;
}

export interface HomeIdentitySample {
	name: string;
	image: string | null;
}

export interface HomeOrganizationSample {
	id: string;
	name: string;
	slug: string;
}

export interface HomeData {
	/** demo=DEMO_JSON 开启；real=真实读取路径 */
	mode: "demo" | "real";
	/** false = 数据不可用，页面走业务引导壳 */
	available: boolean;
	/** 演示场景名（full/empty/…；仅 demo 存在） */
	sceneName: string | null;
	stats: HomeStats | null;
	recentEvents: HomeEventItem[];
	pastEvents: HomeEventItem[];
	wall: HomeWall | null;
	featuredSubmission: HomeFeaturedSubmission | null;
	members: HomeIdentitySample[];
	organizations: HomeOrganizationSample[];
}

const RECENT_EVENT_LIMIT = 3;
const PAST_EVENT_LIMIT = 2;
const WALL_SIZE = 5;
const WALL_EVENT_CANDIDATES = 10;

function eventHref(id: string, shortId?: string | null): string {
	return `/events/${shortId || id}`;
}

function submissionHref(eventId: string, submissionId: string): string {
	return `/events/${eventId}/submissions/${submissionId}`;
}

/* ------------------------------------------------------------------ *
 * Demo 分支（DEMO_JSON 开启；只读消费 server/demo）
 * ------------------------------------------------------------------ */

function loadFromDemo(
	language: "zh" | "en",
	formatDate: (value: string) => string,
	typeLabel: (value: string) => string,
): HomeData {
	const reader = createDemoReader();
	if (!reader) {
		throw new Error("demo mode is off");
	}

	const onlineLabel = language === "zh" ? "线上活动" : "Online";
	const scene = reader.context.scene;
	const active = reader.listEvents({ status: "active" }).events;
	const completed = reader.listEvents({ status: "completed" }).events;

	const toEventItem = (
		summary: ReturnType<typeof reader.listEvents>["events"][number],
	): HomeEventItem => {
		// 详情投影补齐地点/主办方（列表投影不含这两个字段）
		const detail = reader.getEvent(summary.id);
		return {
			id: summary.id,
			href: eventHref(summary.id, summary.shortId),
			title: summary.title,
			startLabel: formatDate(summary.startTime),
			venue: detail.isOnline ? onlineLabel : (detail.location ?? null),
			coverImage: summary.coverImage,
			hostName: detail.organization?.name ?? null,
			typeLabel: typeLabel(summary.type),
			isEnded: summary.isEnded,
			registeredCount: detail.approvedRegistrationCount ?? null,
			capacity: null,
			myRegistration: detail.registration ?? null,
		};
	};

	const recentEvents = active.slice(0, RECENT_EVENT_LIMIT).map(toEventItem);
	const pastEvents = completed.slice(0, PAST_EVENT_LIMIT).map(toEventItem);

	// 作品墙载体：第一场开放投稿且有公开投稿的未结束活动（oracle: ev-lab）
	let wall: HomeWall | null = null;
	let featuredSubmission: HomeFeaturedSubmission | null = null;
	const wallEvent = active.find(
		(event) => event.submissionsEnabled && event.submissionCount > 0,
	);

	if (wallEvent) {
		const list = reader.listSubmissions(wallEvent.id);
		const items: HomeWorkItem[] = list.submissions
			.slice(0, WALL_SIZE)
			.map((submission) => ({
				id: submission.id,
				href: submissionHref(
					wallEvent.shortId || submission.eventId,
					submission.id,
				),
				title: submission.name,
				tagline: submission.tagline,
				coverImage: submission.coverImage,
				voteCount:
					typeof submission.voteCount === "number"
						? submission.voteCount
						: null,
				rank:
					typeof submission.rank === "number"
						? submission.rank
						: null,
				authorName: submission.teamLeader?.name ?? null,
			}));

		wall = {
			eventId: wallEvent.id,
			eventTitle: wallEvent.title,
			eventHref: eventHref(wallEvent.id, wallEvent.shortId),
			eventLabel: typeLabel(wallEvent.type),
			items,
			showVotes: list.canShowVotes,
		};

		const first = list.submissions[0];
		if (first) {
			featuredSubmission = {
				id: first.id,
				href: submissionHref(
					wallEvent.shortId || first.eventId,
					first.id,
				),
				title: first.name,
				eventTitle: wallEvent.title,
				coverImage: first.coverImage,
			};
		}
	}

	const stats = reader.getStats();
	const organizations = scene.organizations
		.filter((organization) => organization.isPublic !== false)
		.slice(0, 3)
		.map((organization) => ({
			id: organization.id,
			name: organization.name,
			slug: organization.slug,
		}));

	return {
		mode: "demo",
		available: true,
		sceneName: reader.sceneName,
		stats: {
			members: stats.totalMembers,
			projects: stats.totalProjects,
			events: stats.totalEvents,
		},
		recentEvents,
		pastEvents,
		wall,
		featuredSubmission,
		members: scene.users.slice(0, 12).map((user) => ({
			name: user.name,
			image: user.image ?? null,
		})),
		organizations,
	};
}

/* ------------------------------------------------------------------ *
 * 真实分支（DEMO_JSON 关闭；与 /api/events、/api/events/:id/submissions 同口径）
 * ------------------------------------------------------------------ */

interface RealWallEvent {
	id: string;
	shortId: string | null;
	title: string;
	type: string;
	showVotesOnGallery: boolean | null;
}

async function loadRealWall(): Promise<{
	event: RealWallEvent | null;
	items: HomeWorkItem[];
}> {
	const now = new Date();
	const candidates = await db.event.findMany({
		where: { status: "PUBLISHED", endTime: { gte: now } },
		orderBy: [{ startTime: "asc" }],
		take: WALL_EVENT_CANDIDATES,
		select: {
			id: true,
			// 详情路由 /events/{shortId || id}：seed id 非 cuid 时 resolveEventIdentifier
			// 只按 shortId 查，缺 shortId 的 href 必 404
			shortId: true,
			title: true,
			startTime: true,
			type: true,
			submissionsEnabled: true,
			requireProjectSubmission: true,
			showVotesOnGallery: true,
		},
	});

	const event = candidates.find((candidate) =>
		isEventSubmissionsEnabled(candidate),
	);
	if (!event) return { event: null, items: [] };

	const submissions = await db.eventProjectSubmission.findMany({
		where: {
			eventId: event.id,
			status: { in: PUBLIC_SUBMISSION_STATUSES },
			// 作品隔离（F1）：作品墙只挂活动作品，与公开画廊同口径——报名链
			// 关联的个人作品（isSubmission=false）不上首页
			project: { communityUseAuth: true, isSubmission: true },
			user: {
				eventRegistrations: {
					some: {
						eventId: event.id,
						status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
					},
				},
			},
		},
		select: {
			id: true,
			project: {
				select: {
					title: true,
					tagline: true,
					screenshots: true,
					customFields: true,
					attachments: {
						select: { fileUrl: true, fileType: true, order: true },
						orderBy: { order: "asc" },
					},
					_count: { select: { votes: true } },
				},
			},
			user: { select: { name: true } },
		},
		take: 30,
	});

	const ranked: HomeWorkItem[] = submissions
		.map((submission) => {
			const customFields = submission.project.customFields;
			const rawAdjustment =
				customFields &&
				typeof customFields === "object" &&
				!Array.isArray(customFields)
					? (customFields as Record<string, unknown>)
							.manualVoteAdjustment
					: undefined;
			const manualVoteAdjustment =
				typeof rawAdjustment === "number" &&
				Number.isFinite(rawAdjustment)
					? rawAdjustment
					: 0;
			const coverImage =
				submission.project.attachments.find(
					(attachment) => attachment.fileType === "image",
				)?.fileUrl ??
				submission.project.screenshots?.[0] ??
				null;
			return {
				id: submission.id,
				href: submissionHref(event.shortId || event.id, submission.id),
				title: submission.project.title,
				tagline: submission.project.tagline,
				coverImage,
				voteCount: Math.max(
					0,
					Math.round(
						submission.project._count.votes + manualVoteAdjustment,
					),
				),
				rank: null,
				authorName: submission.user?.name ?? null,
			} satisfies HomeWorkItem;
		})
		.sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0))
		.slice(0, WALL_SIZE)
		.map((item, index) => ({ ...item, rank: index + 1 }));

	return {
		event: {
			id: event.id,
			shortId: event.shortId,
			title: event.title,
			type: event.type,
			showVotesOnGallery: event.showVotesOnGallery,
		},
		items: ranked,
	};
}

async function loadFromReal(
	formatDate: (value: string) => string,
	typeLabel: (value: string) => string,
): Promise<HomeData> {
	const [
		upcoming,
		completedRows,
		memberCount,
		projectCount,
		eventCount,
		wall,
	] = await Promise.all([
		getEvents({ status: "PUBLISHED", limit: RECENT_EVENT_LIMIT }),
		// PV-ORG-012（T-ORG-V32-03 OR-4）：getEvents 把 status=COMPLETED
		// 翻译成 where.status="PUBLISHED"（lib 禁改），往期直查 DB
		// status=COMPLETED，取最近结束的场次
		db.event.findMany({
			where: { status: "COMPLETED" },
			select: {
				id: true,
				shortId: true,
				title: true,
				type: true,
				status: true,
				startTime: true,
				coverImage: true,
				isOnline: true,
				address: true,
				organization: { select: { name: true } },
				organizer: { select: { name: true } },
			},
			orderBy: [{ endTime: "desc" }],
			take: PAST_EVENT_LIMIT,
		}),
		db.user.count(),
		// 作品隔离（F2）：社区作品总数与公开作品面同口径，只数个人作品
		db.project.count({ where: { isSubmission: false } }),
		db.event.count({ where: { status: "PUBLISHED" } }),
		loadRealWall(),
	]);

	// GAP-07/08 数据接线返工（QV FAIL#1/#2）：真实报名面 + 成员头像，全部
	// 只读 DB 聚合，不建第二数据源、不改 API/权限。列表页只挂近期+往期共
	// RECENT_EVENT_LIMIT+PAST_EVENT_LIMIT 场的报名聚合。
	const listedIds = [...upcoming.events, ...completedRows].map(
		(event) => event.id,
	);
	const session = await getSession();
	const currentUserId = session?.user?.id ?? null;

	const [registrationCounts, capacities, myRegistrations, memberRows] =
		await Promise.all([
			// 已通过报名数：EventRegistration(APPROVED) 按场聚合
			db.eventRegistration.groupBy({
				by: ["eventId"],
				where: {
					eventId: { in: listedIds },
					status: "APPROVED",
				},
				_count: { _all: true },
			}),
			// 名额上限：Event.maxAttendees（可空 → capacity null）
			db.event.findMany({
				where: { id: { in: listedIds } },
				select: { id: true, maxAttendees: true },
			}),
			// 当前会话用户在列表场次的有效报名态（未登录跳过查询）
			currentUserId
				? db.eventRegistration.findMany({
						where: {
							userId: currentUserId,
							eventId: { in: listedIds },
							status: {
								in: ["APPROVED", "PENDING", "WAITLISTED"],
							},
						},
						select: { eventId: true, status: true },
					})
				: Promise.resolve(
						[] as Array<{
							eventId: string;
							status: "APPROVED" | "PENDING" | "WAITLISTED";
						}>,
					),
			// 帧4 faces2 成员头像：新注册用户前 12（User.name/image 公开档案字段）
			db.user.findMany({
				select: { name: true, image: true },
				orderBy: { createdAt: "desc" },
				take: 12,
			}),
		]);

	const countByEvent = new Map(
		registrationCounts.map((row) => [row.eventId, row._count._all]),
	);
	const capacityByEvent = new Map(
		capacities.map((row) => [row.id, row.maxAttendees]),
	);
	// where 已限定三种有效态，但 Prisma 返回类型仍是全枚举——此处显式收窄
	const myRegistrationByEvent = new Map<
		string,
		"APPROVED" | "PENDING" | "WAITLISTED"
	>(
		myRegistrations.map(
			(row): [string, "APPROVED" | "PENDING" | "WAITLISTED"] => [
				row.eventId,
				row.status as "APPROVED" | "PENDING" | "WAITLISTED",
			],
		),
	);

	const toEventItem = (row: {
		id: string;
		shortId: string | null;
		title: string;
		type: string;
		status: string;
		startTime: string | Date;
		coverImage: string | null;
		isOnline?: boolean;
		address?: string | null;
		organization?: { name: string } | null;
		organizer?: { name: string } | null;
	}): HomeEventItem => ({
		id: row.id,
		href: eventHref(row.id, row.shortId),
		title: row.title,
		startLabel: formatDate(
			typeof row.startTime === "string"
				? row.startTime
				: row.startTime.toISOString(),
		),
		venue: row.isOnline ? "线上活动" : (row.address ?? null),
		coverImage: row.coverImage,
		hostName: row.organization?.name ?? row.organizer?.name ?? null,
		typeLabel: typeLabel(row.type),
		isEnded: row.status === "COMPLETED",
		phase:
			row.status === "COMPLETED"
				? "ended"
				: new Date(row.startTime).getTime() <= Date.now()
					? "ongoing"
					: "upcoming",
		registeredCount: countByEvent.get(row.id) ?? 0,
		capacity: capacityByEvent.get(row.id) ?? null,
		myRegistration: myRegistrationByEvent.get(row.id) ?? null,
	});

	const recentEvents = upcoming.events
		.map(toEventItem)
		.slice(0, RECENT_EVENT_LIMIT);
	const pastEvents = completedRows.map(toEventItem);

	const wallData: HomeWall | null =
		wall.event && wall.items.length > 0
			? {
					eventId: wall.event.id,
					eventTitle: wall.event.title,
					eventHref: eventHref(wall.event.id, wall.event.shortId),
					eventLabel: typeLabel(wall.event.type),
					items: wall.items,
					showVotes:
						wall.event.type === "HACKATHON"
							? (wall.event.showVotesOnGallery ?? true)
							: true,
				}
			: null;

	const featured = wall.items[0];

	return {
		mode: "real",
		available: true,
		sceneName: null,
		stats: {
			members: memberCount,
			projects: projectCount,
			events: eventCount,
		},
		recentEvents,
		pastEvents,
		wall: wallData,
		featuredSubmission: featured
			? {
					id: featured.id,
					href: featured.href,
					title: featured.title,
					eventTitle: wallData?.eventTitle ?? "",
					coverImage: featured.coverImage,
				}
			: null,
		// 帧4 faces2（GAP-08 返工）：真实成员头像（新注册前 12），无成员则该帧不 build
		members: memberRows.map((row) => ({
			name: row.name,
			image: row.image ?? null,
		})),
		organizations: [],
	};
}

/**
 * 首页数据入口。两态返回同一视图模型；真实路径抛错时降级为 `available:false`。
 */
export async function loadHomeData(locale: string): Promise<HomeData> {
	const language: "zh" | "en" = locale.toLowerCase().startsWith("zh")
		? "zh"
		: "en";
	const formatDate = (value: string) => {
		try {
			return formatEventDateShort(value, language);
		} catch {
			return value;
		}
	};
	const typeLabel = (value: string) => {
		if (value === "HACKATHON")
			return language === "zh" ? "黑客松" : "Hackathon";
		if (value === "MEETUP") return language === "zh" ? "聚会" : "Meetup";
		return value;
	};

	if (createDemoReader()) {
		return loadFromDemo(language, formatDate, typeLabel);
	}

	try {
		return await loadFromReal(formatDate, typeLabel);
	} catch (error) {
		console.error("[P070] home real data load failed:", error);
		return {
			mode: "real",
			available: false,
			sceneName: null,
			stats: null,
			recentEvents: [],
			pastEvents: [],
			wall: null,
			featuredSubmission: null,
			members: [],
			organizations: [],
		};
	}
}
