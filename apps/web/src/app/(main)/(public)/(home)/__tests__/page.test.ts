import { describe, it, expect } from "vitest";
import AboutPage from "../../about/page";
import Home from "../page";

describe("root home page", () => {
	it("should render landing content instead of redirecting", async () => {
		let homePage: Awaited<ReturnType<typeof Home>> | null = null;

		try {
			homePage = await Home();
		} catch {
			homePage = null;
		}

		expect(homePage).not.toBeNull();

		const aboutPage = await AboutPage();

		expect(aboutPage).not.toBeNull();
		expect(homePage?.type).toBe(aboutPage.type);
	});
});
