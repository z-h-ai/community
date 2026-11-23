"use client";

import type { ReactNode } from "react";
import { toast } from "sonner";

interface SeriesSubscriptionReadOnlyGateProps {
	children: ReactNode;
}

/**
 * demo-on 订阅 CTA 只读门（工单 IMPL-R1-07，仅 P089 消费）。
 *
 * demo 数据层登记不支持订阅写动作（POST/DELETE /api/demo/event-series/:id/
 * subscription → 405 DEMO_READ_ONLY，IMPL-M-02），共享
 * EventSeriesSubscriptionButton（packages/ui，禁改）在 demo-on 下会把点击
 * 导去登录页或发起注定失败的真实写请求。本组件不改按钮本体与视觉：仅在
 * 捕获阶段拦截 [data-slot=button] 的点击（键盘 Enter/Space 合成的 click
 * 同样被捕获），改给 P085 撤销投票同口径的只读 toast；demo-off 不渲染。
 */
export function SeriesSubscriptionReadOnlyGate({
	children,
}: SeriesSubscriptionReadOnlyGateProps) {
	return (
		<div
			className="w-full"
			onClickCapture={(event) => {
				const target = event.target as HTMLElement | null;
				if (!target?.closest('[data-slot="button"]')) {
					return;
				}
				event.preventDefault();
				event.stopPropagation();
				toast.info("演示模式为只读", {
					description:
						"演示数据层不执行订阅写操作（405 DEMO_READ_ONLY）。",
				});
			}}
		>
			{children}
		</div>
	);
}
