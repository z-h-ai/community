/**
 * Demo identity + permission projections.
 *
 * Every rule below mirrors a real implementation so GUARD tests exercise the actual
 * permission model instead of a parallel one:
 * - site admin: `isAdmin()` in packages/lib-shared/src/auth/permissions.ts
 * - event manage: `canManageEvent()` in apps/web/src/features/permissions/events.ts
 *   (organizer → accepted event admin with edit rights → organization owner/admin;
 *   note: no site-admin bypass, matching the real behaviour)
 * - submission manage: `canManageSubmission()` / `canAdministerEvent()` in
 *   apps/web/src/server/routes/event-projects.ts
 * - guest = no session at all
 */

import { DemoNotFoundError, DemoSceneError } from "./errors";
import {
	ACTIVE_REGISTRATION_STATUSES,
	DEMO_ROLES,
	ORG_ADMIN_ROLES,
	PUBLIC_SUBMISSION_STATUSES,
	SITE_ADMIN_ROLES,
} from "./types";
import type {
	DemoContext,
	DemoEventFixture,
	DemoIdentity,
	DemoMembershipSummary,
	DemoScene,
	DemoSeriesFixture,
	DemoSubmissionFixture,
	DemoUserFixture,
	DemoUserSummary,
	DemoViewDecision,
	OrgAdminRole,
	SiteAdminRole,
} from "./types";

export interface DemoIdentityInput {
	/** Fixture user id or username. `null`/undefined = guest. */
	userId?: string | null;
}

export const DEMO_USER_ENV = "DEMO_USER";

function toSummary(user: DemoUserFixture): DemoUserSummary {
	return {
		id: user.id,
		name: user.name,
		image: user.image ?? null,
		username: user.username ?? null,
		bio: user.bio ?? null,
		userRoleString: user.userRoleString ?? null,
	};
}

export function isSiteAdminRole(role: string | null | undefined): boolean {
	return (
		typeof role === "string" &&
		(SITE_ADMIN_ROLES as readonly string[]).includes(role)
	);
}

export function isOrgAdminRole(role: string | null | undefined): boolean {
	return (
		typeof role === "string" &&
		(ORG_ADMIN_ROLES as readonly string[]).includes(role)
	);
}

/**
 * Resolves the demo identity for a scene context.
 *
 * Order: explicit `input.userId` → `DEMO_USER` environment variable → guest.
 * Guest identity is "no session"; it never falls back to a fixture user.
 */
export function resolveIdentity(
	scene: DemoScene,
	input?: DemoIdentityInput | null,
): DemoIdentity {
	const fromEnv = (process.env[DEMO_USER_ENV] ?? "").trim();
	const requested = input?.userId ?? (fromEnv.length > 0 ? fromEnv : null);

	if (!requested) {
		return {
			role: DEMO_ROLES.GUEST,
			user: null,
			isSiteAdmin: false,
			memberships: [],
		};
	}

	const user = scene.users.find(
		(candidate) =>
			candidate.id === requested || candidate.username === requested,
	);

	if (!user) {
		throw new DemoSceneError(
			"DEMO_IDENTITY_NOT_FOUND",
			`${DEMO_USER_ENV}="${requested}" does not match any user in scene "${scene.scene}"`,
		);
	}

	const memberships: DemoMembershipSummary[] = [];
	for (const membership of scene.memberships) {
		if (membership.userId !== user.id) continue;
		const organization = scene.organizations.find(
			(candidate) => candidate.id === membership.organizationId,
		);
		if (!organization) continue;
		const role = (membership.role ?? "member") as OrgAdminRole | "member";
		memberships.push({
			organizationId: organization.id,
			organizationSlug: organization.slug,
			organizationName: organization.name,
			role,
			isOrgAdmin: isOrgAdminRole(role),
		});
	}

	const siteAdmin = isSiteAdminRole(user.role);
	const orgAdmin = memberships.some((membership) => membership.isOrgAdmin);

	return {
		role: siteAdmin
			? DEMO_ROLES.SITE_ADMIN
			: orgAdmin
				? DEMO_ROLES.ORG_ADMIN
				: DEMO_ROLES.USER,
		user: toSummary(user),
		isSiteAdmin: siteAdmin,
		memberships,
	};
}

/* ------------------------------------------------------------------ *
 * Scene lookups
 * ------------------------------------------------------------------ */

export function findEvent(
	context: DemoContext,
	eventId: string,
): DemoEventFixture {
	const event = context.scene.events.find(
		(candidate) =>
			candidate.id === eventId || candidate.shortId === eventId,
	);
	if (!event) {
		throw new DemoNotFoundError("event", eventId, "no fixture row");
	}
	return event;
}

export function findSubmission(
	context: DemoContext,
	submissionId: string,
): DemoSubmissionFixture {
	const submission = context.scene.submissions.find(
		(candidate) => candidate.id === submissionId,
	);
	if (!submission) {
		throw new DemoNotFoundError(
			"submission",
			submissionId,
			"no fixture row",
		);
	}
	return submission;
}

export function findUser(
	context: DemoContext,
	userId: string,
): DemoUserFixture | null {
	return (
		context.scene.users.find((candidate) => candidate.id === userId) ?? null
	);
}

/**
 * Series lookup by id **or** slug — mirrors `resolveEventSeriesIdentifier` +
 * `findFirst({ OR: [{ id }, { slug }] })` in queries/event-series.ts.
 */
export function findSeries(
	context: DemoContext,
	identifier: string,
): DemoSeriesFixture {
	const series = (context.scene.series ?? []).find(
		(candidate) =>
			candidate.id === identifier || candidate.slug === identifier,
	);
	if (!series) {
		throw new DemoNotFoundError("series", identifier, "no fixture row");
	}
	return series;
}

/* ------------------------------------------------------------------ *
 * Guards
 * ------------------------------------------------------------------ */

/** Mirrors `canManageEvent` (features/permissions/events.ts) — no site-admin bypass. */
export function canManageEvent(context: DemoContext, eventId: string): boolean {
	const identity = context.identity;
	if (!identity.user) return false;
	const event = context.scene.events.find(
		(candidate) =>
			candidate.id === eventId || candidate.shortId === eventId,
	);
	if (!event) return false;
	if (event.organizerId && event.organizerId === identity.user.id)
		return true;
	if ((event.adminIds ?? []).includes(identity.user.id)) return true;
	return context.scene.memberships.some(
		(membership) =>
			membership.userId === identity.user?.id &&
			membership.organizationId === event.organizationId &&
			isOrgAdminRole(membership.role),
	);
}

/** Mirrors `canAdministerEvent` (routes/event-projects.ts) — organizer or org owner/admin. */
export function canAdministerEvent(
	context: DemoContext,
	event: DemoEventFixture,
): boolean {
	const identity = context.identity;
	if (!identity.user) return false;
	if (event.organizerId && event.organizerId === identity.user.id)
		return true;
	return context.scene.memberships.some(
		(membership) =>
			membership.userId === identity.user?.id &&
			membership.organizationId === event.organizationId &&
			isOrgAdminRole(membership.role),
	);
}

/** Mirrors `canManageSubmission` (routes/event-projects.ts). */
export function canManageSubmission(
	context: DemoContext,
	submission: DemoSubmissionFixture,
): boolean {
	const identity = context.identity;
	if (!identity.user) return false;
	const project = context.scene.projects.find(
		(candidate) => candidate.id === submission.projectId,
	);
	if (project && project.ownerId === identity.user.id) return true;
	if (submission.userId === identity.user.id) return true;
	const event = context.scene.events.find(
		(candidate) => candidate.id === submission.eventId,
	);
	return event ? canAdministerEvent(context, event) : false;
}

/** Mirrors `isEventSubmissionsEnabled` (features/event-submissions/utils). */
export function isEventSubmissionsEnabled(event: DemoEventFixture): boolean {
	if (
		event.submissionsEnabled === null ||
		event.submissionsEnabled === undefined
	) {
		return (
			event.type === "HACKATHON" ||
			event.requireProjectSubmission === true
		);
	}
	return event.submissionsEnabled;
}

/**
 * Mirrors `assertSeriesManagePermission` (routes/event-series.ts): the organizer
 * themself, or an owner/admin of the owning organization. Note: no site-admin
 * bypass, matching the real behaviour.
 */
export function canManageSeries(
	context: DemoContext,
	series: DemoSeriesFixture,
): boolean {
	const identity = context.identity;
	if (!identity.user) return false;
	if (series.organizerId && series.organizerId === identity.user.id) {
		return true;
	}
	return context.scene.memberships.some(
		(membership) =>
			membership.userId === identity.user?.id &&
			membership.organizationId === series.organizationId &&
			isOrgAdminRole(membership.role),
	);
}

/** Mirrors `showVotesOnGallery` derivation on the submissions page. */
export function canShowVotes(event: DemoEventFixture): boolean {
	return event.type === "HACKATHON" && (event.showVotesOnGallery ?? true);
}

function hasActiveRegistration(
	context: DemoContext,
	eventId: string,
	userId: string,
): boolean {
	return context.scene.registrations.some(
		(registration) =>
			registration.eventId === eventId &&
			registration.userId === userId &&
			(ACTIVE_REGISTRATION_STATUSES as readonly string[]).includes(
				registration.status ?? "APPROVED",
			),
	);
}

/**
 * `canView` projection for a submission in the current scene context.
 *
 * The decision is the server-side triple gate from routes/event-projects.ts:
 * public status ∧ public project ∧ submitter registered ∧ submissions enabled.
 * Guests and non-managers get the same answer because visibility, not identity,
 * drives the public gate.
 */
export function decideSubmissionView(
	context: DemoContext,
	submissionId: string,
	options?: { eventId?: string | null },
): DemoViewDecision {
	let submission: DemoSubmissionFixture;
	try {
		submission = findSubmission(context, submissionId);
	} catch {
		return { canView: false, reason: "not-found", canManage: false };
	}

	if (options?.eventId && submission.eventId !== options.eventId) {
		return { canView: false, reason: "parent-mismatch", canManage: false };
	}

	const event = context.scene.events.find(
		(candidate) => candidate.id === submission.eventId,
	);
	if (!event) {
		return { canView: false, reason: "not-found", canManage: false };
	}
	if (!isEventSubmissionsEnabled(event)) {
		return {
			canView: false,
			reason: "submissions-disabled",
			canManage: false,
		};
	}
	const project = context.scene.projects.find(
		(candidate) => candidate.id === submission.projectId,
	);
	const canManage = canManageSubmission(context, submission);
	if (!(project?.communityUseAuth ?? false) && !canManage) {
		return { canView: false, reason: "not-public", canManage };
	}
	if (
		!(PUBLIC_SUBMISSION_STATUSES as readonly string[]).includes(
			submission.status,
		)
	) {
		return { canView: false, reason: "status-not-public", canManage };
	}
	if (!hasActiveRegistration(context, event.id, submission.userId)) {
		return {
			canView: false,
			reason: "submitter-not-registered",
			canManage,
		};
	}
	return { canView: true, reason: "public", canManage };
}

export type { SiteAdminRole };
