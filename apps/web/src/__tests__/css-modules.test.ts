import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * 样式文件必须能被 Next 的 CSS 解析器（Lightning CSS）解析。
 *
 * tsc、vitest、biome 都不会把样式文件里的语法问题报出来（biome 对残缺的
 * 选择器不报错），问题只在 dev 渲染或构建时才暴露：投屏页的样式模块曾在
 * 头部注释里出现「星号+斜杠」提前结束注释块，后面的文字变成选择器，整页 500
 * （add-event-submission-showcase 验收发现）。这里用 Next 自带的同一份解析器
 * 把 src 下所有样式过一遍，作为回归闸门。
 */

interface LightningCss {
	transform: (options: {
		filename: string;
		code: Uint8Array;
		cssModules: boolean;
	}) => unknown;
}

// here = apps/web/src/__tests__ → 上一级是 apps/web/src
const webSrc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function listStyleSheets(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			found.push(...listStyleSheets(full));
		} else if (entry.name.endsWith(".css")) {
			found.push(full);
		}
	}
	return found.sort();
}

/** lightningcss 是 next 的依赖，经 next 的依赖树取用，不为本测试新增依赖 */
function loadLightningCss(): LightningCss | null {
	try {
		const nextRequire = createRequire(
			createRequire(import.meta.url).resolve("next/package.json"),
		);
		return nextRequire("lightningcss") as LightningCss;
	} catch {
		return null;
	}
}

const lightningCss = loadLightningCss();

describe("样式文件可被 Next 的 CSS 解析器解析", () => {
	it.skipIf(lightningCss === null)(
		"src 下所有 .css 都能通过 Lightning CSS",
		() => {
			if (!lightningCss) return;
			const files = listStyleSheets(webSrc);
			expect(files.length).toBeGreaterThan(0);

			const failures = files.flatMap((file) => {
				try {
					lightningCss.transform({
						filename: path.basename(file),
						code: readFileSync(file),
						cssModules: file.endsWith(".module.css"),
					});
					return [];
				} catch (error) {
					const reason =
						error instanceof Error
							? error.message.split("\n")[0]
							: String(error);
					return [`${path.relative(webSrc, file)}: ${reason}`];
				}
			});
			expect(failures).toEqual([]);
		},
	);
});
