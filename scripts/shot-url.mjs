#!/usr/bin/env node
/**
 * URL to dual-viewport PNG screenshots using Puppeteer.
 * Usage: node scripts/shot-url.mjs <url> <out-prefix> [--scale=2] [--wait=1500]
 * Produces <out-prefix>-desktop.png (1440x900) and <out-prefix>-mobile.png (390x844).
 * Screenshot target for huahuo design-language review evidence (docs/huahuo/reviews/).
 */
import puppeteer from "puppeteer";
import fs from "fs";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));

const url = positional[0];
const outPrefix = positional[1];
if (!url || !outPrefix) {
	console.error(
		"Usage: node scripts/shot-url.mjs <url> <out-prefix> [--scale=2] [--wait=1500]",
	);
	process.exit(1);
}

const getFlag = (name, def) => {
	const f = flags.find((a) => a.startsWith(`--${name}=`));
	return f ? Number(f.split("=")[1]) : def;
};
const scale = getFlag("scale", 2);
const wait = getFlag("wait", 1500);

const browser = await puppeteer.launch({ headless: true });

for (const viewport of [
	{ name: "desktop", width: 1440, height: 900 },
	{ name: "mobile", width: 390, height: 844 },
]) {
	const page = await browser.newPage();
	await page.setViewport({
		width: viewport.width,
		height: viewport.height,
		deviceScaleFactor: scale,
	});
	await page.goto(url, { waitUntil: "networkidle2", timeout: 90000 });
	// Auto-scroll to the bottom to trigger next/image lazy loading before capture.
	await page.evaluate(async () => {
		for (let y = 0; y < document.body.scrollHeight; y += 600) {
			window.scrollTo(0, y);
			await new Promise((r) => setTimeout(r, 120));
		}
		window.scrollTo(0, 0);
	});
	await new Promise((r) => setTimeout(r, wait));
	// Capture in one shot with a full-height viewport instead of fullPage:
	// Chrome's captureBeyondViewport stitching duplicates sticky/fixed elements
	// on very long pages (topbar + hero re-painted at tile boundaries).
	const fullHeight = await page.evaluate(() => document.body.scrollHeight);
	await page.setViewport({
		width: viewport.width,
		height: Math.min(fullHeight, 16000),
		deviceScaleFactor: scale,
	});
	await new Promise((r) => setTimeout(r, 400));
	const outputPath = `${outPrefix}-${viewport.name}.png`;
	await page.screenshot({ path: outputPath, type: "png" });
	await page.close();
	const stat = fs.statSync(outputPath);
	console.log(`Done: ${outputPath} (${(stat.size / 1024).toFixed(0)} KB)`);
}

await browser.close();
