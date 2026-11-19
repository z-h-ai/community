/**
 * Public surface of the demo data layer.
 *
 * Usage (server components, `generateMetadata`, Hono routes):
 *
 * ```ts
 * import { createDemoReader } from "@/server/demo";
 *
 * const reader = createDemoReader();
 * if (!reader) {
 *     // demo mode is off: keep using the real adapter, zero behaviour change
 * }
 * ```
 */

export { DEMO_ERROR_CODES, DemoNotFoundError, DemoSceneError } from "./errors";
export {
	isDemoModeEnabled,
	loadScene,
	resolveContext,
	resetSceneCache,
	DEMO_JSON_ENV,
	DEMO_READ_FAIL_ENV,
} from "./load-scene";
export {
	canAdministerEvent,
	canManageEvent,
	canManageSubmission,
	canShowVotes,
	isEventSubmissionsEnabled,
	resolveIdentity,
} from "./identity";
export type { DemoIdentityInput } from "./identity";
export {
	getCommunityStats,
	getEvent,
	getProject,
	getSeries,
	getSeriesSubscription,
	getSubmission,
	listEvents,
	listSeries,
	listSubmissions,
	canViewSubmission,
	canManage,
	canAdminister,
	canManageSeriesProjection,
} from "./projections";
export type {
	ListEventsParams,
	ListSeriesParams,
	ListSubmissionsParams,
} from "./projections";
export * from "./types";

import { resolveContext } from "./load-scene";
import {
	canAdminister,
	canManage,
	canManageSeriesProjection,
	canViewSubmission,
	getCommunityStats,
	getEvent,
	getProject,
	getSeries,
	getSeriesSubscription,
	getSubmission,
	listEvents,
	listSeries,
	listSubmissions,
} from "./projections";
import type { ListSeriesParams, ListSubmissionsParams } from "./projections";
import type { DemoContext } from "./types";

/**
 * One demo reader bound to one scene context. Every projection below shares the same
 * scene / now / role / locale, so SSR, metadata and client refetch cannot disagree.
 *
 * @returns `null` when `DEMO_JSON` is unset — callers fall through to real adapters.
 */
export function createDemoReader(input?: {
	userId?: string | null;
}): DemoReader | null {
	const context = resolveContext(input ?? null);
	if (!context) return null;
	return new DemoReader(context);
}

/**
 * Class wrapper so a resolved context can be passed around once instead of being
 * rebuilt per call. Thin: every method delegates to the pure projections.
 */
export class DemoReader {
	readonly context: DemoContext;

	constructor(context: DemoContext) {
		this.context = context;
	}

	get sceneName(): string {
		return this.context.sceneName;
	}

	get locale(): string {
		return this.context.locale;
	}

	get now(): Date {
		return this.context.now;
	}

	get identity(): DemoContext["identity"] {
		return this.context.identity;
	}

	listEvents(params?: Parameters<typeof listEvents>[1]) {
		return listEvents(this.context, params);
	}

	getEvent(eventId: string) {
		return getEvent(this.context, eventId);
	}

	listSubmissions(eventId: string, params?: ListSubmissionsParams) {
		return listSubmissions(this.context, eventId, params);
	}

	getSubmission(submissionId: string) {
		return getSubmission(this.context, submissionId);
	}

	getProject(projectId: string) {
		return getProject(this.context, projectId);
	}

	listSeries(params?: ListSeriesParams) {
		return listSeries(this.context, params);
	}

	getSeries(identifier: string) {
		return getSeries(this.context, identifier);
	}

	getSeriesSubscription(identifier: string) {
		return getSeriesSubscription(this.context, identifier);
	}

	canManageSeries(identifier: string) {
		return canManageSeriesProjection(this.context, identifier);
	}

	getStats() {
		return getCommunityStats(this.context);
	}

	canViewSubmission(
		submissionId: string,
		options?: { eventId?: string | null },
	) {
		return canViewSubmission(this.context, submissionId, options);
	}

	canManage(eventId: string) {
		return canManage(this.context, eventId);
	}

	canAdminister(eventId: string) {
		return canAdminister(this.context, eventId);
	}
}
