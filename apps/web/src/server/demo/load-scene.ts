/**
 * Scene reader: the single place that touches `DEMO_JSON`.
 *
 * Contract (openspec/changes/refactor-huahuo-full-ui/specs/huahuo-demo-data/spec.md):
 * - `DEMO_JSON` unset or blank → `loadScene()` returns `null`, nothing else happens.
 *   No fs access, no parsing, no global state: closing demo mode is a zero-diff switch.
 * - `DEMO_JSON` set → the file is read, structurally validated, deep-frozen and cached
 *   per (path, mtime) so repeated SSR/metadata/client calls share one parsed scene.
 * - Scene switching is a process restart (documented in apps/web/fixtures/demo/README.md).
 * - The read-fail scene (`readFail: true`) and the `DEMO_READ_FAIL=1` override make the
 *   reader throw deterministically so error boundaries can be exercised (P111/P112).
 */

import { readFileSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { DEMO_ERROR_CODES, DemoSceneError } from "./errors";
import type { DemoIdentityInput } from "./identity";
import { resolveIdentity } from "./identity";
import type { DemoContext, DemoScene } from "./types";

export const DEMO_JSON_ENV = "DEMO_JSON";
export const DEMO_READ_FAIL_ENV = "DEMO_READ_FAIL";

const DEFAULT_LOCALE = "zh-CN";

interface SceneCacheEntry {
	mtimeMs: number;
	scene: DemoScene;
}

const sceneCache = new Map<string, SceneCacheEntry>();

export function isDemoModeEnabled(): boolean {
	const value = process.env[DEMO_JSON_ENV];
	return typeof value === "string" && value.trim().length > 0;
}

function validateScene(value: unknown, source: string): DemoScene {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			"Scene root must be a JSON object",
			source,
		);
	}
	const scene = value as DemoScene;
	const requiredLists: Array<keyof DemoScene> = [
		"users",
		"organizations",
		"memberships",
		"events",
		"projects",
		"submissions",
		"registrations",
	];
	for (const key of requiredLists) {
		const list = scene[key];
		if (!Array.isArray(list)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`Scene field "${String(key)}" must be an array`,
				source,
			);
		}
	}
	if (typeof scene.clock !== "string" || scene.clock.length === 0) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			'Scene field "clock" must be an ISO timestamp string',
			source,
		);
	}
	if (new Date(scene.clock).toString() === "Invalid Date") {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			`Scene field "clock" is not a valid date: ${scene.clock}`,
			source,
		);
	}

	const userIds = new Set(scene.users.map((user) => user.id));
	const orgIds = new Set(scene.organizations.map((org) => org.id));
	const eventIds = new Set(scene.events.map((event) => event.id));
	const projectIds = new Set(scene.projects.map((project) => project.id));
	const checkUnique = (label: string, ids: Set<string>, source2: string) => {
		if (
			ids.size !== (scene[label as keyof DemoScene] as unknown[]).length
		) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`Duplicate ${label} id in scene`,
				source2,
			);
		}
	};
	checkUnique("users", userIds, source);
	checkUnique("organizations", orgIds, source);
	checkUnique("events", eventIds, source);
	checkUnique("projects", projectIds, source);

	// Series is an optional scene key: validate when present so scenes written before
	// the series domain keep loading unchanged.
	const series = scene.series;
	if (series !== undefined && !Array.isArray(series)) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			'Scene field "series" must be an array',
			source,
		);
	}
	const seriesIds = new Set((series ?? []).map((entry) => entry.id));
	const seriesSlugs = new Set((series ?? []).map((entry) => entry.slug));
	if (series && seriesIds.size !== series.length) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			"Duplicate series id in scene",
			source,
		);
	}
	if (series && seriesSlugs.size !== series.length) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			"Duplicate series slug in scene",
			source,
		);
	}
	for (const entry of series ?? []) {
		if (entry.organizationId && !orgIds.has(entry.organizationId)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${entry.id}: unknown organizationId ${entry.organizationId}`,
				source,
			);
		}
		if (entry.organizerId && !userIds.has(entry.organizerId)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${entry.id}: unknown organizerId ${entry.organizerId}`,
				source,
			);
		}
	}
	const seriesSubscriptions = scene.seriesSubscriptions;
	if (
		seriesSubscriptions !== undefined &&
		!Array.isArray(seriesSubscriptions)
	) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			'Scene field "seriesSubscriptions" must be an array',
			source,
		);
	}
	const seenSubscriptionPairs = new Set<string>();
	for (const subscription of seriesSubscriptions ?? []) {
		if (
			!seriesIds.has(subscription.seriesId) ||
			!userIds.has(subscription.userId)
		) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				"Unknown series subscription foreign key",
				source,
			);
		}
		const pair = `${subscription.seriesId}:${subscription.userId}`;
		if (seenSubscriptionPairs.has(pair)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`Duplicate (seriesId, userId) ${pair}`,
				source,
			);
		}
		seenSubscriptionPairs.add(pair);
	}

	for (const event of scene.events) {
		if (event.organizationId && !orgIds.has(event.organizationId)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${event.id}: unknown organizationId ${event.organizationId}`,
				source,
			);
		}
		if (event.seriesId && !seriesIds.has(event.seriesId)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${event.id}: unknown seriesId ${event.seriesId}`,
				source,
			);
		}
	}
	for (const project of scene.projects) {
		if (!userIds.has(project.ownerId)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${project.id}: unknown ownerId ${project.ownerId}`,
				source,
			);
		}
		for (const memberId of project.memberIds) {
			if (!userIds.has(memberId)) {
				throw new DemoSceneError(
					DEMO_ERROR_CODES.READ_FAIL,
					`${project.id}: unknown member ${memberId}`,
					source,
				);
			}
		}
	}
	const seenPairs = new Set<string>();
	for (const submission of scene.submissions) {
		if (
			!eventIds.has(submission.eventId) ||
			!projectIds.has(submission.projectId) ||
			!userIds.has(submission.userId)
		) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${submission.id}: dangling submission foreign key`,
				source,
			);
		}
		const pair = `${submission.eventId}:${submission.projectId}`;
		if (seenPairs.has(pair)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				`${submission.id}: duplicate (eventId, projectId) ${pair}`,
				source,
			);
		}
		seenPairs.add(pair);
	}
	for (const registration of scene.registrations) {
		if (
			!eventIds.has(registration.eventId) ||
			!userIds.has(registration.userId)
		) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				"Unknown registration foreign key",
				source,
			);
		}
	}
	for (const membership of scene.memberships) {
		if (
			!orgIds.has(membership.organizationId) ||
			!userIds.has(membership.userId)
		) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.READ_FAIL,
				"Unknown membership foreign key",
				source,
			);
		}
	}
	return value as DemoScene;
}

function deepFreeze<T>(value: T): T {
	if (value && typeof value === "object" && !Object.isFrozen(value)) {
		for (const key of Object.keys(value as object)) {
			deepFreeze((value as Record<string, unknown>)[key]);
		}
		Object.freeze(value);
	}
	return value;
}

function shouldInjectFault(scene: DemoScene): boolean {
	const forced = (process.env[DEMO_READ_FAIL_ENV] || "").trim();
	if (forced && forced !== "0" && forced.toLowerCase() !== "false")
		return true;
	return scene.readFail === true;
}

/**
 * Reads the scene file pointed at by `DEMO_JSON`.
 *
 * @returns the frozen scene, or `null` when demo mode is off.
 * @throws DemoSceneError when the file is missing/invalid or the scene injects a read
 *   failure (`readFail: true` / `DEMO_READ_FAIL=1`).
 */
export function loadScene(): DemoScene | null {
	const source = process.env[DEMO_JSON_ENV];
	if (!source || source.trim().length === 0) {
		return null;
	}

	const absolutePath = isAbsolute(source)
		? source
		: resolve(process.cwd(), source);

	let mtimeMs: number;
	try {
		mtimeMs = statSync(absolutePath).mtimeMs;
	} catch (error) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			`Cannot stat demo scene file: ${(error as Error).message}`,
			absolutePath,
		);
	}

	const cached = sceneCache.get(absolutePath);
	if (cached && cached.mtimeMs === mtimeMs) {
		if (shouldInjectFault(cached.scene)) {
			throw new DemoSceneError(
				DEMO_ERROR_CODES.FAULT_INJECTED,
				"Demo scene requested a read failure",
				absolutePath,
			);
		}
		return cached.scene;
	}

	let raw: string;
	try {
		raw = readFileSync(absolutePath, "utf8");
	} catch (error) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			`Cannot read demo scene file: ${(error as Error).message}`,
			absolutePath,
		);
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (error) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.READ_FAIL,
			`Demo scene is not valid JSON: ${(error as Error).message}`,
			absolutePath,
		);
	}

	const scene = deepFreeze(validateScene(parsed, absolutePath));
	sceneCache.set(absolutePath, { mtimeMs, scene });

	if (shouldInjectFault(scene)) {
		throw new DemoSceneError(
			DEMO_ERROR_CODES.FAULT_INJECTED,
			"Demo scene requested a read failure",
			absolutePath,
		);
	}

	return scene;
}

/**
 * Builds the shared scene context (scene / now / role / locale) that every SSR render,
 * `generateMetadata` call and client refetch must go through.
 *
 * @returns `null` when demo mode is off — callers keep their real adapters untouched.
 */
export function resolveContext(
	input?: DemoIdentityInput | null,
): DemoContext | null {
	const scene = loadScene();
	if (!scene) return null;
	const identity = resolveIdentity(scene, input);
	return {
		scene,
		sceneName: scene.scene,
		source: process.env[DEMO_JSON_ENV] as string,
		now: new Date(scene.clock),
		locale: scene.locale ?? DEFAULT_LOCALE,
		identity,
	};
}

/** Test/ops helper: drop cached scenes (scene files are keyed by path + mtime). */
export function resetSceneCache(): void {
	sceneCache.clear();
}
