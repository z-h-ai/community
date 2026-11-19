const { defineConfig } = require("@playwright/test");
const path = require("node:path");
const out = process.env.QA_OUT;
if (!out || !path.isAbsolute(out)) throw Error("QA_OUT 必须是新的绝对证据目录");
if (!process.env.COMMUNITY_URL || !process.env.REFERENCE_URL)
	throw Error("缺少双站 URL");
module.exports = defineConfig({
	testDir: __dirname,
	testMatch: /browse\.spec\.cjs$/,
	retries: 0,
	workers: 1,
	outputDir: path.join(out, "results"),
	reporter: [
		["list"],
		["html", { outputFolder: path.join(out, "html"), open: "never" }],
	],
	use: {
		baseURL: process.env.COMMUNITY_URL,
		browserName: "chromium",
		headless: true,
		timezoneId: "Asia/Shanghai",
		locale: "zh-CN",
		deviceScaleFactor: 1,
		reducedMotion: "reduce",
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [1440, 390, 900, 901].map((width) => ({
		name: "chromium-" + width,
		use: { viewport: { width, height: width <= 390 ? 844 : 900 } },
	})),
});
