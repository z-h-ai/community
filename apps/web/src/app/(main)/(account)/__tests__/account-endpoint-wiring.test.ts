/**
 * TC-ACCOUNT-010（DEF-ACCOUNT-006 · B4）
 *
 * ACCOUNT 无入口端点簇接线锁定（单元层爬查）：
 * 1. 个人中心对两条新动线（/me/likes 点赞历史、/me/members 社区成员名录）
 *    各有一条 Link 入站（新页面不得沦为孤儿——DEF-ACCOUNT-005 同款红线）；
 * 2. 每条 href 都有真实 page 文件，且页面确实消费目标端点；
 * 3. 端点侧契约在位：likes/members 均为 UserCardList 直连形态
 *    （data.users + data.pagination），members 保留存量 members 键；
 * 4. 用户名生成端点获得消费面（BasicInfoSection 自动生成按钮）。
 *
 * 票体断言核实记录：B2 §3.2「POST·DELETE·GET /api/user/likes 三端点无入口」
 * 经源码核实仅 GET 成立——POST·DELETE 有消费面（/u 主页 UserLikeButton），
 * 唯 GET 历史列表闲置，本票接线该半段。
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../../../../../../..");
const webRoot = path.join(repoRoot, "apps/web");
const accountDir = path.join(webRoot, "src/app/(main)/(account)");

const WIRINGS = [
	{
		href: "/me/likes",
		page: "me/likes/page.tsx",
		endpoint: "/api/user/likes",
	},
	{
		href: "/me/members",
		page: "me/members/page.tsx",
		endpoint: "/api/profile/members",
	},
] as const;

const mePageSource = readFileSync(path.join(accountDir, "me/page.tsx"), "utf8");
const likesRouteSource = readFileSync(
	path.join(webRoot, "src/server/routes/user/likes.ts"),
	"utf8",
);
const membersRouteSource = readFileSync(
	path.join(webRoot, "src/server/routes/profile.ts"),
	"utf8",
);
const basicInfoSectionSource = readFileSync(
	path.join(
		webRoot,
		"src/modules/account/profile/components/sections/BasicInfoSection.tsx",
	),
	"utf8",
);
const userLikeButtonSource = readFileSync(
	path.join(repoRoot, "packages/ui/src/ui/user-like-button.tsx"),
	"utf8",
);

describe("TC-ACCOUNT-010 无入口端点簇接线", () => {
	it.each(WIRINGS)("$href 在个人中心存在 Link 入站", ({ href }) => {
		expect(mePageSource).toContain(`href: "${href}"`);
	});

	it.each(WIRINGS)(
		"$href 指向真实存在的页面文件（非幽灵路由）",
		({ page }) => {
			expect(existsSync(path.join(accountDir, page))).toBe(true);
		},
	);

	it.each(WIRINGS)(
		"$href 页面确实消费目标端点（$endpoint）",
		({ page, endpoint }) => {
			const pageSource = readFileSync(
				path.join(accountDir, page),
				"utf8",
			);
			expect(pageSource).toContain(`apiEndpoint="${endpoint}"`);
		},
	);

	it("GET /api/user/likes 端点为 UserCardList 直连形态（data.users + pagination）", () => {
		expect(likesRouteSource).toContain("users: processedUsers");
		expect(likesRouteSource).toContain("pagination: {");
		expect(likesRouteSource).toContain("search: z.string().optional()");
	});

	it("GET /api/profile/members 端点补兼容分页面且保留存量 members 键", () => {
		expect(membersRouteSource).toContain("users: sanitizedMembers");
		expect(membersRouteSource).toContain("members: sanitizedMembers");
		expect(membersRouteSource).toContain("searchParam");
		expect(membersRouteSource).toContain("pageParam");
	});

	it("用户名生成端点获得消费面（BasicInfoSection 自动生成按钮）", () => {
		expect(basicInfoSectionSource).toContain(
			"/api/profile/generate-username",
		);
		// 端点语义：生成即落库——按钮仅在未设置用户名时出现
		expect(basicInfoSectionSource).toContain("!initialData.username &&");
	});

	it("票体断言核实：POST·DELETE /api/user/:userId/like 已有消费面（UserLikeButton）", () => {
		expect(userLikeButtonSource).toContain("/api/user/${userId}/like");
	});
});
