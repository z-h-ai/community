"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

interface EventSeriesListItem {
	id: string;
	slug: string;
	title: string;
	description?: string | null;
	organizationId?: string | null;
	organizerId?: string | null;
	isActive: boolean;
	_count?: {
		events: number;
		subscriptions: number;
	};
}

/**
 * P039 系列管理（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：值表 + B06 已签收管理页语言（P033/P036 同构，不自造）：
 * - 壳（B06 同构）：HH_CANVAS + MobilePageHeader + HH_PAGE_SHELL 1040px 版心；
 *   页头 `.h1` + 14px muted 副文 + 右侧橙胶囊主操作（§10.1 .btn-primary）。
 * - 卡片（§10.2 .card）：24px 圆角 + 1px line + shadow-hh + 内距 24；管理卡
 *   带 hover 抬升（可点卡 lift 语言）。
 * - 状态标签（§10.5 三色）：公开 = .tag hot、已归档 = .tag 默认（fill/muted）。
 * - 行内动作（§10.7）：.btn-ghost .btn-sm；归档为危险动作，按 §11.1 推导用
 *   ghost 壳 + var(--orange-d) 文字（HH_BTN_DANGER），不引入红色。
 * - 空态/加载态（§10.2 .card.dashed）。
 * - 取数/确认流程零改动：仍 fetch mine=true 列表 + window.confirm 归档。
 */
export default function EventSeriesManagePage() {
	const [seriesList, setSeriesList] = useState<EventSeriesListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [archivingId, setArchivingId] = useState<string | null>(null);

	const fetchSeriesList = useCallback(async () => {
		setLoading(true);
		try {
			const response = await fetch(
				"/api/event-series?mine=true&includeInactive=true&limit=100",
			);
			if (!response.ok) {
				throw new Error("获取系列活动失败");
			}
			const result = await response.json();
			setSeriesList(result?.data?.series ?? []);
		} catch (error) {
			console.error("Error loading event series:", error);
			toast.error(
				error instanceof Error ? error.message : "获取系列活动失败",
			);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchSeriesList();
	}, [fetchSeriesList]);

	const handleArchive = async (seriesId: string) => {
		if (!window.confirm("确认归档该系列吗？归档后默认不再公开展示。")) {
			return;
		}

		setArchivingId(seriesId);
		try {
			const response = await fetch(`/api/event-series/${seriesId}`, {
				method: "DELETE",
			});
			if (!response.ok) {
				const error = await response.json();
				throw new Error(error?.error || "归档失败");
			}
			toast.success("系列已归档");
			fetchSeriesList();
		} catch (error) {
			console.error("Error archiving event series:", error);
			toast.error(error instanceof Error ? error.message : "归档失败");
		} finally {
			setArchivingId(null);
		}
	};

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title="系列管理" />
			<div className={HH_PAGE_SHELL}>
				{/* 页头（§2.2 .page-head + 右侧主操作） */}
				<div className="mb-6 flex flex-wrap items-end justify-between gap-3">
					<div>
						<h1 className={HH_PAGE_TITLE}>系列活动管理</h1>
						<p className={cn("max-w-2xl", HH_PAGE_SUB)}>
							创建并维护你的活动系列，绑定活动后可让用户订阅更新。
						</p>
					</div>
					<Button asChild className={HH_BTN_PRIMARY}>
						<Link href="/events/series/manage/create">
							创建系列
						</Link>
					</Button>
				</div>

				{loading ? (
					<div className={HH_CARD_DASHED}>
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							正在加载系列活动...
						</p>
					</div>
				) : seriesList.length === 0 ? (
					<div className="space-y-4">
						<div className={HH_CARD_DASHED}>
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								还没有系列活动
							</p>
						</div>
						<div className="flex justify-center">
							<Button asChild className={HH_BTN_PRIMARY}>
								<Link href="/events/series/manage/create">
									创建第一个系列
								</Link>
							</Button>
						</div>
					</div>
				) : (
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
						{seriesList.map((series) => (
							<div
								key={series.id}
								className={cn(
									HH_CARD,
									HH_CARD_INTERACTIVE,
									"flex h-full flex-col gap-2",
								)}
							>
								<div className="flex items-start justify-between gap-2">
									<h2
										className={cn(
											"line-clamp-1 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink",
											HH_H3,
										)}
									>
										{series.title}
									</h2>
									<span
										className={
											series.isActive
												? HH_TAG_HOT
												: HH_TAG_MUTED
										}
									>
										{series.isActive ? "公开" : "已归档"}
									</span>
								</div>
								<p className="font-brand text-xs text-hh-muted">
									/{series.slug}
								</p>

								{series.description ? (
									<p className="line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
										{series.description}
									</p>
								) : (
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										暂无简介
									</p>
								)}

								{/* 统计（§10.7 行尾 meta） */}
								<div className="flex items-center gap-4 text-[13px] text-hh-muted tabular-nums">
									<span>
										活动 {series._count?.events ?? 0}
									</span>
									<span>
										订阅 {series._count?.subscriptions ?? 0}
									</span>
								</div>

								{/* 行内动作（§10.7：ghost sm；危险动作为 ghost + orange-d） */}
								<div className="mt-auto flex flex-wrap gap-2 border-t border-hh-line pt-3">
									<Button
										size="sm"
										variant="outline"
										asChild
										className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									>
										<Link
											href={`/events/series/manage/${series.id}/edit`}
										>
											编辑
										</Link>
									</Button>
									<Button
										size="sm"
										variant="outline"
										asChild
										className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									>
										<Link
											href={`/events/series/${series.slug}`}
											target="_blank"
										>
											查看页面
										</Link>
									</Button>
									{series.isActive ? (
										<Button
											size="sm"
											variant="outline"
											disabled={archivingId === series.id}
											onClick={() =>
												handleArchive(series.id)
											}
											className={cn(
												HH_BTN_DANGER,
												HH_BTN_SM,
											)}
										>
											{archivingId === series.id
												? "归档中..."
												: "归档"}
										</Button>
									) : null}
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
