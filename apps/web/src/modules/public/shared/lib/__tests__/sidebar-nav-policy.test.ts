import { describe, it, expect } from "vitest";

describe("sidebar nav policy", () => {
	it("should keep docs and about for signed-in users", async () => {
		const policy = await import("../sidebar-nav-policy").catch(() => null);

		expect(policy).not.toBeNull();
		expect(policy?.getResourceNavItemKeys(true)).toEqual(["docs", "about"]);
	});

	it("should keep discovery orgs for guests and add about", async () => {
		const policy = await import("../sidebar-nav-policy").catch(() => null);

		expect(policy).not.toBeNull();
		expect(policy?.getResourceNavItemKeys(false)).toEqual([
			"docs",
			"organizations",
			"about",
		]);
	});
});
