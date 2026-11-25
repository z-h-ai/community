import { describe, expect, it } from "vitest";
import {
	batchReviewCheckboxLabel,
	getTypeLabel,
} from "../ContributionReviewCenter";

/**
 * DEF-ADMIN-008（B4）：ContributionReviewCenter 卡片主文案与批量勾选 aria-label
 * 口径单测。Prisma Contribution 模型无 title 列（schema.prisma:1282 起，字段为
 * type/category/description…），原 :599 `<h2>{contribution.title}</h2>` 与
 * :686 aria-label 引用 contribution.title 运行时恒 undefined（B3 大验收
 * TC-B3V-004 实测渲染「将「undefined」纳入批量审核」）。MAIN 裁决：主文案改用
 * 真实存在的 type（ContributionType 枚举），aria-label=「将「<主文案>」纳入
 * 批量审核」。本测锁定：文案永不出现 undefined、枚举值全部有中文标签、
 * 未知枚举回退原值（与 getTypeLabel 既有回退口径一致）。
 */
describe("DEF-ADMIN-008 contribution card labels", () => {
	it.each([
		["EVENT_CHECKIN", "活动签到"],
		["EVENT_FEEDBACK", "活动反馈"],
		["PROJECT_CREATION", "作品创建"],
		["PROJECT_UPDATE", "作品更新"],
		["PROJECT_LIKE", "作品点赞"],
		["COMMENT_CREATION", "评论发布"],
		["PROFILE_COMPLETION", "完善资料"],
		["VOLUNTEER_SERVICE", "志愿服务"],
		["MANUAL_SUBMISSION", "手动提交"],
	])("getTypeLabel(%s) → %s", (type, label) => {
		expect(getTypeLabel(type)).toBe(label);
	});

	it("未知枚举回退原值，不产生 undefined", () => {
		expect(getTypeLabel("NOT_A_REAL_TYPE")).toBe("NOT_A_REAL_TYPE");
		expect(getTypeLabel("NOT_A_REAL_TYPE")).not.toContain("undefined");
	});

	it("aria-label 固定句式：将「<主文案>」纳入批量审核", () => {
		expect(batchReviewCheckboxLabel("EVENT_CHECKIN")).toBe(
			"将「活动签到」纳入批量审核",
		);
		expect(batchReviewCheckboxLabel("PROJECT_CREATION")).toBe(
			"将「作品创建」纳入批量审核",
		);
	});

	it("aria-label 任意输入下都不含 undefined", () => {
		for (const type of [
			"EVENT_CHECKIN",
			"COMMENT_CREATION",
			"SOMETHING_NEW",
			"",
		]) {
			expect(batchReviewCheckboxLabel(type)).not.toContain("undefined");
		}
	});
});
