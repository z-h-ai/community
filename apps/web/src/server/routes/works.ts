import { PUBLIC_SUBMISSION_STATUSES } from "@/features/event-submissions/constants";
import { db } from "@community/lib-server/database/prisma";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import {
	type SubmissionWithRelations,
	serializeSubmission,
	submissionInclude,
} from "./event-projects";

// HH-ITER-R1-A6：全站作品广场。公开口径与 GET /submissions/:submissionId
// 的 isPubliclyVisible 同闸（status ∈ PUBLIC_SUBMISSION_STATUSES ∧
// project.isSubmission ∧ project.communityUseAuth）——报名链挂的个人作品
// （isSubmission=false）与未授权展示的作品不上广场。序列化复用
// serializeSubmission（includePrivateFields=false 公开裁剪，不含邮箱/手机号
// 等私有字段）。
//
// 票数口径：serializeSubmission 内 getVoteStats = project._count.votes +
// manualVoteAdjustment，非单列无法 SQL orderBy——findMany 取上限内集合后
// JS 排序再切片（社区量级可控，take 上限兜底全表扫描）。

const PLAZA_TAKE_CEILING = 500;

export type PlazaSort = "hot" | "new";

export interface PlazaQuery {
	sort?: PlazaSort;
	page?: number;
	limit?: number;
}

// serializeSubmission 的返回面即广场卡所需；不重复声明完整结构，
// 直接复用其返回类型并附加活动名（广场卡展示「来自哪个活动」）
export type SerializedPlazaWork = ReturnType<typeof serializeSubmission>;
export type PlazaWork = SerializedPlazaWork & { eventTitle: string };

export async function listPlazaWorks(query: PlazaQuery = {}): Promise<{
	works: PlazaWork[];
	total: number;
}> {
	const page = query.page ?? 1;
	const limit = Math.min(Math.max(query.limit ?? 24, 1), 60);
	const sort: PlazaSort = query.sort ?? "hot";

	const submissions: SubmissionWithRelations[] =
		await db.eventProjectSubmission.findMany({
			where: {
				status: { in: PUBLIC_SUBMISSION_STATUSES },
				project: { communityUseAuth: true, isSubmission: true },
			},
			include: submissionInclude,
			orderBy: [{ submittedAt: "desc" }],
			take: PLAZA_TAKE_CEILING,
		});

	const withVotes = submissions.map((submission) => ({
		...serializeSubmission(submission),
		eventTitle: submission.event.title,
	}));
	// hot = 票数降序（并列按提交时间新→旧）；new = 提交时间新→旧
	//（findMany 已按 submittedAt desc，hot 才需要重排）
	if (sort === "hot") {
		withVotes.sort((a, b) => {
			const delta = (b.voteCount ?? 0) - (a.voteCount ?? 0);
			if (delta !== 0) return delta;
			return (
				new Date(b.submittedAt).getTime() -
				new Date(a.submittedAt).getTime()
			);
		});
	}

	const start = (page - 1) * limit;
	return {
		works: withVotes.slice(start, start + limit),
		total: withVotes.length,
	};
}

const plazaQuerySchema = z.object({
	sort: z.enum(["hot", "new"]).default("hot"),
	page: z.coerce.number().int().min(1).default(1),
	limit: z.coerce.number().int().min(1).max(60).default(24),
});

const app = new Hono();

app.get("/works/plaza", zValidator("query", plazaQuerySchema), async (c) => {
	try {
		const query = c.req.valid("query");
		const { works, total } = await listPlazaWorks({
			sort: query.sort,
			page: query.page,
			limit: query.limit,
		});

		return c.json({
			success: true,
			data: {
				works,
				pagination: {
					page: query.page,
					limit: query.limit,
					total,
					totalPages: Math.max(1, Math.ceil(total / query.limit)),
				},
			},
		});
	} catch (error) {
		console.error(
			"Error listing works plaza:",
			error instanceof Error ? error.message : error,
		);
		return c.json(
			{
				success: false,
				error: "Failed to list works plaza",
			},
			500,
		);
	}
});

export default app;
