"use client";

import { StatusState } from "@/modules/public/shared/components/StatusState";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * P071 · (main)/(account) 段错误边界（工单 T-SHELL-V32-02 / PV-SHELL-P071-1）
 * 此前 (account) 段无 error.tsx，段内渲染异常直接冒泡到根 error 页（裸底无壳）。
 * 对齐 (public)/error.tsx 语义（FIX-S-09 同法）：重试以 transition 包住
 * router.refresh() 重拉 RSC payload，新数据落位（transition 归零）后再 reset()
 * 复原边界；渲染于 (account) 壳内，壳层条件行为由 layout 保证。
 */
export default function AccountError({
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
			title="页面出错了"
			description="页面加载出现问题，请稍后再试。你可以重试或刷新页面。"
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
