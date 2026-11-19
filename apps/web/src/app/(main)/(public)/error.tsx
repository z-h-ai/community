"use client";

import { StatusState } from "@/modules/public/shared/components/StatusState";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * P111 · (main)/(public) 段错误边界 · 工单 IMPL-S-02 任务 4
 * q-contract-v1 §2.1：标题/说明/重试/刷新两钮语义不变，文案口径中文；
 * console.error 保留（digest 不进 UI）；bg-slate-50 → 语义 token
 * （StatusState 内 bg-hh-bg）；渲染于 (public) 壳内，TopBar/TabBar/页尾
 * 条件行为由 layout 保证。
 * FIX-S-09（QA-13 D-4）：App Router reset() 只重渲染缓存子树、不重新请求
 * RSC 数据，故障解除后点「重试」内容不恢复——重试改为以 transition 包住
 * router.refresh() 重拉当前路由 RSC payload（与 SubmissionReadFail 的
 * refresh 同法），待新 payload 提交（transition 归零）后再 reset() 复原
 * 边界；同步 reset 会撞上缓存的错误 payload 再抛错，故 reset 必须在新
 * 数据落位后执行。
 */
export default function PublicLocaleError({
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
			title="服务端错误"
			description="服务器暂时不可用，请稍后再试。你可以重试或刷新页面。"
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
