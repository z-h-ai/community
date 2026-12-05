import { describe, expect, it } from "vitest";
import { submissionFormSchema } from "../schema";

// add-event-submission-showcase §11：提交表单的快照字段。url 必须放行 local
// 上传驱动返回的站内绝对路径，否则没有对象存储的部署里整张表单提交不了。

const BASE_VALUES = { name: "作品", communityUseAuthorization: true };

const snapshotWith = (url: string) => ({
	url,
	capturedAt: null,
	width: null,
	height: null,
	source: "upload",
});

describe("submissionFormSchema · pageSnapshot", () => {
	it("接受站内绝对路径与完整 http(s) 地址", () => {
		for (const url of [
			"/api/uploads/file/bucket/events/e1/page-snapshot/a.jpg",
			"https://cdn.example.com/snapshots/a.png",
			"http://localhost:3000/snapshots/a.png",
		]) {
			const result = submissionFormSchema.safeParse({
				...BASE_VALUES,
				pageSnapshot: snapshotWith(url),
			});
			expect(result.success, url).toBe(true);
		}
	});

	it("拒绝协议相对地址与 javascript: 等非 http(s) 协议（与服务端口径一致）", () => {
		for (const url of [
			"//evil.example.com/x.png",
			"javascript:alert(1)",
			"data:text/html,x",
			"ftp://a.com/x",
		]) {
			const result = submissionFormSchema.safeParse({
				...BASE_VALUES,
				pageSnapshot: snapshotWith(url),
			});
			expect(result.success, url).toBe(false);
		}
	});

	it("拒绝空地址与无法解析的地址", () => {
		for (const url of ["", "not a url"]) {
			const result = submissionFormSchema.safeParse({
				...BASE_VALUES,
				pageSnapshot: snapshotWith(url),
			});
			expect(result.success, url).toBe(false);
		}
	});

	it("没有快照（null 或省略字段）都能通过", () => {
		expect(
			submissionFormSchema.safeParse({
				...BASE_VALUES,
				pageSnapshot: null,
			}).success,
		).toBe(true);
		expect(submissionFormSchema.safeParse(BASE_VALUES).success).toBe(true);
	});
});
