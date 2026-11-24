import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// DEF-EVENTS-023（B4）· TC-EVENTS-025：投票端点双实现收敛断言。
//
// 票体断言核实（B4 源码复核）：投票确为双实现——
// - 主链 event-projects.ts `POST/DELETE /api/submissions/:submissionId/vote`
//   （projectVote 记录 + 配额/窗口/资格闸）：全部前端消费方
//   （useVoteSubmission/useUnvoteSubmission → SubmissionQrVotePage/
//   SubmissionDetail/EventSubmissionsGallery）均走此链；
// - 副链 hackathon.ts `POST /api/events/:eventId/submissions/:submissionId/vote`
//   （voteType=AUDIENCE/JUDGE，写 projectLike + judgeScore/audienceScore）：
//   全仓（apps/packages/scripts/fixtures/tests）零调用方，无任何 voteType
//   请求体生产方，且绕过主链配额/endTime 闸，属语义重叠双轨。
//
// 裁决（CROSS-04/EV-011 同款）：零调用方侧下线为 410 Gone
// （code=ENDPOINT_RETIRED）+ 迁移指引；保留挂载路径让存量误调用可感知
// 端点迁移而非误以为投票成功。

describe("hackathon 投票端点双轨收敛（DEF-EVENTS-023）", () => {
	it("POST /api/events/:eventId/submissions/:submissionId/vote → 410 ENDPOINT_RETIRED + 迁移指引", async () => {
		const { default: hackathonApp } = await import("../../hackathon");

		const res = await hackathonApp.request(
			"/events/event-1/submissions/sub-1/vote",
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ voteType: "AUDIENCE" }),
			},
		);

		expect(res.status).toBe(410);
		const payload = await res.json();
		expect(payload.code).toBe("ENDPOINT_RETIRED");
		expect(payload.success).toBe(false);
		// 迁移指引：指向主链投票端点与评委评分端点
		expect(payload.error).toContain(
			"POST /api/submissions/:submissionId/vote",
		);
		expect(payload.error).toContain(
			"PUT /api/submissions/:submissionId/review",
		);
	});

	it("副链写路径已随下线移除（写点/请求体 schema 零残留）", () => {
		const source = readFileSync("src/server/routes/hackathon.ts", "utf8");
		// 写通道移除：projectLike 直写与 voteType 请求体 schema 不再存在
		//（注释性历史记录除外，只断言代码形态）
		expect(source).not.toMatch(/db\.projectLike/);
		expect(source).not.toMatch(/voteType:\s*z\.enum/);
		expect(source).not.toContain("judgeScore: score");
	});
});
