"use client";

import { useRouter } from "next/navigation";

import { StatusState } from "@/modules/public/shared/components/StatusState";

interface SubmissionReadFailProps {
	/** 来源活动/画廊 id，用于构造返回链接与重定向 */
	eventId: string;
	kicker?: string;
	title?: string;
	description?: string;
	/** ghost 动作落地页（默认本活动画廊） */
	backHref?: string;
	backLabel?: string;
	/** qa 标识合同：读取故障终态标识 */
	testId?: string;
}

/**
 * 读取故障终态（工单 IMPL-R2-01 任务 6 / A 审计 F-05 口径，P084/P086/P081 共用）。
 *
 * 404 与故障分流呈现：错 eventId / 不存在的作品/活动仍由 server 守卫走 notFound()，
 * 只有「读取失败」（demo 场景损坏、接口 5xx、网络故障）落到这里，
 * 复用 S 的统一状态组件 + 可重试动作（router.refresh 重跑 SSR 读取）。
 * 守卫语义不变：404 不会被本组件吞掉。
 */
export function SubmissionReadFail({
	eventId,
	kicker = "错误",
	title = "作品详情暂时读不到",
	description = "数据服务没有响应。可以稍后重试，或先回画廊看看其他作品。",
	backHref,
	backLabel,
	testId = "submission-read-fail",
}: SubmissionReadFailProps) {
	const router = useRouter();

	return (
		<StatusState
			kicker={kicker}
			title={title}
			description={description}
			testId={testId}
			actions={[
				{
					label: "重试读取",
					variant: "primary",
					onClick: () => router.refresh(),
				},
				{
					label: backLabel ?? "返回画廊",
					href: backHref ?? `/events/${eventId}/submissions`,
					variant: "ghost",
				},
			]}
		/>
	);
}
