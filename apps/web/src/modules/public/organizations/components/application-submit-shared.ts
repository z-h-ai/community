/**
 * DEF-ORG-001（B2）：组织申请提交结果归一（纯函数，独立于组件文件，
 * 便于单测直连——先例：organization-tabs-shared.ts）。
 */
export type ApplicationSubmitErrorKind = "member" | "duplicate" | "generic";

/**
 * 把 POST /api/organizations/applications 的 400 错误文案归一成可反馈的
 * 提交结果（端点英文原文是唯一判别信号）：
 * - member：已是成员（切成员态屏）
 * - duplicate：已有 PENDING 申请（重复申请反馈态，此前裸抛英文原文）
 * - generic：其余（toast 兜底）
 */
export function resolveApplicationSubmitError(
	status: number,
	errorMessage?: string,
): ApplicationSubmitErrorKind {
	const message = errorMessage ?? "";
	if (
		status === 400 &&
		message.includes("Already a member of this organization")
	) {
		return "member";
	}
	if (status === 400 && message.includes("Application already submitted")) {
		return "duplicate";
	}
	return "generic";
}
