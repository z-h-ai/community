/**
 * TC-PUBLIC-005（DEF-PUBLIC-005 · B3）
 *
 * PUBLIC 孤儿页可达性锁定（单元层爬查）：
 * 1. Footer（full 变体）对 5 条孤儿页（/about /members /roles
 *    /tools/agenda-generator /insights）各有一条 Link 入站；
 * 2. 每条 href 在 app/(main)/(public) 下都有真实 page 文件——
 *    杜绝「入口指向幽灵路由」（DEF-ORG-002 失败模式）；
 * 3. zh/en 两份 common.menu 均有对应文案键——i18n 键缺失不构成回退破版。
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const testDir = __dirname;
// __tests__ → components → shared → modules → src → web → apps → repo root
const repoRoot = path.resolve(testDir, "../../../../../../..");
const webRoot = path.join(repoRoot, "apps/web");

const ORPHAN_ENTRIES = [
	{ href: "/about", key: "aboutCommunity", page: "about/page.tsx" },
	{ href: "/members", key: "members", page: "members/page.tsx" },
	{ href: "/roles", key: "roles", page: "roles/page.tsx" },
	{
		href: "/tools/agenda-generator",
		key: "agendaGenerator",
		page: "tools/agenda-generator/page.tsx",
	},
	{ href: "/insights", key: "insights", page: "insights/page.tsx" },
] as const;

const footerSource = readFileSync(path.join(testDir, "../Footer.tsx"), "utf8");

describe("TC-PUBLIC-005 孤儿页页脚入口", () => {
	it.each(ORPHAN_ENTRIES)(
		"$href 在 Footer full 变体中存在 Link 入站",
		({ href }) => {
			expect(footerSource).toContain(`href="${href}"`);
		},
	);

	it.each(ORPHAN_ENTRIES)(
		"$href 指向真实存在的 (public) 页面文件（非幽灵路由）",
		({ page }) => {
			const pagePath = path.join(
				webRoot,
				"src/app/(main)/(public)",
				page,
			);
			expect(existsSync(pagePath)).toBe(true);
		},
	);

	it.each(ORPHAN_ENTRIES)(
		"$key 在 zh/en common.menu 均有非空文案",
		({ key }) => {
			for (const locale of ["zh", "en"] as const) {
				const messages = JSON.parse(
					readFileSync(
						path.join(
							repoRoot,
							`packages/lib-shared/src/i18n/translations/${locale}.json`,
						),
						"utf8",
					),
				) as { common: { menu: Record<string, string> } };

				expect(typeof messages.common.menu[key]).toBe("string");
				expect(messages.common.menu[key].length).toBeGreaterThan(0);
			}
		},
	);
});
