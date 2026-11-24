import { describe, expect, it } from "vitest";
import {
	CATEGORY_PREFIXES,
	getGuestTabKeys,
	getMobileHomeHref,
	getUserTabKeys,
	isDiscoveryRoute,
	shouldShowVisitorLoginBanner,
} from "../mobile-entry-policy";

describe("mobile entry policy", () => {
	it("should always point mobile home href to site root regardless of auth", () => {
		expect(getMobileHomeHref(false)).toBe("/");
		expect(getMobileHomeHref(true)).toBe("/");
	});

	it("should keep guest tabs to home/events/login without me entry", () => {
		const keys = getGuestTabKeys();
		expect(keys).toEqual(["home", "events", "login"]);
		expect(keys).not.toContain("me");
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("should keep authenticated tabs to home/events/me without login entry", () => {
		const keys = getUserTabKeys();
		expect(keys).toEqual(["home", "events", "me"]);
		expect(keys).not.toContain("login");
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("should cover all category list pages with discovery routes", () => {
		for (const prefix of CATEGORY_PREFIXES) {
			expect(isDiscoveryRoute(prefix)).toBe(true);
		}
		expect(isDiscoveryRoute("/")).toBe(false);
	});

	it("should show visitor login banner only when unauthenticated", () => {
		expect(shouldShowVisitorLoginBanner(false)).toBe(true);
		expect(shouldShowVisitorLoginBanner(true)).toBe(false);
	});
});
