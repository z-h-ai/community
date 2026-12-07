import { stageOf } from "@/modules/public/events/lib/event-stage";

/**
 * HH-ITER-R1-A1：管理台头部状态徽章 · 时间推导口径。
 *
 * 「开始活动/结束活动/停止报名」手动按钮下线后，存储 status 只由
 * 发布/取消两个动作写入（后端状态机不动），进行中/已结束改由时间接管：
 *
 * - DRAFT → 草稿（人工态优先：未发布不随时间漂移）
 * - CANCELLED → 已取消（人工终态优先）
 * - 其余存储态（PUBLISHED/REGISTRATION_CLOSED/ONGOING/COMPLETED）
 *   走 stageOf 时间推导（与列表徽章单一推导源）：
 *   进行中 = startTime≤now≤endTime；已结束 = endTime<now；其余 = 未开始
 *
 * 返回值为花火语义色 badge（值表 §10.5：hot 高亮 / tag 弱化 / warn 警示）。
 */
export function manageStatusBadge(
	event: {
		status: string;
		startTime: string;
		endTime: string;
	},
	now: Date = new Date(),
): { label: string; className: string } {
	if (event.status === "DRAFT") {
		return { label: "草稿", className: "bg-hh-warn-bg text-hh-warn-text" };
	}
	if (event.status === "CANCELLED") {
		return { label: "已取消", className: "bg-hh-fill text-hh-muted" };
	}
	const stage = stageOf(
		{
			status: event.status,
			startTime: event.startTime,
			endTime: event.endTime,
			_count: { registrations: 0 },
		},
		now,
	);
	switch (stage) {
		case "live":
			return {
				label: "进行中",
				className: "bg-hh-orange-soft text-hh-orange-d",
			};
		case "result":
			return { label: "已结束", className: "bg-hh-fill text-hh-muted" };
		default:
			return { label: "未开始", className: "bg-hh-fill text-hh-muted" };
	}
}
