/**
 * Demo scene fixtures and projection DTOs.
 *
 * Source of truth for field alignment:
 * - `docs/design-system/data/contracts.md` (DTO adaptation rules)
 * - `apps/web/src/server/routes/event-projects.ts` (`serializeSubmission`)
 * - `packages/lib-server/src/database/prisma/schema.prisma` (User.role, Member.role,
 *   Event.showVotesOnGallery / submissionsEnabled, EventProjectSubmission)
 *
 * Demo mode is opt-in via the `DEMO_JSON` environment variable. When it is unset the
 * demo layer returns `null` and every caller keeps using the real adapters, so the
 * production behaviour stays byte-for-byte identical (ISOLATE).
 */

/** Prisma `User.role` values that `isAdmin()` accepts (lib-shared/src/auth/permissions.ts). */
export const SITE_ADMIN_ROLES = [
	"super_admin",
	"operation_admin",
	"admin",
] as const;

export type SiteAdminRole = (typeof SITE_ADMIN_ROLES)[number];

/** Prisma `Member.role` values that grant organization administration. */
export const ORG_ADMIN_ROLES = ["owner", "admin"] as const;

export type OrgAdminRole = (typeof ORG_ADMIN_ROLES)[number];

/** Submission statuses visible on public galleries (routes/event-projects.ts). */
export const PUBLIC_SUBMISSION_STATUSES = [
	"SUBMITTED",
	"UNDER_REVIEW",
	"APPROVED",
	"AWARDED",
] as const;

/** Registration statuses that satisfy the "submitter registered" gate. */
export const ACTIVE_REGISTRATION_STATUSES = [
	"APPROVED",
	"PENDING",
	"WAITLISTED",
] as const;

export type SubmissionStatus =
	| (typeof PUBLIC_SUBMISSION_STATUSES)[number]
	| "REJECTED";

export interface DemoUserFixture {
	id: string;
	name: string;
	username?: string | null;
	image?: string | null;
	bio?: string | null;
	/** Mirrors `User.role` (schema.prisma). `null`/absent = regular user. */
	role?: SiteAdminRole | null;
	/** Mirrors `User.userRoleString` — display-only label, never an authorization source. */
	userRoleString?: string | null;
	/**
	 * Private contact fields. Only projected when the caller can manage the
	 * submission/event (mirrors `includePrivateFields` in `serializeSubmission`).
	 */
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
	region?: string | null;
	currentWorkOn?: string | null;
}

export interface DemoOrganizationFixture {
	id: string;
	name: string;
	slug: string;
	summary?: string | null;
	logo?: string | null;
	coverImage?: string | null;
	isPublic?: boolean;
}

export interface DemoMembershipFixture {
	organizationId: string;
	userId: string;
	/** Mirrors `Member.role`. Defaults to `"member"`. */
	role?: OrgAdminRole | "member";
}

export interface DemoEventFixture {
	id: string;
	title: string;
	shortId?: string | null;
	shortDescription?: string | null;
	description?: string | null;
	/** Mirrors `Event.seriesId` — the series detail projection groups on it. */
	seriesId?: string | null;
	organizationId?: string | null;
	/** Mirrors `Event.organizerId` — first branch of `canManageEvent`. */
	organizerId?: string | null;
	/** User ids with an accepted `EventAdmin` row (`canEditEvent = true`). */
	adminIds?: string[];
	type: string;
	status?: string;
	/** `null` keeps the legacy default: HACKATHON or requireProjectSubmission. */
	submissionsEnabled?: boolean | null;
	requireProjectSubmission?: boolean;
	showVotesOnGallery?: boolean | null;
	votingOpen?: boolean;
	registrationOpen?: boolean;
	submissionsOpen?: boolean;
	startTime: string;
	endTime: string;
	coverImage?: string | null;
	location?: string | null;
	isOnline?: boolean;
	isExternalEvent?: boolean;
	externalUrl?: string | null;
	/**
	 * Overrides for the public voting policy. Missing keys fall back to
	 * `DEFAULT_HACKATHON_VOTING` (features/hackathon/config.ts): allowPublicVoting true,
	 * scope PARTICIPANTS, mode FIXED_QUOTA, quota 3.
	 */
	publicVoting?: {
		allowPublicVoting?: boolean;
		scope?: "ALL" | "REGISTERED" | "PARTICIPANTS";
		mode?: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
		quota?: number | null;
	};
}

export interface DemoProjectFixture {
	id: string;
	title: string;
	shortId?: string | null;
	tagline?: string | null;
	description?: string | null;
	url?: string | null;
	ownerId: string;
	memberIds: string[];
	/** Public gallery gate: `project.communityUseAuth` in the real API. */
	communityUseAuth?: boolean;
	/** Fallback chain for `coverImage`: attachments image → screenshots[0]. */
	screenshots?: string[];
	customFields?: Record<string, unknown> | null;
}

export interface DemoAttachmentFixture {
	id?: string;
	fileName: string;
	fileUrl: string;
	fileType: string;
	mimeType?: string;
	fileSize?: number;
	order?: number;
}

export interface DemoSubmissionFixture {
	id: string;
	title: string;
	eventId: string;
	projectId: string;
	userId: string;
	status: SubmissionStatus;
	submissionType?: string;
	description?: string | null;
	/** Submission-time snapshot (`EventProjectSubmission.projectSnapshot`). */
	projectSnapshot?: Record<string, unknown> | null;
	/**
	 * Demo-only ranking seed. Registered projection rule: `demoScore` maps 1:1 to the
	 * public `voteCount` (see apps/web/fixtures/demo/README.md).
	 */
	demoScore?: number;
	submittedAt?: string;
	updatedAt?: string;
	attachments?: DemoAttachmentFixture[];
}

export interface DemoRegistrationFixture {
	eventId: string;
	userId: string;
	/** Mirrors `EventRegistration.status`; defaults to `"APPROVED"`. */
	status?: "APPROVED" | "PENDING" | "WAITLISTED" | "REJECTED" | "CANCELLED";
	registeredAt?: string;
}

export interface DemoVoteFixture {
	eventId: string;
	projectId: string;
	userId: string;
}

/**
 * Mirrors `EventSeries` (schema.prisma). Ownership follows the real writer rule
 * (`normalizeEventSeriesOwner`): exactly one of `organizerId` / `organizationId`.
 */
export interface DemoSeriesFixture {
	id: string;
	/** Unique (mirrors `EventSeries.slug @unique`). */
	slug: string;
	title: string;
	description?: string | null;
	richContent?: string | null;
	coverImage?: string | null;
	logoImage?: string | null;
	tags?: string[];
	organizerId?: string | null;
	organizationId?: string | null;
	/** Defaults to `true`; `false` mirrors `deactivateEventSeries` (archived). */
	isActive?: boolean;
	/**
	 * Deterministic timestamps (real rows always carry them). Absent values fall
	 * back to the scene clock so the projection never reads the wall clock.
	 */
	createdAt?: string;
	updatedAt?: string;
}

/** Mirrors `EventSeriesSubscription` (schema.prisma). */
export interface DemoSeriesSubscriptionFixture {
	seriesId: string;
	userId: string;
	notifyEmail?: boolean;
	notifyInApp?: boolean;
	createdAt?: string;
	updatedAt?: string;
}

export interface DemoPostFixture {
	id: string;
	title: string;
	authorId: string;
}

export interface DemoTaskFixture {
	id: string;
	title: string;
	assigneeId: string;
}

export interface DemoScene {
	/** Scene name: full / empty / partial / votes-hidden / submissions-disabled / read-fail. */
	scene: string;
	/** Fixed clock shared by every projection ("同一场景上下文": scene/now/role/locale). */
	clock: string;
	locale?: string;
	/**
	 * When true `loadScene()` throws a `DemoSceneError` with code `DEMO_READ_FAIL` so
	 * pages can render their error boundary instead of silently showing an empty state.
	 */
	readFail?: boolean;
	users: DemoUserFixture[];
	organizations: DemoOrganizationFixture[];
	memberships: DemoMembershipFixture[];
	events: DemoEventFixture[];
	projects: DemoProjectFixture[];
	submissions: DemoSubmissionFixture[];
	registrations: DemoRegistrationFixture[];
	series?: DemoSeriesFixture[];
	seriesSubscriptions?: DemoSeriesSubscriptionFixture[];
	votes?: DemoVoteFixture[];
	posts?: DemoPostFixture[];
	tasks?: DemoTaskFixture[];
}

/* ------------------------------------------------------------------ *
 * Identity
 * ------------------------------------------------------------------ */

/**
 * Coarse identity buckets used by the acceptance matrix
 * (GUEST / USER / ORG_ADMIN / SITE_ADMIN, see q-contract-v1.md §3.1).
 */
export const DEMO_ROLES = {
	GUEST: "GUEST",
	USER: "USER",
	ORG_ADMIN: "ORG_ADMIN",
	SITE_ADMIN: "SITE_ADMIN",
} as const;

export type DemoRole = (typeof DEMO_ROLES)[keyof typeof DEMO_ROLES];

export interface DemoUserSummary {
	id: string;
	name: string;
	image: string | null;
	username: string | null;
	bio: string | null;
	userRoleString: string | null;
}

export interface DemoMembershipSummary {
	organizationId: string;
	organizationSlug: string;
	organizationName: string;
	role: OrgAdminRole | "member";
	isOrgAdmin: boolean;
}

export interface DemoIdentity {
	role: DemoRole;
	user: DemoUserSummary | null;
	isSiteAdmin: boolean;
	memberships: DemoMembershipSummary[];
}

/* ------------------------------------------------------------------ *
 * Scene context (scene / now / role / locale)
 * ------------------------------------------------------------------ */

export interface DemoContext {
	scene: DemoScene;
	sceneName: string;
	/** Absolute path of the JSON file `DEMO_JSON` points at. */
	source: string;
	/** Fixed clock from the scene — projections never read the wall clock. */
	now: Date;
	locale: string;
	identity: DemoIdentity;
}

/* ------------------------------------------------------------------ *
 * Projection DTOs (aligned with contracts.md / serializeSubmission)
 * ------------------------------------------------------------------ */

export interface PublicVotingConfig {
	allowPublicVoting: boolean;
	scope: "ALL" | "REGISTERED" | "PARTICIPANTS";
	mode: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
	quota: number | null;
}

export interface DemoAttachment {
	id: string | null;
	fileName: string;
	fileUrl: string;
	fileType: string;
	mimeType: string | null;
	fileSize: number | null;
	order: number | null;
}

export interface DemoTeamMember extends DemoUserSummary {
	role: "LEADER" | "MEMBER";
	/** Present only when the caller may see private fields. */
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
	region?: string | null;
	currentWorkOn?: string | null;
}

export interface DemoSubmissionDetail {
	id: string;
	/** Same value as `id` (real serializer: `submissionId: submission.id`). */
	submissionId: string;
	projectId: string;
	eventId: string;
	name: string;
	tagline: string | null;
	description: string | null;
	demoUrl: string | null;
	communityUseAuthorization: boolean;
	status: SubmissionStatus;
	/**
	 * Vote fields are omitted entirely (not zeroed) when the scene hides votes, so the
	 * server response itself carries no sensitive data (GUARD, not DOM hiding).
	 */
	voteCount?: number;
	baseVoteCount?: number;
	manualVoteAdjustment?: number;
	rank?: number | null;
	submittedAt: string;
	updatedAt: string;
	coverImage: string | null;
	attachments: DemoAttachment[];
	teamLeader: DemoTeamMember | null;
	teamMembers: DemoTeamMember[];
	teamSize: number;
	submitter: DemoUserSummary & { image: string | null };
	event: {
		id: string;
		title: string;
		startTime: string;
		endTime: string;
	};
	awards: Array<{ id: string; award: string }>;
	customFields: Record<string, unknown> | null;
	/** Present only when the caller may see private fields. */
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
}

export interface DemoSubmissionList {
	submissions: DemoSubmissionDetail[];
	total: number;
	userVotes: string[];
	remainingVotes: number | null;
	publicVoting: PublicVotingConfig;
	canShowVotes: boolean;
}

export interface DemoEventSummary {
	id: string;
	shortId: string | null;
	title: string;
	shortDescription: string | null;
	coverImage: string | null;
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	organizationId: string | null;
	submissionCount: number;
	submissionsEnabled: boolean;
	isEnded: boolean;
}

export interface DemoEventDetail extends DemoEventSummary {
	description: string | null;
	location: string | null;
	isOnline: boolean;
	votingOpen: boolean;
	isVotingOpen: boolean;
	isSubmissionsOpen: boolean;
	showVotesOnGallery: boolean;
	canShowVotes: boolean;
	registrationOpen: boolean;
	/** Mirrors `isEventAdmin` from `GET /api/events/:id`. */
	isEventAdmin: boolean;
	approvedRegistrationCount: number;
	registration: "APPROVED" | "PENDING" | "WAITLISTED" | null;
	organization: {
		id: string;
		name: string;
		slug: string;
		logo: string | null;
	} | null;
}

export interface DemoProjectDetail {
	id: string;
	shortId: string | null;
	title: string;
	tagline: string | null;
	description: string | null;
	url: string | null;
	coverImage: string | null;
	communityUseAuthorization: boolean;
	ownerId: string;
	memberIds: string[];
	submissionIds: string[];
	eventIds: string[];
}

export interface DemoEventList {
	events: DemoEventSummary[];
	total: number;
}

/* ------------------------------------------------------------------ *
 * Series projections (aligned with GET /api/event-series[/:identifier])
 * ------------------------------------------------------------------ */

/** `organizer` select of `eventSeriesSummaryInclude` (routes/event-series.ts). */
export interface DemoSeriesOrganizer {
	id: string;
	name: string;
	image: string | null;
	username: string | null;
}

/** `organization` select of `eventSeriesSummaryInclude`. */
export interface DemoSeriesOrganization {
	id: string;
	name: string;
	slug: string;
	logo: string | null;
}

export interface DemoSeriesCounts {
	events: number;
	subscriptions: number;
}

/**
 * One row of `GET /api/event-series`. Field set mirrors the Prisma include used by
 * `listEventSeries` (all scalars + organizer/organization/_count), so a page-side
 * demo branch can consume it through the same `EventSeriesSummary` type.
 */
export interface DemoSeriesSummary {
	id: string;
	slug: string;
	title: string;
	description: string | null;
	coverImage: string | null;
	logoImage: string | null;
	tags: string[];
	isActive: boolean;
	organizerId: string | null;
	organizationId: string | null;
	/** `null` when the series is organization-owned (real relation stays `null`). */
	organizer: DemoSeriesOrganizer | null;
	organization: DemoSeriesOrganization | null;
	_count: DemoSeriesCounts;
	createdAt: string;
	updatedAt: string;
}

/** Row of `detail.events[]` — the PUBLISHED-only include of `getEventSeriesDetailByIdentifier`. */
export interface DemoSeriesEventSummary {
	id: string;
	shortId: string | null;
	title: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	/** Real `Event.address`; the fixture field is `location`. */
	address: string | null;
	coverImage: string | null;
	organizer: DemoSeriesOrganizer | null;
	organization: DemoSeriesOrganization | null;
	_count: {
		/** Registrations with status APPROVED/PENDING (real `_count.registrations` where). */
		registrations: number;
	};
}

export interface DemoSeriesDetail extends DemoSeriesSummary {
	richContent: string | null;
	/** PUBLISHED events of the series, `startTime` asc (real query order). */
	events: DemoSeriesEventSummary[];
}

export interface DemoSeriesPagination {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

export interface DemoSeriesList {
	series: DemoSeriesSummary[];
	pagination: DemoSeriesPagination;
}

export interface DemoSeriesSubscription {
	id: string;
	seriesId: string;
	userId: string;
	notifyEmail: boolean;
	notifyInApp: boolean;
	createdAt: string;
	updatedAt: string;
}

/** Response shape of `GET /api/event-series/:identifier/subscription`. */
export interface DemoSeriesSubscriptionState {
	subscribed: boolean;
	subscription: DemoSeriesSubscription | null;
}

export interface DemoViewDecision {
	canView: boolean;
	/** Machine-readable reason so pages can pick 404 / login / forbidden / retry. */
	reason:
		| "public"
		| "not-found"
		| "parent-mismatch"
		| "submissions-disabled"
		| "not-public"
		| "submitter-not-registered"
		| "status-not-public"
		| "no-session";
	canManage: boolean;
}
