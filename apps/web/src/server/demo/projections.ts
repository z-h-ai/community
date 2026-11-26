/**
 * Demo projections: the single list/getById/canView surface for demo mode.
 *
 * SSR renders, `generateMetadata` and client refetches all build on the same
 * `DemoContext` (scene / now / role / locale), so first paint, metadata and a later
 * refetch can never disagree (three-layer consistency, ISOLATE).
 *
 * Field alignment follows docs/design-system/data/contracts.md and
 * `serializeSubmission` in apps/web/src/server/routes/event-projects.ts:
 * - `id === submissionId`, `name` comes from the live project title,
 * - team leader = project owner, members = remaining memberIds, teamSize = 1 + N,
 * - `demoScore` maps 1:1 to the public `voteCount` (registered projection rule),
 * - vote fields are omitted from responses when the scene hides votes.
 */

import { DemoNotFoundError } from "./errors";
import {
	canAdministerEvent,
	canManageEvent,
	canManageSeries,
	canManageSubmission,
	canShowVotes,
	decideSubmissionView,
	findEvent,
	findSeries,
	findSubmission,
	isEventSubmissionsEnabled,
} from "./identity";
import type {
	DemoAttachment,
	DemoContext,
	DemoEventDetail,
	DemoEventFixture,
	DemoEventList,
	DemoEventSummary,
	DemoOrganizationFixture,
	DemoProjectDetail,
	DemoSeriesDetail,
	DemoSeriesEventSummary,
	DemoSeriesFixture,
	DemoSeriesList,
	DemoSeriesOrganization,
	DemoSeriesOrganizer,
	DemoSeriesSubscriptionFixture,
	DemoSeriesSubscriptionState,
	DemoSeriesSummary,
	DemoSubmissionDetail,
	DemoSubmissionList,
	DemoTeamMember,
	DemoUserFixture,
	DemoUserSummary,
	DemoViewDecision,
	PublicVotingConfig,
} from "./types";
import { PUBLIC_SUBMISSION_STATUSES } from "./types";

const DEFAULT_PUBLIC_VOTING: PublicVotingConfig = {
	allowPublicVoting: true,
	scope: "PARTICIPANTS",
	mode: "FIXED_QUOTA",
	quota: 3,
};

/** Mirrors the defaults of `listEventSeries` (queries/event-series.ts). */
const DEFAULT_SERIES_PAGE = 1;
const DEFAULT_SERIES_LIMIT = 20;
const MAX_SERIES_LIMIT = 100;

export interface ListEventsParams {
	/** "active" | "completed" | "all" (URL semantics of /api/events). */
	status?: "active" | "completed" | "all" | string | null;
}

export interface ListSubmissionsParams {
	sort?: "createdAt" | "voteCount" | "name" | string | null;
	order?: "asc" | "desc" | string | null;
}

/**
 * Query params of `GET /api/event-series` (`listEventSeriesSchema`). Values arrive
 * as strings from the URL; numbers are parsed by the route layer.
 */
export interface ListSeriesParams {
	page?: number | string | null;
	limit?: number | string | null;
	search?: string | null;
	/** Mirrors `mine=true`: requires an identity, otherwise the real API 401s. */
	mine?: boolean | string | null;
	/** Mirrors `includeInactive=true`: archived series stay out by default. */
	includeInactive?: boolean | string | null;
	organizationId?: string | null;
}

function toIso(value: string | undefined | null, fallback: string): string {
	return value ?? fallback;
}

function publicVotingFor(
	context: DemoContext,
	eventId: string,
): PublicVotingConfig {
	const event = findEvent(context, eventId);
	if (event.type !== "HACKATHON") {
		return {
			allowPublicVoting: true,
			scope: "PARTICIPANTS",
			mode: "FIXED_QUOTA",
			quota: DEFAULT_PUBLIC_VOTING.quota,
		};
	}
	const override = event.publicVoting ?? {};
	const quota =
		override.mode === "PER_PROJECT_LIKE"
			? null
			: (override.quota ?? DEFAULT_PUBLIC_VOTING.quota);
	return {
		allowPublicVoting:
			override.allowPublicVoting ??
			DEFAULT_PUBLIC_VOTING.allowPublicVoting,
		scope: override.scope ?? DEFAULT_PUBLIC_VOTING.scope,
		mode: override.mode ?? DEFAULT_PUBLIC_VOTING.mode,
		quota,
	};
}

/* ------------------------------------------------------------------ *
 * Events
 * ------------------------------------------------------------------ */

function toEventSummary(
	context: DemoContext,
	eventId: string,
): DemoEventSummary {
	const event = findEvent(context, eventId);
	const submissionCount = context.scene.submissions.filter(
		(submission) => submission.eventId === event.id,
	).length;
	const ended =
		new Date(toIso(event.endTime, context.now.toISOString())).getTime() <=
		context.now.getTime();
	return {
		id: event.id,
		shortId: event.shortId ?? null,
		title: event.title,
		shortDescription: event.shortDescription ?? null,
		coverImage: event.coverImage ?? null,
		type: event.type,
		status: event.status ?? "PUBLISHED",
		startTime: event.startTime,
		endTime: event.endTime,
		organizationId: event.organizationId ?? null,
		submissionCount,
		submissionsEnabled: isEventSubmissionsEnabled(event),
		isEnded: ended,
	};
}

export function listEvents(
	context: DemoContext,
	params?: ListEventsParams,
): DemoEventList {
	const status = params?.status ?? "active";
	const summaries = context.scene.events
		.map((event) => toEventSummary(context, event.id))
		.filter((summary) => {
			if (status === "all") return true;
			if (status === "completed") return summary.isEnded;
			return !summary.isEnded;
		})
		.sort(
			(a, b) =>
				new Date(a.startTime).getTime() -
				new Date(b.startTime).getTime(),
		);
	return { events: summaries, total: summaries.length };
}

export function getEvent(
	context: DemoContext,
	eventId: string,
): DemoEventDetail {
	const event = findEvent(context, eventId);
	const summary = toEventSummary(context, event.id);
	const submissionsEnabled = isEventSubmissionsEnabled(event);
	// 与投票提交接口同口径（只看 votingOpen，不分活动类型），live 大屏/投票页同步修正
	const isVotingOpen = event.votingOpen ?? false;
	const submissionWindowOpen =
		(event.submissionsOpen ?? true) &&
		new Date(event.startTime).getTime() <= context.now.getTime() &&
		new Date(event.endTime).getTime() > context.now.getTime();

	// Only active registration states are surfaced (the public include filters the same
	// way: APPROVED/PENDING; WAITLISTED stays visible for the "waitlisted" state).
	const activeStatuses = ["APPROVED", "PENDING", "WAITLISTED"];
	const myRegistration = context.identity.user
		? (context.scene.registrations.find(
				(registration) =>
					registration.eventId === event.id &&
					registration.userId === context.identity.user?.id,
			)?.status ?? null)
		: null;

	const organization = event.organizationId
		? (context.scene.organizations
				.filter((candidate) => candidate.id === event.organizationId)
				.map((candidate) => ({
					id: candidate.id,
					name: candidate.name,
					slug: candidate.slug,
					logo: candidate.logo ?? null,
				}))
				.at(0) ?? null)
		: null;

	return {
		...summary,
		description: event.description ?? null,
		location: event.location ?? null,
		isOnline: event.isOnline ?? false,
		votingOpen: event.votingOpen ?? false,
		isVotingOpen,
		isSubmissionsOpen: submissionWindowOpen,
		showVotesOnGallery: canShowVotes(event),
		canShowVotes: canShowVotes(event),
		registrationOpen: event.registrationOpen ?? true,
		isEventAdmin: canManageEvent(context, event.id),
		approvedRegistrationCount: context.scene.registrations.filter(
			(registration) =>
				registration.eventId === event.id &&
				(registration.status ?? "APPROVED") === "APPROVED",
		).length,
		registration: activeStatuses.includes(myRegistration ?? "")
			? (myRegistration as "APPROVED" | "PENDING" | "WAITLISTED")
			: null,
		organization,
	};
}

/* ------------------------------------------------------------------ *
 * Projects
 * ------------------------------------------------------------------ */

export function getProject(
	context: DemoContext,
	projectId: string,
): DemoProjectDetail {
	const project = context.scene.projects.find(
		(candidate) =>
			candidate.id === projectId || candidate.shortId === projectId,
	);
	if (!project) {
		throw new DemoNotFoundError("project", projectId, "no fixture row");
	}
	const related = context.scene.submissions.filter(
		(submission) => submission.projectId === project.id,
	);
	const coverImage =
		related
			.flatMap((submission) => submission.attachments ?? [])
			.find((attachment) => attachment.fileType === "image")?.fileUrl ??
		project.screenshots?.[0] ??
		null;
	return {
		id: project.id,
		shortId: project.shortId ?? null,
		title: project.title,
		tagline: project.tagline ?? null,
		description: project.description ?? null,
		url: project.url ?? null,
		coverImage,
		communityUseAuthorization: project.communityUseAuth ?? false,
		ownerId: project.ownerId,
		memberIds: project.memberIds,
		submissionIds: related.map((submission) => submission.id),
		eventIds: [...new Set(related.map((submission) => submission.eventId))],
	};
}

/* ------------------------------------------------------------------ *
 * Event series
 * ------------------------------------------------------------------ */

function toSeriesOrganizer(
	context: DemoContext,
	organizerId: string | null | undefined,
): DemoSeriesOrganizer | null {
	if (!organizerId) return null;
	const user: DemoUserFixture | undefined = context.scene.users.find(
		(candidate) => candidate.id === organizerId,
	);
	if (!user) return null;
	return {
		id: user.id,
		name: user.name,
		image: user.image ?? null,
		username: user.username ?? null,
	};
}

function toSeriesOrganization(
	context: DemoContext,
	organizationId: string | null | undefined,
): DemoSeriesOrganization | null {
	if (!organizationId) return null;
	const organization: DemoOrganizationFixture | undefined =
		context.scene.organizations.find(
			(candidate) => candidate.id === organizationId,
		);
	if (!organization) return null;
	return {
		id: organization.id,
		name: organization.name,
		slug: organization.slug,
		logo: organization.logo ?? null,
	};
}

/**
 * Real `_count.events` has no status filter while `detail.events[]` only includes
 * PUBLISHED rows, so a series can legitimately report more events than its detail
 * list shows — the demo mirrors both sides instead of "fixing" the asymmetry.
 */
function countSeriesEvents(context: DemoContext, seriesId: string): number {
	return context.scene.events.filter((event) => event.seriesId === seriesId)
		.length;
}

function countSeriesSubscriptions(
	context: DemoContext,
	seriesId: string,
): number {
	return (context.scene.seriesSubscriptions ?? []).filter(
		(subscription) => subscription.seriesId === seriesId,
	).length;
}

function toSeriesSummary(
	context: DemoContext,
	series: DemoSeriesFixture,
): DemoSeriesSummary {
	const nowIso = context.now.toISOString();
	return {
		id: series.id,
		slug: series.slug,
		title: series.title,
		description: series.description ?? null,
		coverImage: series.coverImage ?? null,
		logoImage: series.logoImage ?? null,
		tags: series.tags ?? [],
		isActive: series.isActive ?? true,
		organizerId: series.organizerId ?? null,
		organizationId: series.organizationId ?? null,
		organizer: toSeriesOrganizer(context, series.organizerId),
		organization: toSeriesOrganization(context, series.organizationId),
		_count: {
			events: countSeriesEvents(context, series.id),
			subscriptions: countSeriesSubscriptions(context, series.id),
		},
		createdAt: toIso(series.createdAt, nowIso),
		updatedAt: toIso(series.updatedAt, toIso(series.createdAt, nowIso)),
	};
}

function toSeriesEventSummary(
	context: DemoContext,
	event: DemoEventFixture,
): DemoSeriesEventSummary {
	const organization = event.organizationId
		? (context.scene.organizations
				.filter((candidate) => candidate.id === event.organizationId)
				.map((candidate) => ({
					id: candidate.id,
					name: candidate.name,
					slug: candidate.slug,
					logo: candidate.logo ?? null,
				}))
				.at(0) ?? null)
		: null;
	return {
		id: event.id,
		shortId: event.shortId ?? null,
		title: event.title,
		status: event.status ?? "PUBLISHED",
		startTime: event.startTime,
		endTime: event.endTime,
		isOnline: event.isOnline ?? false,
		address: event.location ?? null,
		coverImage: event.coverImage ?? null,
		organizer: toSeriesOrganizer(context, event.organizerId),
		organization,
		_count: {
			// Real where: registrations with status in [APPROVED, PENDING].
			registrations: context.scene.registrations.filter(
				(registration) =>
					registration.eventId === event.id &&
					["APPROVED", "PENDING"].includes(
						registration.status ?? "APPROVED",
					),
			).length,
		},
	};
}

function parseSeriesPage(value: number | string | null | undefined): number {
	const parsed =
		typeof value === "number"
			? value
			: Number.parseInt((value ?? "").trim(), 10);
	if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_SERIES_PAGE;
	return parsed;
}

function parseSeriesLimit(value: number | string | null | undefined): number {
	const parsed =
		typeof value === "number"
			? value
			: Number.parseInt((value ?? "").trim(), 10);
	if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_SERIES_LIMIT;
	return Math.min(parsed, MAX_SERIES_LIMIT);
}

function isTruthyParam(value: boolean | string | null | undefined): boolean {
	if (value === true) return true;
	if (typeof value !== "string") return false;
	return value.trim().toLowerCase() === "true";
}

export function listSeries(
	context: DemoContext,
	params?: ListSeriesParams,
): DemoSeriesList {
	const page = parseSeriesPage(params?.page);
	const limit = parseSeriesLimit(params?.limit);
	const includeInactive = isTruthyParam(params?.includeInactive);
	const search = params?.search?.trim().toLowerCase() ?? "";

	const identity = context.identity;
	const mine = isTruthyParam(params?.mine);
	const adminOrganizationIds = new Set(
		identity.memberships
			.filter((membership) => membership.isOrgAdmin)
			.map((membership) => membership.organizationId),
	);

	const rows = (context.scene.series ?? [])
		.filter((series) => includeInactive || (series.isActive ?? true))
		.filter((series) =>
			search
				? series.title.toLowerCase().includes(search) ||
					(series.description ?? "").toLowerCase().includes(search)
				: true,
		)
		.filter((series) =>
			params?.organizationId
				? series.organizationId === params.organizationId
				: true,
		)
		.filter((series) =>
			mine
				? series.organizerId === identity.user?.id ||
					(series.organizationId
						? adminOrganizationIds.has(series.organizationId)
						: false)
				: true,
		)
		.map((series) => toSeriesSummary(context, series))
		// Real order: [{ isActive: "desc" }, { createdAt: "desc" }].
		.sort((a, b) => {
			if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
			return (
				new Date(b.createdAt).getTime() -
				new Date(a.createdAt).getTime()
			);
		});

	const total = rows.length;
	return {
		series: rows.slice((page - 1) * limit, page * limit),
		pagination: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
}

export function getSeries(
	context: DemoContext,
	identifier: string,
): DemoSeriesDetail {
	const series = findSeries(context, identifier);
	const summary = toSeriesSummary(context, series);
	// Mirrors GET /api/event-series/:identifier: an archived series 404s unless the
	// caller may manage it.
	if (!summary.isActive && !canManageSeries(context, series)) {
		throw new DemoNotFoundError(
			"series",
			identifier,
			"series is archived and the caller cannot manage it",
		);
	}

	const events = context.scene.events
		.filter(
			(candidate) =>
				candidate.seriesId === series.id &&
				(candidate.status ?? "PUBLISHED") === "PUBLISHED",
		)
		.sort(
			(a, b) =>
				new Date(a.startTime).getTime() -
				new Date(b.startTime).getTime(),
		)
		.map((candidate) => toSeriesEventSummary(context, candidate));

	return {
		...summary,
		richContent: series.richContent ?? null,
		events,
	};
}

/** Deterministic stand-in for the `EventSeriesSubscription` cuid primary key. */
function subscriptionId(seriesId: string, userId: string): string {
	return `demo-series-sub-${seriesId}-${userId}`;
}

export function getSeriesSubscription(
	context: DemoContext,
	identifier: string,
): DemoSeriesSubscriptionState {
	const series = findSeries(context, identifier);
	const userId = context.identity.user?.id ?? null;
	const subscription: DemoSeriesSubscriptionFixture | undefined = userId
		? (context.scene.seriesSubscriptions ?? []).find(
				(candidate) =>
					candidate.seriesId === series.id &&
					candidate.userId === userId,
			)
		: undefined;
	if (!subscription) {
		return { subscribed: false, subscription: null };
	}
	const createdAt = toIso(subscription.createdAt, context.now.toISOString());
	return {
		subscribed: true,
		subscription: {
			id: subscriptionId(series.id, subscription.userId),
			seriesId: subscription.seriesId,
			userId: subscription.userId,
			notifyEmail: subscription.notifyEmail ?? true,
			notifyInApp: subscription.notifyInApp ?? true,
			createdAt,
			updatedAt: toIso(subscription.updatedAt, createdAt),
		},
	};
}

export function canManageSeriesProjection(
	context: DemoContext,
	identifier: string,
): boolean {
	return canManageSeries(context, findSeries(context, identifier));
}

/* ------------------------------------------------------------------ *
 * Submissions
 * ------------------------------------------------------------------ */

function privateFields(user: {
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
	region?: string | null;
	currentWorkOn?: string | null;
}) {
	return {
		email: user.email ?? null,
		phoneNumber: user.phoneNumber ?? null,
		wechatId: user.wechatId ?? null,
		region: user.region ?? null,
		currentWorkOn: user.currentWorkOn ?? null,
	};
}

function toTeamMember(
	context: DemoContext,
	userId: string,
	role: "LEADER" | "MEMBER",
	includePrivate: boolean,
): DemoTeamMember {
	const user = context.scene.users.find(
		(candidate) => candidate.id === userId,
	);
	const base: DemoTeamMember = {
		id: userId,
		name: user?.name ?? userId,
		image: user?.image ?? null,
		username: user?.username ?? null,
		bio: user?.bio ?? null,
		userRoleString: user?.userRoleString ?? null,
		role,
	};
	return includePrivate && user ? { ...base, ...privateFields(user) } : base;
}

interface BuildSubmissionOptions {
	rank?: number | null;
	includePrivateFields?: boolean;
}

function buildSubmission(
	context: DemoContext,
	submissionId: string,
	options: BuildSubmissionOptions = {},
): DemoSubmissionDetail {
	const submission = findSubmission(context, submissionId);
	const project = context.scene.projects.find(
		(candidate) => candidate.id === submission.projectId,
	);
	const event = findEvent(context, submission.eventId);
	const includePrivate = options.includePrivateFields === true;
	const submitter = context.scene.users.find(
		(candidate) => candidate.id === submission.userId,
	);

	const attachments: DemoAttachment[] = (submission.attachments ?? []).map(
		(attachment, index) => ({
			id: attachment.id ?? `att-${submission.id}-${index}`,
			fileName: attachment.fileName,
			fileUrl: attachment.fileUrl,
			fileType: attachment.fileType,
			mimeType: attachment.mimeType ?? null,
			fileSize: attachment.fileSize ?? null,
			order: attachment.order ?? index,
		}),
	);

	const coverImage =
		attachments.find((attachment) => attachment.fileType === "image")
			?.fileUrl ||
		project?.screenshots?.[0] ||
		null;

	const leader = toTeamMember(
		context,
		project?.ownerId ?? submission.userId,
		"LEADER",
		includePrivate,
	);
	const members = (project?.memberIds ?? [submission.userId])
		.filter((memberId) => memberId !== leader.id)
		.map((memberId) =>
			toTeamMember(context, memberId, "MEMBER", includePrivate),
		);

	const votesVisible = canShowVotes(event);
	const detail: DemoSubmissionDetail = {
		id: submission.id,
		submissionId: submission.id,
		projectId: submission.projectId,
		eventId: submission.eventId,
		name: project?.title ?? submission.title,
		tagline: project?.tagline ?? null,
		description: project?.description ?? submission.description ?? null,
		demoUrl: project?.url ?? null,
		communityUseAuthorization: project?.communityUseAuth ?? false,
		status: submission.status,
		submittedAt: toIso(submission.submittedAt, context.now.toISOString()),
		updatedAt:
			submission.updatedAt ??
			toIso(submission.submittedAt, context.now.toISOString()),
		coverImage,
		attachments,
		teamLeader: leader,
		teamMembers: members,
		teamSize: 1 + members.length,
		submitter: {
			id: submission.userId,
			name: submitter?.name ?? submission.userId,
			image: submitter?.image ?? null,
			username: submitter?.username ?? null,
			bio: submitter?.bio ?? null,
			userRoleString: submitter?.userRoleString ?? null,
		},
		event: {
			id: event.id,
			title: event.title,
			startTime: event.startTime,
			endTime: event.endTime,
		},
		awards: [],
		customFields: project?.customFields ?? null,
	};

	// Vote fields follow the scene's visibility policy: hidden means absent from the
	// response payload, not merely hidden in the DOM (GUARD).
	if (votesVisible) {
		const score = Math.max(0, Math.round(submission.demoScore ?? 0));
		detail.voteCount = score;
		detail.baseVoteCount = score;
		detail.manualVoteAdjustment = 0;
		detail.rank = options.rank ?? null;
	}

	if (includePrivate && submitter) {
		detail.email = submitter.email ?? null;
		detail.phoneNumber = submitter.phoneNumber ?? null;
		detail.wechatId = submitter.wechatId ?? null;
	}

	return detail;
}

export function listSubmissions(
	context: DemoContext,
	eventId: string,
	params?: ListSubmissionsParams,
): DemoSubmissionList {
	const event = findEvent(context, eventId);
	if (!isEventSubmissionsEnabled(event)) {
		throw new DemoNotFoundError(
			"event",
			event.id,
			"submissions are disabled for this event",
		);
	}

	const votesVisible = canShowVotes(event);
	// Defaults mirror GET /api/events/:eventId/submissions (sort=voteCount, order=desc).
	// When votes are hidden the voteCount option is not available, so the request resets
	// to createdAt asc — the same reset the gallery UI performs (q-contract P086).
	const requestedSort = (params?.sort ?? "voteCount").toLowerCase();
	const sortVoteRequested =
		requestedSort === "votecount" || requestedSort === "vote_count";
	const sort =
		!votesVisible && sortVoteRequested ? "createdat" : requestedSort;
	const order =
		!votesVisible && sortVoteRequested
			? "asc"
			: params?.order === "asc"
				? "asc"
				: "desc";

	const visible = context.scene.submissions.filter((submission) => {
		if (submission.eventId !== event.id) return false;
		if (
			!(PUBLIC_SUBMISSION_STATUSES as readonly string[]).includes(
				submission.status,
			)
		) {
			return false;
		}
		const project = context.scene.projects.find(
			(candidate) => candidate.id === submission.projectId,
		);
		if (!(project?.communityUseAuth ?? false)) return false;
		return context.scene.registrations.some(
			(registration) =>
				registration.eventId === event.id &&
				registration.userId === submission.userId &&
				["APPROVED", "PENDING", "WAITLISTED"].includes(
					registration.status ?? "APPROVED",
				),
		);
	});

	const scored = visible.map((submission) => ({
		id: submission.id,
		voteCount: Math.max(0, Math.round(submission.demoScore ?? 0)),
		title:
			context.scene.projects.find(
				(candidate) => candidate.id === submission.projectId,
			)?.title ?? submission.title,
		submittedAt: submission.submittedAt ?? context.now.toISOString(),
	}));

	const sorted = [...scored].sort((a, b) => {
		let diff = 0;
		if (sort === "name") {
			diff = a.title.localeCompare(b.title);
		} else if (sort === "votecount") {
			diff = a.voteCount - b.voteCount;
		} else {
			diff =
				new Date(a.submittedAt).getTime() -
				new Date(b.submittedAt).getTime();
		}
		return order === "asc" ? diff : -diff;
	});

	const includePrivate = context.identity.user
		? visible.some((submission) => canManageSubmission(context, submission))
		: false;

	const submissions = sorted.map((entry, index) =>
		buildSubmission(context, entry.id, {
			rank: sort === "votecount" && votesVisible ? index + 1 : null,
			includePrivateFields: includePrivate,
		}),
	);

	const votingConfig = publicVotingFor(context, event.id);
	const myVotes = context.identity.user
		? (context.scene.votes?.filter(
				(vote) =>
					vote.eventId === event.id &&
					vote.userId === context.identity.user?.id,
			) ?? [])
		: [];
	const submissionIdByProject = new Map(
		visible.map((submission) => [submission.projectId, submission.id]),
	);
	const userVotes = [
		...new Set(
			myVotes
				.map((vote) => submissionIdByProject.get(vote.projectId))
				.filter((value): value is string => Boolean(value)),
		),
	];
	const remainingVotes =
		context.identity.user && votingConfig.quota !== null
			? Math.max(0, votingConfig.quota - myVotes.length)
			: null;

	return {
		submissions,
		total: submissions.length,
		userVotes,
		remainingVotes,
		publicVoting: votingConfig,
		canShowVotes: votesVisible,
	};
}

export function getSubmission(
	context: DemoContext,
	submissionId: string,
): DemoSubmissionDetail {
	const decision = decideSubmissionView(context, submissionId);
	if (!decision.canView) {
		throw new DemoNotFoundError(
			"submission",
			submissionId,
			decision.reason,
		);
	}
	const submission = findSubmission(context, submissionId);
	return buildSubmission(context, submission.id, {
		includePrivateFields: canManageSubmission(context, submission),
		rank: null,
	});
}

/* ------------------------------------------------------------------ *
 * canView / canManage projections
 * ------------------------------------------------------------------ */

export function canViewSubmission(
	context: DemoContext,
	submissionId: string,
	options?: { eventId?: string | null },
): DemoViewDecision {
	return decideSubmissionView(context, submissionId, options);
}

export function canManage(context: DemoContext, eventId: string): boolean {
	return canManageEvent(context, eventId);
}

export function canAdminister(context: DemoContext, eventId: string): boolean {
	const event = findEvent(context, eventId);
	return canAdministerEvent(context, event);
}

/* ------------------------------------------------------------------ *
 * Community stats (spec: 列表、详情、统计与关联对象共用稳定 ID)
 * ------------------------------------------------------------------ */

export interface DemoCommunityStats {
	totalEvents: number;
	totalProjects: number;
	totalMembers: number;
	upcomingEvents: number;
}

export function getCommunityStats(context: DemoContext): DemoCommunityStats {
	return {
		totalEvents: context.scene.events.length,
		totalProjects: context.scene.projects.length,
		totalMembers: context.scene.users.length,
		upcomingEvents: context.scene.events.filter(
			(event) =>
				new Date(event.startTime).getTime() > context.now.getTime(),
		).length,
	};
}

export function toPublicUserSummary(
	context: DemoContext,
	userId: string,
): DemoUserSummary | null {
	const user = context.scene.users.find(
		(candidate) => candidate.id === userId,
	);
	if (!user) return null;
	return {
		id: user.id,
		name: user.name,
		image: user.image ?? null,
		username: user.username ?? null,
		bio: user.bio ?? null,
		userRoleString: user.userRoleString ?? null,
	};
}
