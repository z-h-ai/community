/**
 * TC-PUBLIC-006（DEF-PUBLIC-006 · B4）
 *
 * 无入口端点簇可达性锁定（单元层爬查）：
 * 1. websites 五条端点（GET 列表 / POST 提交 / POST click / POST like /
 *    DELETE like）在 WebsitesPage + use-websites 中各有前端调用方；
 * 2. 评论用户维度读取端点（GET /api/comments/user/:userId）由
 *    ProfileCommentsSection 消费，且真实挂载于 /u/[username] 页；
 * 3. 评论单条读取端点（GET /api/comments/:commentId）既有消费方锁定——
 *    CommentSystem「查看 N 条回复」按钮经 handleLoadReplies 拉取（B4 核实：
 *    该端点并非无调用方，票体此半边失真，测试锁定防回归）；
 * 4. /websites 页脚入口真实存在 + 指向真实 page 文件（反幽灵路由）+
 *    zh/en 文案键非空（口径同 TC-PUBLIC-005）。
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const testDir = __dirname;
// __tests__ → websites → public → modules → src → web → apps → repo root
const repoRoot = path.resolve(testDir, "../../../../../../..");
const webRoot = path.join(repoRoot, "apps/web");

const websitesPageSource = readFileSync(
	path.join(testDir, "../WebsitesPage.tsx"),
	"utf8",
);
const websitesHooksSource = readFileSync(
	path.join(testDir, "../hooks/use-websites.ts"),
	"utf8",
);
const footerSource = readFileSync(
	path.join(webRoot, "src/modules/shared/components/Footer.tsx"),
	"utf8",
);
const profilePageSource = readFileSync(
	path.join(webRoot, "src/app/(main)/(public)/u/[username]/page.tsx"),
	"utf8",
);
const profileCommentsSource = readFileSync(
	path.join(
		webRoot,
		"src/modules/public/profile/components/ProfileCommentsSection.tsx",
	),
	"utf8",
);
const commentSystemSource = readFileSync(
	path.join(repoRoot, "packages/ui/src/ui/comments/CommentSystem.tsx"),
	"utf8",
);

describe("TC-PUBLIC-006 websites 域端点接线", () => {
	it("GET /api/websites 列表端点有前端调用方（use-websites）", () => {
		expect(websitesHooksSource).toContain("`/api/websites?${params}`");
	});

	it("POST /api/websites 提交端点有前端调用方", () => {
		expect(websitesHooksSource).toContain('fetch("/api/websites"');
		expect(websitesHooksSource).toContain('method: "POST"');
	});

	it("POST /api/websites/:id/click 点击计数端点有前端调用方", () => {
		expect(websitesHooksSource).toContain(
			"`/api/websites/${websiteId}/click`",
		);
	});

	it("POST / DELETE /api/websites/:id/like 点赞/取消端点均有前端调用方", () => {
		expect(websitesHooksSource).toContain(
			"`/api/websites/${websiteId}/like`",
		);
		// 同一路径两种方法都要出现
		expect(websitesHooksSource).toContain('method: "POST"');
		expect(websitesHooksSource).toContain('method: "DELETE"');
	});

	it("websitesRouter 仍挂载于 /websites（端点侧未动）", () => {
		const appSource = readFileSync(
			path.join(webRoot, "src/server/app.ts"),
			"utf8",
		);
		expect(appSource).toContain('.route("/websites", websitesRouter)');
	});

	it("/websites 页面路由文件真实存在（反幽灵路由）", () => {
		expect(
			existsSync(
				path.join(webRoot, "src/app/(main)/(public)/websites/page.tsx"),
			),
		).toBe(true);
	});

	it("Footer 对 /websites 存在 Link 入站", () => {
		expect(footerSource).toContain('href="/websites"');
	});

	it.each(["zh", "en"] as const)(
		"%s 的 common.menu.websites 文案非空",
		(locale) => {
			const messages = JSON.parse(
				readFileSync(
					path.join(
						repoRoot,
						`packages/lib-shared/src/i18n/translations/${locale}.json`,
					),
					"utf8",
				),
			) as { common: { menu: Record<string, string> } };
			expect(typeof messages.common.menu.websites).toBe("string");
			expect(messages.common.menu.websites.length).toBeGreaterThan(0);
		},
	);
});

describe("TC-PUBLIC-006 评论读取端点接线", () => {
	it("GET /api/comments/user/:userId 有前端调用方（ProfileCommentsSection）", () => {
		expect(profileCommentsSource).toContain(
			"`/api/comments/user/${userId}?limit=${COMMENT_PAGE_SIZE}`",
		);
	});

	it("ProfileCommentsSection 真实挂载于 /u/[username] 页", () => {
		expect(profilePageSource).toContain("ProfileCommentsSection");
		expect(profilePageSource).toContain("<ProfileCommentsSection");
	});

	it("GET /api/comments/:commentId（单条+回复）既有消费方锁定（查看回复按钮）", () => {
		// CommentSystem.tsx handleLoadReplies：加载回复即消费单条读取端点
		expect(commentSystemSource).toContain(
			"`/api/comments/${parentId}?limit=50`",
		);
	});
});

describe("TC-PUBLIC-006 userProfile i18n 键位", () => {
	const REQUIRED_KEYS = [
		"comments",
		"commentsCollapse",
		"commentsEmpty",
		"commentsExpand",
		"deletedComment",
	] as const;

	it.each(REQUIRED_KEYS)("%s 在 zh/en userProfile 均非空", (key) => {
		for (const locale of ["zh", "en"] as const) {
			const messages = JSON.parse(
				readFileSync(
					path.join(
						repoRoot,
						`packages/lib-shared/src/i18n/translations/${locale}.json`,
					),
					"utf8",
				),
			) as {
				userProfile: Record<string, unknown>;
			};
			const value = messages.userProfile[key];
			expect(typeof value).toBe("string");
			expect((value as string).length).toBeGreaterThan(0);
		}
	});

	it.each([
		"post",
		"project",
		"event",
		"task",
		"article",
		"organization",
	] as const)("entityTypes.%s 在 zh/en userProfile 均非空", (entity) => {
		for (const locale of ["zh", "en"] as const) {
			const messages = JSON.parse(
				readFileSync(
					path.join(
						repoRoot,
						`packages/lib-shared/src/i18n/translations/${locale}.json`,
					),
					"utf8",
				),
			) as {
				userProfile: {
					entityTypes: Record<string, string>;
				};
			};
			expect(typeof messages.userProfile.entityTypes[entity]).toBe(
				"string",
			);
			expect(
				messages.userProfile.entityTypes[entity].length,
			).toBeGreaterThan(0);
		}
	});
});
