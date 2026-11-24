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

/**
 * DEF-ORG-003（B3）：apply 页 by-slug 拉取结果归一（纯函数，独立于组件
 * 文件，便于单测直连）。
 *
 * GAP-06 死路：私有组织受邀人（apply 页已按邀请参数授权放行）调
 * /api/organizations/by-slug/:slug 时按「不泄漏存在性」口径仍 404，
 * 此前直接落「组织不存在或未公开」终态。现在带页面服务端下发的组织
 * 身份兜底（与页面同源，仅已授权查看者可见，无新增泄漏面）。
 *
 * - ok：by-slug 200，用响应数据（公开组织全量、私有组织成员视角全量）
 * - fallback：404 且有兜底身份（私有组织受邀人），不判死路
 * - notFound：404 且无兜底（真不存在 / 未授权），维持原死路语义
 * - keep：其他状态码（网络/5xx），维持现状等待重试语义
 */
export type OrganizationFetchOutcome<T> =
	| { kind: "ok"; organization: T }
	| { kind: "fallback"; organization: T }
	| { kind: "notFound" }
	| { kind: "keep" };

export function resolveOrganizationFetchOutcome<T>(
	status: number,
	data: T | null,
	fallback: T | null | undefined,
): OrganizationFetchOutcome<T> {
	if (status === 200 && data) {
		return { kind: "ok", organization: data };
	}
	if (status === 404) {
		if (fallback) {
			return { kind: "fallback", organization: fallback };
		}
		return { kind: "notFound" };
	}
	return { kind: "keep" };
}
