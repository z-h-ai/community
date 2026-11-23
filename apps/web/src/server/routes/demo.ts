/**
 * Demo read-only API (`/api/demo/*`).
 *
 * Mounted in `server/app.ts`; every request is gated on the `DEMO_JSON` environment
 * variable:
 * - unset → 404 `DEMO_DISABLED`, no fixture is ever read, real APIs untouched;
 * - set → the same `@/server/demo` projections that SSR and `generateMetadata` use,
 *   so a client refetch can never disagree with the first paint (ISOLATE).
 *
 * Rules (docs/design-system/data/README.md):
 * - read-only: no auth, mail, payment, upload or other external side effects;
 * - identity comes from the demo layer itself (`DEMO_USER`), never from a real session;
 * - hidden sensitive fields stay out of the payload (GUARD), not just out of the DOM.
 */

import {
	DEMO_ERROR_CODES,
	DemoNotFoundError,
	DemoSceneError,
	createDemoReader,
	isDemoModeEnabled,
} from "@/server/demo";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const JSON_HEADERS = {
	"Cache-Control": "no-store, must-revalidate, private",
};

function disabledResponse() {
	return {
		success: false,
		code: DEMO_ERROR_CODES.DISABLED,
		error: "Demo mode is disabled (DEMO_JSON is not set)",
	};
}

/**
 * Mirrors the 401 of the real subscription routes (`Authentication required`):
 * the demo identity is `DEMO_USER`, so a guest has no session to subscribe with.
 */
function authRequiredResponse() {
	return {
		success: false,
		error: "Authentication required",
	};
}

/** `mine=true` in the URL (`listEventSeriesSchema` coerces the same way). */
function isTruthyQuery(value: string | undefined): boolean {
	return (value ?? "").trim().toLowerCase() === "true";
}

/**
 * Demo mode is strictly read-only: subscribe/unsubscribe are real writes, so the
 * demo layer refuses them explicitly instead of faking success.
 */
function readOnlyResponse(action: string) {
	return {
		success: false,
		code: "DEMO_READ_ONLY",
		error: `Demo mode is read-only: ${action} is not available (set DEMO_JSON off to use the real API)`,
	};
}

export const demoRouter = new Hono()
	// Gate first: with demo mode off this router behaves as if it did not exist.
	// Scoped to this router's own `/demo/*` paths on purpose: the router is mounted
	// on "/" in `server/app.ts`, so a bare `.use("*")` would register as a global
	// middleware and 404 every real API mounted after it (regression F-NEW-2).
	.use("/demo/*", async (context, next) => {
		if (!isDemoModeEnabled()) {
			return context.json(disabledResponse(), 404);
		}
		await next();
	})
	.onError((error, context) => {
		if (error instanceof DemoNotFoundError) {
			return context.json(
				{
					success: false,
					code: DEMO_ERROR_CODES.NOT_FOUND,
					error: error.message,
					entity: error.entityType,
					entityId: error.entityId,
				},
				404,
			);
		}
		if (error instanceof DemoSceneError) {
			return context.json(
				{
					success: false,
					code: error.code,
					error: error.message,
					path: error.path,
				},
				503,
			);
		}
		console.error("[demo] unexpected error:", error);
		return context.json(
			{
				success: false,
				code: "DEMO_INTERNAL_ERROR",
				error: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	})
	.get(
		"/demo/scene",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo scene context",
			description:
				"Scene name, fixed clock, locale and demo identity. 404 when demo mode is off.",
			responses: { 200: { description: "Demo scene context" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: {
						scene: reader.sceneName,
						now: reader.now.toISOString(),
						locale: reader.locale,
						identity: reader.identity,
						source: process.env.DEMO_JSON ?? null,
					},
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/session",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo identity",
			description:
				"Fixture identity selected by DEMO_USER (guest when unset). Not a real session.",
			responses: { 200: { description: "Demo identity" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{ success: true, data: reader.identity },
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/stats",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo community statistics",
			responses: { 200: { description: "Community statistics" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{ success: true, data: reader.getStats() },
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/events",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo event list",
			description:
				"Query params mirror /api/events: status=active|completed|all.",
			responses: { 200: { description: "Event list" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.listEvents({
						status: context.req.query("status"),
					}),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/events/:eventId",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo event detail",
			responses: { 200: { description: "Event detail" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.getEvent(context.req.param("eventId")),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/events/:eventId/submissions",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo submission gallery",
			description:
				"Response shape mirrors GET /api/events/:eventId/submissions; vote fields are omitted when the scene hides votes.",
			responses: { 200: { description: "Submission gallery" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.listSubmissions(context.req.param("eventId"), {
						sort: context.req.query("sort"),
						order: context.req.query("order"),
					}),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/submissions/:submissionId",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo submission detail",
			description:
				"Mirrors GET /api/submissions/:submissionId; parent-event checks stay on the caller (P084 guard).",
			responses: { 200: { description: "Submission detail" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.getSubmission(
						context.req.param("submissionId"),
					),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/projects/:projectId",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo project detail",
			responses: { 200: { description: "Project detail" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.getProject(context.req.param("projectId")),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/guard",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo canView/canManage projection",
			description:
				"Explicit GUARD projection: submission visibility/manage decisions for the current demo identity.",
			responses: { 200: { description: "Guard decision" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			const submissionId = context.req.query("submissionId");
			const eventId = context.req.query("eventId");
			if (submissionId) {
				const decision = reader.canViewSubmission(submissionId, {
					eventId,
				});
				const status: ContentfulStatusCode = decision.canView
					? 200
					: 404;
				return context.json(
					{
						success: true,
						data: {
							resource: "submission",
							id: submissionId,
							...decision,
						},
					},
					status,
					JSON_HEADERS,
				);
			}
			const target = eventId ?? "";
			const decision = reader.canManage(target);
			return context.json(
				{
					success: true,
					data: {
						resource: "event",
						id: target,
						canView: true,
						reason: "public",
						canManage: decision,
					},
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/event-series",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo event series list",
			description:
				"Query params mirror GET /api/event-series: page, limit, search, mine, includeInactive, organizationId. Archived series stay out unless includeInactive=true.",
			responses: { 200: { description: "Event series list" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			// Mirrors the real route: `mine=true` without a session is a 401.
			if (
				isTruthyQuery(context.req.query("mine")) &&
				!reader.identity.user
			) {
				return context.json(authRequiredResponse(), 401);
			}
			return context.json(
				{
					success: true,
					data: reader.listSeries({
						page: context.req.query("page"),
						limit: context.req.query("limit"),
						search: context.req.query("search"),
						mine: context.req.query("mine"),
						includeInactive: context.req.query("includeInactive"),
						organizationId: context.req.query("organizationId"),
					}),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.get(
		"/demo/event-series/:identifier/subscription",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo event series subscription state",
			description:
				"Mirrors GET /api/event-series/:identifier/subscription; identity is DEMO_USER, guests get the real 401 shape. Read-only: POST/DELETE are refused with 405 DEMO_READ_ONLY.",
			responses: { 200: { description: "Subscription state" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			if (!reader.identity.user) {
				return context.json(authRequiredResponse(), 401);
			}
			return context.json(
				{
					success: true,
					data: reader.getSeriesSubscription(
						context.req.param("identifier"),
					),
				},
				200,
				JSON_HEADERS,
			);
		},
	)
	.post(
		"/demo/event-series/:identifier/subscription",
		describeRoute({
			tags: ["Demo"],
			summary: "Refused: subscribing is a real write",
			responses: { 405: { description: "DEMO_READ_ONLY" } },
		}),
		(context) =>
			context.json(readOnlyResponse("subscribing to a series"), 405),
	)
	.delete(
		"/demo/event-series/:identifier/subscription",
		describeRoute({
			tags: ["Demo"],
			summary: "Refused: unsubscribing is a real write",
			responses: { 405: { description: "DEMO_READ_ONLY" } },
		}),
		(context) =>
			context.json(readOnlyResponse("unsubscribing from a series"), 405),
	)
	.get(
		"/demo/event-series/:identifier",
		describeRoute({
			tags: ["Demo"],
			summary: "Demo event series detail",
			description:
				"Mirrors GET /api/event-series/:identifier (id or slug). Archived series 404 unless the demo identity may manage them.",
			responses: { 200: { description: "Event series detail" } },
		}),
		async (context) => {
			const reader = createDemoReader();
			if (!reader) return context.json(disabledResponse(), 404);
			return context.json(
				{
					success: true,
					data: reader.getSeries(context.req.param("identifier")),
				},
				200,
				JSON_HEADERS,
			);
		},
	);
