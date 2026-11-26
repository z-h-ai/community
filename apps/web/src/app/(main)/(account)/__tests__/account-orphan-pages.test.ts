/**
 * TC-ACCOUNT-009（DEF-ACCOUNT-005 · B4）
 *
 * ACCOUNT 孤儿页可达性锁定（单元层爬查）：
 * 1. 个人中心（me/page.tsx 收藏分组）对 3 条硬孤儿页（/chatbot
 *    /me/followers /me/interactive-users，B1 §三-2/-7/-8）各有一条
 *    Link 入站；
 * 2. 每条 href 都有真实 page 文件——杜绝「入口指向幽灵路由」
 *    （DEF-ORG-002 失败模式）；
 * 3. /chatbot 页内服务端会话门在位（getSession + redirect）——
 *    middleware 保护表与页内守卫口径对称（DEF-ACCOUNT-001 手法）。
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../../../../../../..");
const webRoot = path.join(repoRoot, "apps/web");
const accountDir = path.join(webRoot, "src/app/(main)/(account)");

const ORPHAN_ENTRIES = [
	{ href: "/me/followers", page: "me/followers/page.tsx" },
	{ href: "/me/interactive-users", page: "me/interactive-users/page.tsx" },
	{ href: "/chatbot", page: "chatbot/page.tsx" },
] as const;

const mePageSource = readFileSync(path.join(accountDir, "me/page.tsx"), "utf8");
const chatbotPageSource = readFileSync(
	path.join(accountDir, "chatbot/page.tsx"),
	"utf8",
);

describe("TC-ACCOUNT-009 ACCOUNT 孤儿页可达性", () => {
	it.each(ORPHAN_ENTRIES)(
		"$href 在个人中心存在 Link 入站（不再硬孤儿）",
		({ href }) => {
			expect(mePageSource).toContain(`href: "${href}"`);
		},
	);

	it.each(ORPHAN_ENTRIES)(
		"$href 指向真实存在的页面文件（非幽灵路由）",
		({ page }) => {
			expect(existsSync(path.join(accountDir, page))).toBe(true);
		},
	);

	it("/chatbot 页内服务端会话门在位（getSession 门 + 登录导流）", () => {
		expect(chatbotPageSource).toContain("getSession");
		expect(chatbotPageSource).toContain('redirect("/auth/login');
	});
});
