import { describe, it, expect, vi } from "vitest";
import AboutPage from "../../about/page";
import Home from "../page";

// P070 后两个页面入口依赖 next-intl/server（getLocale），vitest 无请求上下文
// 会抛错被 catch 吞成 null；这里补 server API 的最小 mock 保持原断言语义。
vi.mock("next-intl/server", () => ({
	getLocale: async () => "zh",
	getTranslations: async () => (key: string) => key,
}));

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
