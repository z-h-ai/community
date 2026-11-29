import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：sitemap 不收录活动作品的独立详情页。
//
// 活动投稿流创建的作品（project.isSubmission=true）的 /projects/[id] 对访客
// 404，收进 sitemap 即死链（与本文件名片条目「否则详情页 notFound，收了是
// 死链」同一取舍）。

const { dbMock } = vi.hoisted(() => ({
	dbMock: {
		post: { findMany: vi.fn() },
		project: { findMany: vi.fn() },
		event: { findMany: vi.fn() },
		user: { findMany: vi.fn() },
	},
}));

// sitemap 依赖 content-collections 生成物（docs/blog/legal），与本断言无关
vi.mock("content-collections", () => ({ allLegalPages: [] }));
vi.mock("@/modules/public/blog/utils/lib/posts", () => ({
	getAllPosts: vi.fn(async () => []),
}));
vi.mock("../docs-source", () => ({ docsSource: { getPages: () => [] } }));
vi.mock("@community/lib-server/database", () => ({ db: dbMock }));

import sitemap from "../sitemap";

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.post.findMany.mockResolvedValue([]);
	dbMock.project.findMany.mockResolvedValue([]);
	dbMock.event.findMany.mockResolvedValue([]);
	dbMock.user.findMany.mockResolvedValue([]);
});

describe("sitemap 项目条目只收录个人作品", () => {
	it("project.findMany where 带 isSubmission=false", async () => {
		await sitemap();

		expect(dbMock.project.findMany).toHaveBeenCalledTimes(1);
		expect(dbMock.project.findMany.mock.calls[0][0]).toStrictEqual({
			where: { isSubmission: false },
			select: { id: true, shortId: true, updatedAt: true },
			orderBy: { createdAt: "desc" },
			take: 200,
		});
	});
});
