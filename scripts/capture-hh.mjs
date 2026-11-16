#!/usr/bin/env node
/**
 * Capture homepage screenshots with diff-summary capture credentials.
 * Usage: node scripts/capture-hh.mjs <url> <out-prefix>
 * Produces <prefix>-desktop.png / <prefix>-mobile.png plus matching
 * <prefix>-{desktop,mobile}.capture.json receipts in the exact schema the
 * diff-summary renderer validates (scene, image hash/size/DPR, per-identity
 * visible-content checks, state checks).
 *
 * Puppeteer is used because Python Playwright is unavailable in this
 * environment; checks mirror scripts/capture.py one-to-one.
 */
import puppeteer from "puppeteer";
import fs from "fs";
import crypto from "crypto";

const [url, outPrefix] = process.argv.slice(2);
if (!url || !outPrefix) {
	console.error("Usage: node scripts/capture-hh.mjs <url> <out-prefix>");
	process.exit(1);
}

const VIEWPORTS = [
	{ name: "desktop", width: 1440, height: 900 },
	{ name: "mobile", width: 390, height: 844 },
];

// identity fields: every value must be locatable in visible page content,
// each bound to a selector matching exactly one element containing the text.
const IDENTITY = [
	{ field: "hero", selector: "h1", expected: "为好玩而创造" },
	{ field: "subtitle", selector: "p", expected: "最小可行产品" },
	{ field: "faq_heading", selector: "h2", expected: "加入前你可能想了解的" },
];
const STATE_CHECKS = [{ selector: "h1", expected: "为好玩而创造" }];

const browser = await puppeteer.launch({ headless: true });

for (const viewport of VIEWPORTS) {
	const page = await browser.newPage();
	await page.setViewport({
		width: viewport.width,
		height: viewport.height,
		deviceScaleFactor: 2,
	});
	await page.goto(url, { waitUntil: "networkidle2", timeout: 90000 });
	await page.evaluate(async () => {
		for (let y = 0; y < document.body.scrollHeight; y += 600) {
			window.scrollTo(0, y);
			await new Promise((r) => setTimeout(r, 120));
		}
		window.scrollTo(0, 0);
	});
	await new Promise((r) => setTimeout(r, 2500));

	// count==1 + visible + contains-text, mirroring playwright expect() chain
	const check = await page.evaluate(
		(specs) =>
			specs.map(({ selector, expected }) => {
				const matches = [...document.querySelectorAll(selector)].filter(
					(el) =>
						el.innerText &&
						el.innerText.replace(/\s+/g, "").includes(expected.replace(/\s+/g, "")),
				);
				if (matches.length !== 1) {
					return {
						selector,
						expected,
						error: `expected 1 match, got ${matches.length}`,
					};
				}
				const rect = matches[0].getBoundingClientRect();
				if (rect.width === 0 || rect.height === 0) {
					return { selector, expected, error: "element not visible" };
				}
				return { selector, expected, observed: matches[0].innerText };
			}),
		[...IDENTITY, ...STATE_CHECKS],
	);
	const failed = check.filter((c) => c.error);
	if (failed.length > 0) {
		console.error(`identity/state check failed (${viewport.name}):`, failed);
		process.exit(2);
	}
	const identityChecks = check.slice(0, IDENTITY.length).map((c, i) => ({
		field: IDENTITY[i].field,
		...c,
	}));
	const stateChecks = check.slice(IDENTITY.length).map((c) => ({
		...c,
		passed: true,
	}));

	const outPath = `${outPrefix}-${viewport.name}.png`;
	// Single-shot full-height viewport: Chrome captureBeyondViewport stitching
	// duplicates sticky elements on long pages.
	const fullHeight = await page.evaluate(() => document.body.scrollHeight);
	await page.setViewport({
		width: viewport.width,
		height: Math.min(fullHeight, 16000),
		deviceScaleFactor: 2,
	});
	await new Promise((r) => setTimeout(r, 400));
	await page.screenshot({ path: outPath, type: "png" });

	const bytes = fs.readFileSync(outPath);
	const receipt = {
		schema_version: 1,
		captured_at: new Date().toISOString().replace(/\.\d+Z$/, "+00:00"),
		url,
		image: {
			sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
			width: bytes.readUInt32BE(16),
			height: bytes.readUInt32BE(20),
			device_scale_factor: 2,
			full_page: true,
		},
		identity_checks: identityChecks,
		state_checks: stateChecks,
	};
	fs.writeFileSync(
		`${outPrefix}-${viewport.name}.capture.json`,
		JSON.stringify(receipt, null, 2),
	);
	console.log(
		`captured ${outPath} (${receipt.image.width}x${receipt.image.height}) sha=${receipt.image.sha256.slice(0, 12)}`,
	);
	await page.close();
}

await browser.close();
