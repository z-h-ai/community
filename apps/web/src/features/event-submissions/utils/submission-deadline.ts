// DEF-EVENTS-021（B4）：投稿截止时间前端感知工具。
//
// 此前 projectSubmissionDeadline 仅存在于服务端投稿门
//（routes/event-projects.ts POST /submissions 400 "Project submission
// deadline has passed"），前端零消费（01 图 F-EVENTS 矩阵要点：「deadline
// 前端无感知」）——截止后入口不消失，用户填完表单提交才失败。
// 本工具给详情页 CTA / 投稿表单页同一口径的截止判定；
// 与服务端闸完全同源（同一字段同一比较），只做前置提示不改变服务端语义。

export type SubmissionDeadlineEventLike = {
	projectSubmissionDeadline?: Date | string | null;
};

export function getSubmissionDeadline(
	event: SubmissionDeadlineEventLike | null | undefined,
): Date | null {
	if (!event?.projectSubmissionDeadline) return null;
	const deadline = new Date(event.projectSubmissionDeadline);
	return Number.isNaN(deadline.getTime()) ? null : deadline;
}

/**
 * 截止已过（服务端同口径 `new Date() > deadline`）；未配置截止时间恒 false
 *（无截止 = 不因截止关闸）。
 */
export function isSubmissionDeadlinePassed(
	event: SubmissionDeadlineEventLike | null | undefined,
	now: Date = new Date(),
): boolean {
	const deadline = getSubmissionDeadline(event);
	if (!deadline) return false;
	return now > deadline;
}
