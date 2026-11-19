/**
 * Route-level smoke test for `/api/demo/*` — real Hono request cycle, no HTTP server.
 *
 * Run (from apps/web, in a workspace with dependencies installed):
 *
 *     pnpm exec tsx fixtures/demo/smoke-routes.mts
 *
 * The router is mounted on a Hono app with `basePath("/api")`, mirroring the mount in
 * `apps/web/src/server/app.ts`. Covers the ISOLATE gate (DEMO_JSON unset → 404
 * DEMO_DISABLED), the per-scene happy paths, and error mapping (404 not-found,
 * 404 parent-mismatch guard, 503 DEMO_READ_FAIL).
 */

import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";

const DEMO_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCENE = (name: string) => path.join(DEMO_DIR, `${name}.json`);

/**
 * Removes an env var outright. Assigning `undefined` would store the string
 * "undefined", which `isDemoModeEnabled()` would treat as "demo mode on".
 */
function clearEnv(name: string): void {
	delete process.env[name];
}

const { demoRouter } = await import("@/server/routes/demo");

/** Same wiring shape as `apps/web/src/server/app.ts`. */
const app = new Hono().basePath("/api").route("/", demoRouter);

/**
 * Regression guard for F-NEW-2: a real route mounted AFTER the demo router must
 * never be intercepted by the demo gate (mirrors `app.ts` mount order).
 */
const appWithRealRoute = new Hono()
	.basePath("/api")
	.route("/", demoRouter)
	.get("/__smoke_real_ping", (context) => context.json({ ok: true }));

type Summary = { label: string; status: string; detail: string };
const results: Summary[] = [];

async function json(
	pathname: string,
	target: Hono = app,
	method: "GET" | "POST" | "DELETE" = "GET",
): Promise<{ status: number; body: any }> {
	const response = await target.request(pathname, { method });
	let body: any = null;
	try {
		body = await response.json();
	} catch {
		body = null;
	}
	return { status: response.status, body };
}

async function check(label: string, body: () => Promise<string>) {
	try {
		results.push({ label, status: "PASS", detail: await body() });
	} catch (error) {
		results.push({
			label,
			status: "FAIL",
			detail: `unexpected failure :: ${(error as Error).message}`,
		});
	}
}

async function main() {
	// 1. ISOLATE: demo off → the whole router behaves as if it did not exist.
	clearEnv("DEMO_JSON");
	clearEnv("DEMO_USER");
	await check("closed /api/demo/scene → 404 DEMO_DISABLED", async () => {
		const { status, body } = await json("/api/demo/scene");
		assert.equal(status, 404);
		assert.equal(body.code, "DEMO_DISABLED");
		const events = await json("/api/demo/events");
		assert.equal(events.status, 404);
		const series = await json("/api/demo/event-series");
		assert.equal(series.status, 404);
		assert.equal(series.body.code, "DEMO_DISABLED");
		const seriesDetail = await json("/api/demo/event-series/series-lab");
		assert.equal(seriesDetail.status, 404);
		const subscription = await json(
			"/api/demo/event-series/series-lab/subscription",
		);
		assert.equal(subscription.status, 404);
		return `status=404 code=${body.code} (all /api/demo/* endpoints gated, incl. new event-series routes)`;
	});

	// 1b. F-NEW-2 regression: demo off → a real route mounted after the demo
	// router is reachable (the gate must not be a global middleware).
	await check(
		"closed real route after mount → 200 (gate is not global)",
		async () => {
			const { status, body } = await json(
				"/api/__smoke_real_ping",
				appWithRealRoute,
			);
			assert.equal(status, 200);
			assert.equal(body.ok, true);
			return "status=200 (no DEMO_DISABLED interception)";
		},
	);

	// 2. full scene: happy paths through the HTTP surface.
	process.env.DEMO_JSON = SCENE("full");
	await check("full real route after mount → still 200", async () => {
		const { status, body } = await json(
			"/api/__smoke_real_ping",
			appWithRealRoute,
		);
		assert.equal(status, 200);
		const scene = await json("/api/demo/scene");
		assert.equal(scene.status, 200);
		return `ping=${status} demo scene=${scene.status} (both paths alive)`;
	});
	await check("full /api/demo/scene → 200", async () => {
		const { status, body } = await json("/api/demo/scene");
		assert.equal(status, 200);
		assert.equal(body.data.scene, "full");
		assert.equal(body.data.identity.role, "GUEST");
		return `scene=${body.data.scene} now=${body.data.now} role=${body.data.identity.role}`;
	});
	await check("full /api/demo/events → 200", async () => {
		const { status, body } = await json("/api/demo/events?status=all");
		assert.equal(status, 200);
		assert.equal(body.data.total, 3);
		assert.equal(body.data.events[0].id, "ev-past");
		return `total=${body.data.total} first=${body.data.events[0].id}`;
	});
	await check("full /api/demo/events/ev-lab → 200", async () => {
		const { status, body } = await json("/api/demo/events/ev-lab");
		assert.equal(status, 200);
		assert.equal(body.data.title, "城市开源共创日");
		assert.equal(body.data.canShowVotes, true);
		assert.equal(body.data.isEventAdmin, false);
		return `title=${body.data.title} isEventAdmin=false`;
	});
	await check("full /api/demo/events/ev-lab/submissions → 200", async () => {
		const { status, body } = await json(
			"/api/demo/events/ev-lab/submissions",
		);
		assert.equal(status, 200);
		assert.equal(body.data.total, 6);
		assert.equal(body.data.submissions[0].id, "sub-map");
		assert.equal(body.data.submissions[0].voteCount, 18);
		return `total=${body.data.total} first=${body.data.submissions[0].id} voteCount=18`;
	});
	await check("full /api/demo/submissions/sub-map → 200", async () => {
		const { status, body } = await json("/api/demo/submissions/sub-map");
		assert.equal(status, 200);
		assert.equal(body.data.submissionId, body.data.id);
		assert.equal(body.data.teamLeader.name, "林川");
		assert.equal(body.data.teamSize, 2);
		assert.equal(
			body.data.email,
			undefined,
			"guest must not receive private fields",
		);
		return `id===submissionId teamLeader=${body.data.teamLeader.name} privateFields=omitted`;
	});
	await check("full /api/demo/submissions/does-not-exist → 404", async () => {
		const { status, body } = await json(
			"/api/demo/submissions/does-not-exist",
		);
		assert.equal(status, 404);
		assert.equal(body.code, "DEMO_NOT_FOUND");
		return `code=${body.code}`;
	});
	await check(
		"full /api/demo/guard?submissionId=sub-map → 200 canView",
		async () => {
			const { status, body } = await json(
				"/api/demo/guard?submissionId=sub-map",
			);
			assert.equal(status, 200);
			assert.equal(body.data.canView, true);
			assert.equal(body.data.canManage, false);
			return `canView=true canManage=false reason=${body.data.reason}`;
		},
	);
	await check("full /api/demo/guard parent mismatch → 404", async () => {
		const { status, body } = await json(
			"/api/demo/guard?submissionId=sub-map&eventId=ev-next",
		);
		assert.equal(status, 404);
		assert.equal(body.data.reason, "parent-mismatch");
		return `status=404 reason=${body.data.reason}`;
	});
	await check(
		"full /api/demo/guard?eventId=ev-lab&DEMO_USER=lin → canManage",
		async () => {
			process.env.DEMO_USER = "lin";
			const { status, body } = await json(
				"/api/demo/guard?eventId=ev-lab",
			);
			assert.equal(status, 200);
			assert.equal(body.data.canManage, true);
			return "role=ORG_ADMIN canManage=true";
		},
	);
	await check(
		"full /api/demo/projects/proj-library → 200 independent",
		async () => {
			const { status, body } = await json(
				"/api/demo/projects/proj-library",
			);
			assert.equal(status, 200);
			assert.deepEqual(body.data.submissionIds, []);
			return "submissionIds=[] (never in a gallery)";
		},
	);

	// 2b. series domain (IMPL-M-02): list / detail / subscription read-only surface.
	clearEnv("DEMO_USER");
	await check("full /api/demo/event-series → 200 list", async () => {
		const { status, body } = await json("/api/demo/event-series");
		assert.equal(status, 200);
		assert.equal(body.success, true);
		assert.equal(body.data.pagination.total, 2, "archived stays out");
		assert.deepEqual(
			body.data.series.map((entry: any) => entry.id),
			["series-lab", "series-talk"],
		);
		const row = body.data.series[0];
		for (const field of [
			"id",
			"slug",
			"title",
			"description",
			"coverImage",
			"logoImage",
			"tags",
			"isActive",
			"organizationId",
			"organizerId",
			"organization",
			"organizer",
			"_count",
			"createdAt",
			"updatedAt",
		]) {
			assert.ok(field in row, `series row missing ${field}`);
		}
		assert.equal(row._count.events, 2);
		assert.equal(row._count.subscriptions, 2);
		assert.equal(row.organization.slug, "makers");
		return `total=${body.data.pagination.total} first=${row.slug} _count.events=2 _count.subscriptions=2`;
	});
	await check(
		"full /api/demo/event-series?includeInactive=true → 3",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series?includeInactive=true",
			);
			assert.equal(status, 200);
			assert.equal(body.data.pagination.total, 3);
			assert.equal(
				body.data.series.at(-1).isActive,
				false,
				"archived row is exposed with isActive=false",
			);
			return `total=3 archived=${body.data.series.at(-1).slug}`;
		},
	);
	await check(
		"full /api/demo/event-series/series-lab → 200 detail",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series/series-lab",
			);
			assert.equal(status, 200);
			assert.equal(body.data.richContent?.includes("<strong>"), true);
			assert.deepEqual(
				body.data.events.map((event: any) => event.id),
				["ev-lab", "ev-next"],
				"PUBLISHED events, startTime asc",
			);
			for (const field of [
				"id",
				"shortId",
				"title",
				"startTime",
				"isOnline",
				"address",
				"organization",
				"_count",
			]) {
				assert.ok(
					field in body.data.events[0],
					`event row missing ${field}`,
				);
			}
			assert.equal(body.data.events[0].address, "深圳·南山区");
			assert.equal(body.data.events[0]._count.registrations, 6);
			return `events=[ev-lab,ev-next] address=${body.data.events[0].address} registrations=6`;
		},
	);
	await check(
		"full /api/demo/event-series/accessibility-lab → 200 (slug lookup)",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series/accessibility-lab",
			);
			assert.equal(status, 200);
			assert.equal(body.data.id, "series-lab");
			return "slug resolves to series-lab";
		},
	);
	await check(
		"full /api/demo/event-series/series-talk → 200 with zero PUBLISHED events",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series/series-talk",
			);
			assert.equal(status, 200);
			assert.deepEqual(body.data.events, []);
			assert.equal(
				body.data._count.events,
				1,
				"count mirrors the real asymmetry",
			);
			assert.equal(body.data.coverImage, null);
			assert.equal(body.data.organizer.name, "林川");
			return "events=[] _count.events=1 cover=null organizer=林川";
		},
	);
	await check(
		"full /api/demo/event-series/series-archived (guest) → 404",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series/series-archived",
			);
			assert.equal(status, 404);
			assert.equal(body.code, "DEMO_NOT_FOUND");
			assert.equal(body.entity, "series");
			return `status=404 code=${body.code} entity=${body.entity}`;
		},
	);
	await check("full /api/demo/event-series/nope → 404", async () => {
		const { status, body } = await json("/api/demo/event-series/nope");
		assert.equal(status, 404);
		assert.equal(body.code, "DEMO_NOT_FOUND");
		return `code=${body.code}`;
	});
	await check(
		"full /api/demo/event-series/series-lab/subscription (guest) → 401",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series/series-lab/subscription",
			);
			assert.equal(status, 401);
			assert.equal(body.error, "Authentication required");
			return "guest → 401 (real API shape)";
		},
	);
	await check(
		"full POST/DELETE /api/demo/event-series/series-lab/subscription → 405 DEMO_READ_ONLY",
		async () => {
			const post = await json(
				"/api/demo/event-series/series-lab/subscription",
				app,
				"POST",
			);
			assert.equal(post.status, 405);
			assert.equal(post.body.code, "DEMO_READ_ONLY");
			const del = await json(
				"/api/demo/event-series/series-lab/subscription",
				app,
				"DELETE",
			);
			assert.equal(del.status, 405);
			assert.equal(del.body.code, "DEMO_READ_ONLY");
			return "write actions refused, never faked (405 DEMO_READ_ONLY)";
		},
	);
	await check(
		"full /api/demo/event-series?mine=true (guest) → 401",
		async () => {
			const { status, body } = await json(
				"/api/demo/event-series?mine=true",
			);
			assert.equal(status, 401);
			assert.equal(body.error, "Authentication required");
			return "mine without identity → 401";
		},
	);
	await check(
		"full /api/demo/event-series (DEMO_USER=qiu subscription) → 200 subscribed",
		async () => {
			process.env.DEMO_USER = "qiu";
			const subscription = await json(
				"/api/demo/event-series/series-lab/subscription",
			);
			assert.equal(subscription.status, 200);
			assert.equal(subscription.body.data.subscribed, true);
			assert.equal(subscription.body.data.subscription.userId, "user-3");
			const mine = await json("/api/demo/event-series?mine=true");
			assert.equal(mine.status, 200);
			assert.equal(mine.body.data.pagination.total, 0);
			clearEnv("DEMO_USER");
			return "qiu subscribed=true (user-3) mine=0";
		},
	);
	await check(
		"full /api/demo/event-series (DEMO_USER=lin mine) → 2 active rows",
		async () => {
			process.env.DEMO_USER = "lin";
			const mine = await json("/api/demo/event-series?mine=true");
			assert.equal(mine.status, 200);
			assert.equal(mine.body.data.pagination.total, 2);
			const archived = await json(
				"/api/demo/event-series/series-archived",
			);
			assert.equal(
				archived.status,
				200,
				"org admin reads the archived detail",
			);
			assert.equal(archived.body.data.isActive, false);
			clearEnv("DEMO_USER");
			return "lin mine=2 archived detail=200 isActive=false";
		},
	);

	// 3. votes-hidden: sensitive fields stay out of the HTTP payload.
	process.env.DEMO_JSON = SCENE("votes-hidden");
	clearEnv("DEMO_USER");
	await check("votes-hidden gallery payload has no vote fields", async () => {
		const { status, body } = await json(
			"/api/demo/events/ev-lab/submissions",
		);
		assert.equal(status, 200);
		const payload = JSON.stringify(body);
		for (const field of [
			"voteCount",
			"rank",
			"baseVoteCount",
			"manualVoteAdjustment",
		]) {
			assert.ok(
				!payload.includes(`"${field}"`),
				`${field} leaked into the payload`,
			);
		}
		assert.equal(body.data.canShowVotes, false);
		return "canShowVotes=false voteCount/rank absent from HTTP payload";
	});

	// 4. submissions-disabled: gallery and detail are 404.
	process.env.DEMO_JSON = SCENE("submissions-disabled");
	await check(
		"submissions-disabled /api/demo/events/ev-lab/submissions → 404",
		async () => {
			const { status, body } = await json(
				"/api/demo/events/ev-lab/submissions",
			);
			assert.equal(status, 404);
			assert.equal(body.code, "DEMO_NOT_FOUND");
			return `status=404 code=${body.code}`;
		},
	);

	// 5. read-fail: reader fault maps to 503 DEMO_READ_FAIL.
	process.env.DEMO_JSON = SCENE("read-fail");
	await check("read-fail /api/demo/scene → 503 DEMO_READ_FAIL", async () => {
		const { status, body } = await json("/api/demo/scene");
		assert.equal(status, 503);
		assert.equal(body.code, "DEMO_READ_FAIL");
		return `status=503 code=${body.code} (error boundary can render)`;
	});
	await check(
		"read-fail /api/demo/event-series → 503 DEMO_READ_FAIL",
		async () => {
			const { status, body } = await json("/api/demo/event-series");
			assert.equal(status, 503);
			assert.equal(body.code, "DEMO_READ_FAIL");
			return `status=503 code=${body.code} (series routes share the fault switch)`;
		},
	);

	// 6. ISOLATE again.
	clearEnv("DEMO_JSON");
	await check("closed again → 404", async () => {
		const { status } = await json("/api/demo/scene");
		assert.equal(status, 404);
		const series = await json("/api/demo/event-series/series-lab");
		assert.equal(series.status, 404);
		return "status=404 (no leakage after scenes, series routes included)";
	});

	const failed = results.filter((entry) => entry.status === "FAIL");
	for (const entry of results) {
		console.log(`${entry.status} ${entry.label} :: ${entry.detail}`);
	}
	console.log(
		failed.length === 0
			? `TOTAL PASS ${results.length}/${results.length}`
			: `TOTAL FAIL ${failed.length}/${results.length}`,
	);
	process.exit(failed.length === 0 ? 0 : 1);
}

await main();
