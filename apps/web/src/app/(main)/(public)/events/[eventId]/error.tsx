"use client";

import { StatusState } from "@/modules/public/shared/components/StatusState";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * P112 · /events/[eventId] 子树错误边界（罩 P081–P087、P077–P080）·
 * 工单 IMPL-S-02 任务 4
 * q-contract-v1 §2.2：只接收抛错、不接收 notFound()（错 eventId 走 P113）；
 * 错误态下壳导航仍可达（TopBar 由 (public) layout 提供）。
 * bg-slate-50 → 语义 token（bg-hh-bg）。
 * FIX-S-09（QA-13 D-4）：App Router reset() 只重渲染缓存子树、不重新请求
 * RSC 数据——重试改为以 transition 包住 router.refresh() 重拉当前路由
 * RSC payload（与 SubmissionReadFail 的 refresh 同法），待新 payload 提交
 * （transition 归零）后再 reset() 复原边界；同步 reset 会撞上缓存的错误
 * payload 再抛错，故 reset 必须在新数据落位后执行。
 */
export default function EventPageError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	const router = useRouter();
	const [isRefreshing, startRefresh] = useTransition();
	const refreshArmedRef = useRef(false);

	useEffect(() => {
		console.error(error);
	}, [error]);

	// 新 payload 提交后（refresh 的 transition 归零）再复原边界
	useEffect(() => {
		if (refreshArmedRef.current && !isRefreshing) {
			refreshArmedRef.current = false;
			reset();
		}
	}, [isRefreshing, reset]);

	const retry = () => {
		refreshArmedRef.current = true;
		startRefresh(() => {
			router.refresh();
		});
	};

	return (
		<StatusState
			kicker="错误"
			title="页面加载失败"
			description="可能是网络波动或页面临时异常。你可以重试，或稍后再打开。"
			actions={[
				{ label: "重试", onClick: retry, variant: "primary" },
				{
					label: "刷新",
					onClick: () => window.location.reload(),
					variant: "ghost",
				},
			]}
		/>
	);
}
