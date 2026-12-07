"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_CARD,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";
import { useUserEventsQuery } from "@community/lib-client/api/api-hooks";
import { queryKeys } from "@community/lib-shared/query-keys";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { CalendarIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

interface DraftEvent {
	id: string;
	shortId?: string | null;
	title: string;
	status: string;
	updatedAt?: string | Date | null;
	startTime?: string | Date | null;
}

const formatDateTime = (value?: string | Date | null) => {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "-";
	return date.toLocaleString("zh-CN", {
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
};

export function DraftsClient() {
	const queryClient = useQueryClient();
	const { data: events = [], isLoading } = useUserEventsQuery();
	const drafts = (events as DraftEvent[]).filter(
		(event) => event.status === "DRAFT",
	);

	const [publishingId, setPublishingId] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<DraftEvent | null>(null);
	const [deleting, setDeleting] = useState(false);

	const refresh = () => {
		queryClient.invalidateQueries({
			queryKey: queryKeys.user.events(),
		});
	};

	const handlePublish = async (draft: DraftEvent) => {
		setPublishingId(draft.id);
		try {
			const response = await fetch(`/api/events/${draft.id}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status: "PUBLISHED" }),
			});
			if (response.ok) {
				toast.success("活动发布成功！");
				refresh();
			} else {
				// 发布校验错误回显：缺失字段/内容审核等 400 细节透出
				const payload = await response.json().catch(() => ({}) as any);
				const detailMessages = Array.isArray(payload?.details)
					? payload.details
							.map(
								(item: any) =>
									item?.message || String(item ?? ""),
							)
							.filter(Boolean)
					: [];
				const reason =
					payload?.error ||
					(detailMessages[0] as string | undefined) ||
					"发布失败，请检查草稿完整性";
				toast.error(
					detailMessages.length > 0
						? `${reason}：${detailMessages.join("；")}`
						: reason,
				);
			}
		} catch (error) {
			console.error("Publish draft failed:", error);
			toast.error("网络连接失败，请稍后重试");
		} finally {
			setPublishingId(null);
		}
	};

	const handleDelete = async () => {
		if (!deleteTarget) return;
		setDeleting(true);
		try {
			const response = await fetch(`/api/events/${deleteTarget.id}`, {
				method: "DELETE",
			});
			if (response.ok) {
				toast.success("草稿已删除");
				setDeleteTarget(null);
				refresh();
			} else {
				const payload = await response.json().catch(() => ({}) as any);
				toast.error(payload?.error || "删除失败，请稍后重试");
			}
		} catch (error) {
			console.error("Delete draft failed:", error);
			toast.error("网络连接失败，请稍后重试");
		} finally {
			setDeleting(false);
		}
	};

	return (
		<div className={HH_PAGE_SHELL}>
			<h1 className={HH_PAGE_TITLE}>草稿箱</h1>
			<p className={HH_PAGE_SUB}>
				保存草稿的活动会落在这里，可随时继续编辑、发布或删除。
			</p>

			{isLoading ? (
				<div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
					{[0, 1].map((i) => (
						<div
							key={i}
							className="h-[92px] animate-pulse rounded-[24px] bg-hh-fill"
						/>
					))}
				</div>
			) : drafts.length === 0 ? (
				<div
					className={cn(
						HH_CARD,
						"mt-6 flex flex-col items-center border-dashed py-12 text-center",
					)}
				>
					<CalendarIcon className="h-8 w-8 text-hh-muted" />
					<p className="mt-3 text-sm font-medium text-hh-ink">
						还没有草稿
					</p>
					<p className="mt-1 text-xs leading-[1.6] text-hh-muted">
						创建活动时选择「保存草稿」，草稿会出现在这里
					</p>
					<Link href="/events/create" className="mt-4">
						<Button className={HH_BTN_PRIMARY}>
							<PlusIcon className="mr-1 h-4 w-4" />
							去创建活动
						</Button>
					</Link>
				</div>
			) : (
				<div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
					{drafts.map((draft) => (
						<div
							key={draft.id}
							className={cn(HH_CARD, "flex flex-col gap-3")}
						>
							<div className="flex items-start justify-between gap-3">
								<div className="min-w-0">
									<p className="truncate text-[15px] leading-[1.5] font-semibold text-hh-ink">
										{draft.title || "未命名草稿"}
									</p>
									<p className="mt-1 text-xs leading-[1.6] text-hh-muted">
										更新于 {formatDateTime(draft.updatedAt)}
									</p>
								</div>
								<span className={cn(HH_TAG_MUTED, "shrink-0")}>
									草稿
								</span>
							</div>
							<div className="flex items-center gap-2">
								<Link
									href={`/events/${draft.shortId || draft.id}/edit`}
								>
									<Button
										variant="outline"
										className={HH_BTN_GHOST}
									>
										继续编辑
									</Button>
								</Link>
								<Button
									className={HH_BTN_PRIMARY}
									disabled={publishingId === draft.id}
									onClick={() => handlePublish(draft)}
								>
									{publishingId === draft.id
										? "发布中..."
										: "发布"}
								</Button>
								<Button
									variant="ghost"
									className="text-hh-muted"
									onClick={() => setDeleteTarget(draft)}
								>
									删除
								</Button>
							</div>
						</div>
					))}
				</div>
			)}

			<Dialog
				open={deleteTarget !== null}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
			>
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
					<DialogHeader>
						<DialogTitle className="text-base font-bold text-hh-ink">
							确认删除草稿
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							您确定要删除草稿「
							{deleteTarget?.title || "未命名草稿"}
							」吗？此操作无法撤销。
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="outline"
							className={HH_BTN_GHOST}
							onClick={() => setDeleteTarget(null)}
						>
							取消
						</Button>
						<Button
							className={HH_BTN_PRIMARY}
							disabled={deleting}
							onClick={handleDelete}
						>
							{deleting ? "删除中..." : "确认删除"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
