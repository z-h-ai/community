import { describe, it, expect } from "vitest";
import {
	CATEGORY_PREFIXES,
	getGuestTabKeys,
	getMobileHomeHref,
	getUserTabKeys,
	isDiscoveryRoute,
	shouldShowVisitorLoginBanner,
} from "../mobile-entry-policy";

describe("mobile entry policy", () => {
	it("should always point mobile home href to events", () => {
		expect(getMobileHomeHref(false)).toBe("/events");
		expect(getMobileHomeHref(true)).toBe("/events");
	});

	it("should remove organizations from guest tabs and keep login", () => {
		expect(getGuestTabKeys()).toEqual([
			"home",
			"docs",
			"create",
			"notifications",
			"login",
		]);
	});

	it("should keep me entry in authenticated tabs", () => {
		expect(getUserTabKeys()).toEqual([
			"home",
			"docs",
			"create",
			"notifications",
			"me",
		]);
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
