import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MobileLoginHomeButton } from "../mobile-login-home-button";

describe("MobileLoginHomeButton", () => {
	it("should render homepage link with mobile-only classes", () => {
		const html = renderToStaticMarkup(<MobileLoginHomeButton />);

		expect(html).toMatch(/href="\/"/);
		expect(html).toMatch(/返回首页/);
		expect(html).toMatch(/lg:hidden/);
	});
});
