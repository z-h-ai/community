/**
 * Demo layer smoke test — real execution over the committed scene files.
 *
 * Run (from apps/web, tsx comes with the workspace devDependencies):
 *
 *     pnpm exec tsx fixtures/demo/smoke.mts
 *
 * No network, no database: this exercises the same `@/server/demo` projections used by
 * SSR, `generateMetadata` and `/api/demo/*`, one scene at a time, plus the ISOLATE
 * assertion (DEMO_JSON unset → reader returns null). Per-scene results are printed as
 * one PASS/FAIL line each so the output can be pasted into a run record.
 */

import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEMO_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCENE = (name: string) => path.join(DEMO_DIR, `${name}.json`);

/**
 * Removes an env var outright. Assigning `undefined` would store the string
 * "undefined", which `isDemoModeEnabled()` would treat as "demo mode on".
 */
function clearEnv(name: string): void {
	delete process.env[name];
}

const {
	loadScene,
	resolveContext,
	createDemoReader,
	DemoSceneError,
	DemoNotFoundError,
} = await import("../../src/server/demo/index");

type Summary = { scene: string; status: string; detail: string };
const results: Summary[] = [];

function record(scene: string, detail: string, error?: unknown) {
	const status = error ? "FAIL" : "PASS";
	results.push({
		scene,
		status,
		detail: error ? `${detail} :: ${(error as Error).message}` : detail,
	});
}

function runScene(scene: string, body: () => string, label = scene) {
	process.env.DEMO_JSON = SCENE(scene);
	clearEnv("DEMO_USER");
	clearEnv("DEMO_READ_FAIL");
	try {
		record(label, body());
	} catch (error) {
		record(label, "unexpected failure", error);
	}
}

function faultCode(): string {
	try {
		createDemoReader();
	} catch (error) {
		if (error instanceof DemoSceneError) return error.code;
		throw error;
	}
	throw new Error(
		"expected the reader to throw, it returned a scene instead",
	);
}

/** ISOLATE: demo mode closed → every entry point must be null, nothing loaded. */
function checkClosed(): void {
	clearEnv("DEMO_JSON");
	assert.equal(
		loadScene(),
		null,
		"loadScene() must return null when DEMO_JSON is unset",
	);
	assert.equal(
		resolveContext(),
		null,
		"resolveContext() must return null when demo is off",
	);
}

function checkFull(): string {
	const reader = createDemoReader();
	assert.ok(reader, "reader must exist in demo mode");
	assert.equal(reader.sceneName, "full");

	const events = reader.listEvents({ status: "active" });
	assert.equal(events.total, 2, "active events at clock = ev-lab + ev-next");
	assert.equal(reader.listEvents({ status: "completed" }).total, 1);
	assert.equal(reader.listEvents({ status: "all" }).total, 3);

	const ev = reader.getEvent("ev-lab");
	assert.equal(ev.title, "城市开源共创日");
	assert.equal(ev.submissionsEnabled, true);
	assert.equal(ev.canShowVotes, true);
	assert.equal(ev.approvedRegistrationCount, 6);
	assert.equal(ev.isEventAdmin, false, "guest is not an event admin");
	assert.equal(ev.organization?.slug, "makers");

	const gallery = reader.listSubmissions("ev-lab", {
		sort: "voteCount",
		order: "desc",
	});
	assert.equal(gallery.total, 6, "gallery cardinality");
	assert.deepEqual(
		gallery.submissions.map((item) => item.id),
		[
			"sub-map",
			"sub-swap",
			"sub-voices",
			"sub-river",
			"sub-caption",
			"sub-shifts",
		],
		"voteCount desc order",
	);
	assert.deepEqual(
		gallery.submissions.map((item) => item.rank),
		[1, 2, 3, 4, 5, 6],
	);
	assert.equal(gallery.canShowVotes, true);
	assert.equal(gallery.publicVoting.quota, 3);
	assert.equal(gallery.remainingVotes, null, "guest has no voting budget");
	assert.deepEqual(gallery.userVotes, [], "guest has no votes");

	const detail = reader.getSubmission("sub-map");
	assert.equal(detail.id, "sub-map");
	assert.equal(detail.submissionId, detail.id, "id === submissionId");
	assert.equal(detail.eventId, "ev-lab");
	assert.equal(detail.projectId, "proj-map");
	assert.equal(
		detail.name,
		"无障碍地图",
		"name comes from live project title",
	);
	assert.equal(detail.voteCount, 18, "demoScore → voteCount 1:1");
	assert.equal(detail.teamLeader?.name, "林川");
	assert.equal(detail.teamLeader?.role, "LEADER");
	assert.deepEqual(
		detail.teamMembers.map((member) => `${member.name}:${member.role}`),
		["何雨:MEMBER"],
	);
	assert.equal(detail.teamSize, 2);
	assert.equal(detail.submitter.name, "林川");
	assert.equal(detail.coverImage, "/images/events/ai00004.webp");
	assert.equal(
		detail.email,
		undefined,
		"guest must not receive private fields",
	);
	assert.equal(
		detail.phoneNumber,
		undefined,
		"guest must not receive private fields",
	);
	assert.equal(detail.event.title, "城市开源共创日");

	const project = reader.getProject("proj-map");
	assert.equal(project.ownerId, "user-1");
	assert.deepEqual(project.submissionIds, ["sub-map"]);
	assert.deepEqual(project.eventIds, ["ev-lab"]);
	const library = reader.getProject("proj-library");
	assert.deepEqual(
		library.submissionIds,
		[],
		"proj-library stays out of galleries",
	);
	assert.equal(library.communityUseAuthorization, false);

	const guard = reader.canViewSubmission("sub-map");
	assert.equal(guard.canView, true);
	assert.equal(guard.canManage, false);
	assert.equal(reader.canManage("ev-lab"), false);

	const mismatch = reader.canViewSubmission("sub-map", {
		eventId: "ev-next",
	});
	assert.equal(mismatch.canView, false);
	assert.equal(mismatch.reason, "parent-mismatch");

	return "events=3(active 2) gallery=6 voteCount(sub-map)=18 team=[林川LEADER,何雨MEMBER] cover=attachment guestCanManage=false";
}

function checkFullIdentity(): string {
	process.env.DEMO_USER = "lin";
	const orgAdmin = createDemoReader();
	assert.ok(orgAdmin);
	assert.equal(orgAdmin.identity.role, "ORG_ADMIN", "lin is org-1 admin");
	assert.equal(
		orgAdmin.getEvent("ev-lab").isEventAdmin,
		true,
		"organizer can manage",
	);
	assert.equal(orgAdmin.canManage("ev-lab"), true);
	assert.equal(
		orgAdmin.getSubmission("sub-map").email,
		"lin@example.test",
		"manager sees private fields",
	);

	process.env.DEMO_USER = "he";
	const siteAdmin = createDemoReader();
	assert.ok(siteAdmin);
	assert.equal(siteAdmin.identity.role, "SITE_ADMIN");
	assert.equal(
		siteAdmin.getEvent("ev-lab").isEventAdmin,
		false,
		"site admin has no event bypass (mirrors real canManageEvent)",
	);
	assert.equal(
		siteAdmin.canViewSubmission("sub-map").canManage,
		false,
		"site admin is not a submission manager",
	);

	process.env.DEMO_USER = "qiu";
	const voter = createDemoReader();
	assert.ok(voter);
	const gallery = voter.listSubmissions("ev-lab", {
		sort: "voteCount",
		order: "desc",
	});
	assert.deepEqual(gallery.userVotes, ["sub-map", "sub-swap"]);
	assert.equal(gallery.remainingVotes, 1, "quota 3 with 2 votes cast");

	process.env.DEMO_USER = "user-9";
	assert.throws(
		() => createDemoReader(),
		DemoSceneError,
		"unknown DEMO_USER must fail loudly",
	);

	clearEnv("DEMO_USER");
	const guest = createDemoReader();
	assert.ok(guest);
	assert.equal(guest.identity.role, "GUEST");
	return "lin=ORG_ADMIN(manage+private) he=SITE_ADMIN(no event bypass) qiu=USER(votes 2/remaining 1) unknown→throw guest=GUEST";
}

function checkSeriesFull(): string {
	const reader = createDemoReader();
	assert.ok(reader);

	// Default list: archived stays out, real order [{isActive:desc},{createdAt:desc}].
	const list = reader.listSeries();
	assert.equal(
		list.pagination.total,
		2,
		"archived series stays out of the default list",
	);
	assert.deepEqual(
		list.series.map((entry) => entry.id),
		["series-lab", "series-talk"],
		"isActive desc then createdAt desc",
	);
	assert.deepEqual(list.pagination, {
		page: 1,
		limit: 20,
		total: 2,
		totalPages: 1,
	});
	// Field list registered by IMPL-R1-05 (series row).
	const row = list.series[0];
	assert.equal(row.slug, "accessibility-lab");
	assert.equal(row.title, "无障碍城市实验室");
	assert.equal(row.isActive, true);
	assert.equal(row.organizationId, "org-1");
	assert.equal(row.organizerId, null);
	assert.deepEqual(row.tags, ["无障碍", "共创", "长期系列"]);
	assert.deepEqual(row.organization, {
		id: "org-1",
		name: "城市共创社",
		slug: "makers",
		logo: "/images/logo-black.png",
	});
	assert.equal(row.organizer, null, "org-owned series keeps organizer null");
	assert.equal(row._count.events, 2);
	assert.equal(row._count.subscriptions, 2);
	assert.equal(row.description?.includes("街区实验"), true);
	assert.equal(row.coverImage, "/images/events/ai00001.webp");
	assert.equal(row.logoImage, "/images/logo-black.png");

	assert.equal(
		reader.listSeries({ includeInactive: "true" }).pagination.total,
		3,
		"includeInactive exposes the archived series",
	);
	assert.equal(
		reader.listSeries({ search: "邻里" }).pagination.total,
		1,
		"search matches title",
	);
	assert.equal(
		reader.listSeries({ organizationId: "org-1", includeInactive: "true" })
			.pagination.total,
		2,
		"organizationId filter excludes the organizer-owned series",
	);

	// Detail (R1-05 registered fields + richContent + events[]).
	const detail = reader.getSeries("series-lab");
	assert.equal(detail.richContent?.includes("<strong>"), true);
	assert.deepEqual(
		detail.events.map((event) => event.id),
		["ev-lab", "ev-next"],
		"startTime asc",
	);
	assert.equal(detail.events[0].shortId, null);
	assert.equal(detail.events[0].title, "城市开源共创日");
	assert.equal(detail.events[0].startTime, "2026-11-16T09:00:00+08:00");
	assert.equal(detail.events[0].isOnline, false);
	assert.equal(detail.events[0].address, "深圳·南山区");
	assert.deepEqual(detail.events[0].organization?.slug, "makers");
	assert.equal(detail.events[0]._count.registrations, 6);
	// id lookup and slug lookup resolve the same row.
	assert.equal(reader.getSeries("accessibility-lab").id, "series-lab");

	// ev-past is COMPLETED → filtered like the real PUBLISHED-only query,
	// while `_count.events` still counts it (real `_count` has no status filter).
	const talk = reader.getSeries("series-talk");
	assert.deepEqual(talk.events, [], "non-published events stay out");
	assert.equal(talk._count.events, 1, "count mirrors the real asymmetry");
	assert.equal(talk.organization, null);
	assert.equal(talk.organizer?.name, "林川");
	assert.equal(talk.coverImage, null, "cover fallback stays null");

	assert.throws(
		() => reader.getSeries("series-archived"),
		DemoNotFoundError,
		"archived detail 404s for guests",
	);
	assert.throws(
		() => reader.getSeries("does-not-exist"),
		DemoNotFoundError,
		"unknown identifier 404s",
	);

	assert.deepEqual(
		reader.getSeriesSubscription("series-lab"),
		{ subscribed: false, subscription: null },
		"guest has no subscription",
	);
	return "list=2(+archived 3) row fields=R1-05 set detail events=[ev-lab,ev-next] talk events=0(_count 1) archived guest→404 guestSubscription=null";
}

function checkSeriesIdentities(): string {
	process.env.DEMO_USER = "lin";
	const orgAdmin = createDemoReader();
	assert.ok(orgAdmin);
	assert.equal(
		orgAdmin.canManageSeries("series-lab"),
		true,
		"org admin manages the org series",
	);
	assert.equal(
		orgAdmin.canManageSeries("series-talk"),
		true,
		"organizer manages the own series",
	);
	assert.equal(
		orgAdmin.getSeries("series-archived").isActive,
		false,
		"manager can read the archived detail",
	);
	assert.equal(
		orgAdmin.listSeries({ mine: "true" }).pagination.total,
		2,
		"mine keeps the active filter",
	);
	assert.equal(
		orgAdmin.listSeries({ mine: "true", includeInactive: "true" })
			.pagination.total,
		3,
		"mine + includeInactive covers org-admin + organizer rows",
	);

	process.env.DEMO_USER = "he";
	const siteAdmin = createDemoReader();
	assert.ok(siteAdmin);
	assert.equal(
		siteAdmin.canManageSeries("series-lab"),
		false,
		"no site-admin bypass (mirrors assertSeriesManagePermission)",
	);
	assert.throws(
		() => siteAdmin.getSeries("series-archived"),
		DemoNotFoundError,
		"site admin is not a series manager",
	);

	process.env.DEMO_USER = "qiu";
	const subscriber = createDemoReader();
	assert.ok(subscriber);
	const state = subscriber.getSeriesSubscription("series-lab");
	assert.equal(state.subscribed, true);
	assert.equal(state.subscription?.notifyEmail, true);
	assert.equal(state.subscription?.notifyInApp, true);
	assert.ok(state.subscription?.id.includes("series-lab"));
	assert.deepEqual(subscriber.getSeriesSubscription("series-talk"), {
		subscribed: false,
		subscription: null,
	});
	assert.equal(
		subscriber.listSeries({ mine: "true" }).pagination.total,
		0,
		"plain member owns no series",
	);

	process.env.DEMO_USER = "lu";
	const talkSubscriber = createDemoReader();
	assert.ok(talkSubscriber);
	assert.deepEqual(
		talkSubscriber.getSeriesSubscription("series-talk").subscription,
		{
			id: "demo-series-sub-series-talk-user-4",
			seriesId: "series-talk",
			userId: "user-4",
			notifyEmail: false,
			notifyInApp: true,
			createdAt: "2026-10-06T09:00:00+08:00",
			updatedAt: "2026-10-06T09:00:00+08:00",
		},
		"fixture notify overrides stay intact",
	);

	process.env.DEMO_USER = "user-9";
	assert.throws(
		() => createDemoReader(),
		DemoSceneError,
		"unknown DEMO_USER must fail loudly",
	);

	clearEnv("DEMO_USER");
	return "lin=ORG_ADMIN(manage 2 + archived detail) he=SITE_ADMIN(no bypass) qiu=subscribed(lab) lu=notifyEmail=false unknown→throw";
}

function checkEmpty(): string {
	const reader = createDemoReader();
	assert.ok(reader);
	assert.equal(reader.sceneName, "empty");
	assert.deepEqual(
		reader.listEvents({ status: "all" }).events,
		[],
		"no events",
	);
	assert.deepEqual(reader.getStats(), {
		totalEvents: 0,
		totalProjects: 0,
		totalMembers: 0,
		upcomingEvents: 0,
	});
	assert.deepEqual(
		reader.listSeries({ includeInactive: "true" }).series,
		[],
		"no series rows",
	);
	assert.throws(
		() => reader.getEvent("ev-lab"),
		DemoNotFoundError,
		"missing parent must 404",
	);
	assert.throws(
		() => reader.listSubmissions("ev-lab"),
		DemoNotFoundError,
		"gallery of a missing event must 404",
	);
	assert.throws(
		() => reader.getSeries("series-lab"),
		DemoNotFoundError,
		"missing series must 404",
	);
	return "events=0 series=0 stats all-zero ev-lab/series-lab→404 (no undefined routed)";
}

function checkPartial(): string {
	const reader = createDemoReader();
	assert.ok(reader);
	const evNext = reader.getEvent("ev-next");
	assert.equal(evNext.coverImage, null, "cover fallback expected");
	assert.ok(evNext.title.length >= 24, "long title present");
	assert.equal(
		evNext.submissionCount,
		0,
		"parent exists, child collection empty",
	);
	assert.equal(
		reader.listSubmissions("ev-next").total,
		0,
		"valid list with zero entries",
	);
	assert.equal(
		reader.listSubmissions("ev-lab").total,
		6,
		"ev-lab keeps 6 (wall stays 5 featured)",
	);
	assert.equal(
		reader.context.scene.memberships.length,
		5,
		"user-6 left the organization",
	);
	assert.equal(
		reader.listSeries().pagination.total,
		2,
		"series inherit from full (archived stays out)",
	);
	assert.equal(
		reader.getSeries("series-talk").coverImage,
		null,
		"series without a cover keeps the placeholder path",
	);
	return `ev-next submissions=0 cover=null titleLen=${evNext.title.length} ev-lab submissions=6 memberships=5 series=2 talk cover=null`;
}

function checkVotesHidden(): string {
	const reader = createDemoReader();
	assert.ok(reader);
	const gallery = reader.listSubmissions("ev-lab", {
		sort: "voteCount",
		order: "desc",
	});
	assert.equal(gallery.canShowVotes, false);
	const payload = JSON.stringify(gallery);
	for (const sensitive of [
		"voteCount",
		"rank",
		"baseVoteCount",
		"manualVoteAdjustment",
	]) {
		assert.ok(
			!payload.includes(`"${sensitive}"`),
			`${sensitive} must be absent from the payload`,
		);
	}
	assert.deepEqual(
		gallery.submissions.map((item) => item.id),
		[
			"sub-map",
			"sub-swap",
			"sub-voices",
			"sub-river",
			"sub-caption",
			"sub-shifts",
		],
		"voteCount sort request falls back to createdAt asc",
	);
	const detail = reader.getSubmission("sub-map");
	assert.ok(
		!JSON.stringify(detail).includes("voteCount"),
		"detail payload hides votes too",
	);
	assert.equal(detail.name, "无障碍地图", "non-sensitive fields stay intact");
	return "canShowVotes=false voteCount/baseVoteCount/manualVoteAdjustment/rank absent in list+detail, sort fell back";
}

function checkSubmissionsDisabled(): string {
	const reader = createDemoReader();
	assert.ok(reader);
	assert.equal(reader.getEvent("ev-lab").submissionsEnabled, false);
	assert.throws(
		() => reader.listSubmissions("ev-lab"),
		(error: unknown) => error instanceof DemoNotFoundError,
		"gallery must 404 when submissions are disabled",
	);
	const guard = reader.canViewSubmission("sub-map");
	assert.equal(guard.canView, false);
	assert.equal(guard.reason, "submissions-disabled");
	assert.throws(() => reader.getSubmission("sub-map"), DemoNotFoundError);
	assert.equal(
		reader.getEvent("ev-next").submissionsEnabled,
		true,
		"other events stay enabled",
	);
	return "ev-lab gallery/detail→404 reason=submissions-disabled, ev-next unaffected";
}

function checkReadFail(): string {
	process.env.DEMO_JSON = SCENE("read-fail");
	assert.equal(
		faultCode(),
		"DEMO_READ_FAIL",
		"scene-declared fault surfaces as DEMO_READ_FAIL",
	);
	process.env.DEMO_JSON = SCENE("full");
	assert.doesNotThrow(
		() => createDemoReader(),
		"full scene must stay healthy before the override",
	);
	process.env.DEMO_READ_FAIL = "1";
	assert.equal(
		faultCode(),
		"DEMO_READ_FAIL",
		"DEMO_READ_FAIL=1 forces the fault on any scene",
	);
	clearEnv("DEMO_READ_FAIL");
	assert.ok(createDemoReader(), "fault flag cleared → reader healthy again");
	return "loadScene() throws code=DEMO_READ_FAIL (scene flag + DEMO_READ_FAIL=1 override)";
}

function main() {
	checkClosed();
	record(
		"closed(no DEMO_JSON)",
		"loadScene()=null resolveContext()=null → real adapters, zero diff",
	);

	runScene("full", checkFull);
	runScene("full", checkFullIdentity, "full-identities");
	runScene("full", checkSeriesFull, "full-series");
	runScene("full", checkSeriesIdentities, "full-series-identities");
	runScene("empty", checkEmpty);
	runScene("partial", checkPartial);
	runScene("votes-hidden", checkVotesHidden);
	runScene("submissions-disabled", checkSubmissionsDisabled);
	runScene("read-fail", checkReadFail);

	checkClosed();
	record(
		"closed(after scenes)",
		"loadScene()=null after all scenes → no demo leakage",
	);

	const failed = results.filter((entry) => entry.status === "FAIL");
	for (const entry of results) {
		console.log(`${entry.status} ${entry.scene} :: ${entry.detail}`);
	}
	console.log(
		failed.length === 0
			? `TOTAL PASS ${results.length}/${results.length}`
			: `TOTAL FAIL ${failed.length}/${results.length}`,
	);
	process.exit(failed.length === 0 ? 0 : 1);
}

main();
