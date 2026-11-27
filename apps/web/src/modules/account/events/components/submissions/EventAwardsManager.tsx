"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_H3,
} from "@/modules/account/events/components/huahuo-events";

import { Award, Link2, RefreshCw, Trophy } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useEventSubmissions } from "@/features/event-submissions/hooks";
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
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Textarea } from "@community/ui/ui/textarea";

/**
 * DEF-EVENTS-018（B3）· 颁奖管理——证书域四端点的前端接通面。
 *
 * 此前证书域批量颁奖（POST /api/events/:eventId/awards/batch）、活动获奖
 * 记录（GET /api/events/:eventId/awards）、证书 URL 回填（PATCH
 * /api/certificates/:id/url）全部零前端入口，证书能力整体闲置；个人侧
 * 「我的证书」（GET /api/user/certificates）见 /me/certificates。
 *
 * 挂载点：活动管理台「作品管理」Tab 尾部（作品域颁奖语义，作品禁用时
 * 整块不渲染）。权限沿用端点侧 canManageEventAwards（组织者/组织
 * owner|admin/平台管理员），管理台入口本身已有 canManageEvent 门槛。
 */

interface AwardCatalogItem {
	id: string;
	name: string;
	description: string;
	category: string;
	level: string;
	iconUrl?: string | null;
	color?: string | null;
	cpReward?: number;
}

interface EventAwardRecord {
	id: string;
	projectId: string;
	awardId: string;
	submissionId?: string | null;
	reason?: string | null;
	score?: number | null;
	certificateUrl?: string | null;
	certificateGenerated?: boolean;
	awardedAt: string;
	project: {
		id: string;
		title: string;
		user?: { id: string; name?: string | null; username?: string | null };
	};
	award: { id: string; name: string; level: string; category?: string };
}

const LEVEL_LABELS: Record<string, string> = {
	FIRST: "一等奖",
	SECOND: "二等奖",
	THIRD: "三等奖",
	EXCELLENCE: "优秀奖",
	PARTICIPATION: "参与奖",
	SPECIAL: "特别奖",
};

const STATUS_TAGS: Record<string, string> = {
	APPROVED: "bg-hh-fill text-hh-ink",
	AWARDED: "bg-hh-orange-soft text-hh-orange-d",
};

export function EventAwardsManager({ eventId }: { eventId: string }) {
	const {
		data,
		isLoading: submissionsLoading,
		refetch: refetchSubmissions,
	} = useEventSubmissions(eventId, { includeVotes: false });
	const submissions = useMemo(
		() =>
			(data?.submissions ?? []).filter(
				(submission) =>
					submission.status === "APPROVED" ||
					submission.status === "AWARDED",
			),
		[data],
	);

	const [records, setRecords] = useState<EventAwardRecord[]>([]);
	const [recordsLoading, setRecordsLoading] = useState(true);
	const [catalog, setCatalog] = useState<AwardCatalogItem[]>([]);
	const [catalogLoading, setCatalogLoading] = useState(true);

	const fetchRecords = useCallback(async () => {
		try {
			const response = await fetch(`/api/events/${eventId}/awards`);
			if (response.ok) {
				const payload = await response.json();
				setRecords(payload?.data ?? []);
			}
		} catch (error) {
			console.error("Failed to fetch event awards:", error);
		} finally {
			setRecordsLoading(false);
		}
	}, [eventId]);

	const fetchCatalog = useCallback(async () => {
		try {
			const response = await fetch("/api/awards");
			if (response.ok) {
				const payload = await response.json();
				setCatalog(payload?.data ?? []);
			}
		} catch (error) {
			console.error("Failed to fetch awards catalog:", error);
		} finally {
			setCatalogLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchRecords();
		fetchCatalog();
	}, [fetchRecords, fetchCatalog]);

	// 批量颁奖表单
	const [isBatchOpen, setIsBatchOpen] = useState(false);
	const [selectedAwardId, setSelectedAwardId] = useState<string>("");
	const [selectedSubmissionIds, setSelectedSubmissionIds] = useState<
		string[]
	>([]);
	const [batchReason, setBatchReason] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	// 证书链接回填
	const [recordToLink, setRecordToLink] = useState<EventAwardRecord | null>(
		null,
	);
	const [certificateUrlInput, setCertificateUrlInput] = useState("");
	const [isSavingLink, setIsSavingLink] = useState(false);

	const selectedSubmissions = useMemo(
		() =>
			submissions.filter((submission) =>
				selectedSubmissionIds.includes(submission.id),
			),
		[submissions, selectedSubmissionIds],
	);

	const toggleSubmission = (submissionId: string) => {
		setSelectedSubmissionIds((current) =>
			current.includes(submissionId)
				? current.filter((id) => id !== submissionId)
				: [...current, submissionId],
		);
	};

	const handleOpenBatch = () => {
		setSelectedAwardId("");
		setSelectedSubmissionIds([]);
		setBatchReason("");
		setIsBatchOpen(true);
	};

	const handleBatchSubmit = async () => {
		if (!selectedAwardId) {
			toast.error("请选择奖项");
			return;
		}
		if (selectedSubmissionIds.length === 0) {
			toast.error("请选择要颁奖的作品");
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await fetch(
				`/api/events/${eventId}/awards/batch`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						eventId,
						awards: selectedSubmissions.map((submission) => ({
							projectId: submission.projectId,
							awardId: selectedAwardId,
							submissionId: submission.submissionId,
							...(batchReason.trim()
								? { reason: batchReason.trim() }
								: {}),
						})),
					}),
				},
			);

			if (!response.ok) {
				const payload = await response
					.json()
					.catch(() => ({}) as { error?: string });
				throw new Error(payload.error || "批量颁奖失败");
			}

			const payload = await response.json();
			const awardedCount = Array.isArray(payload?.data)
				? payload.data.length
				: selectedSubmissionIds.length;
			toast.success(`批量颁奖完成（${awardedCount} 条记录）`);
			setIsBatchOpen(false);
			await Promise.all([fetchRecords(), refetchSubmissions()]);
		} catch (error) {
			console.error(error);
			toast.error(
				error instanceof Error ? error.message : "批量颁奖失败",
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleOpenLinkEditor = (record: EventAwardRecord) => {
		setRecordToLink(record);
		setCertificateUrlInput(record.certificateUrl ?? "");
	};

	const handleSaveLink = async () => {
		if (!recordToLink) return;
		const trimmed = certificateUrlInput.trim();
		try {
			new URL(trimmed);
		} catch {
			toast.error("请输入合法的证书链接（完整 URL）");
			return;
		}

		setIsSavingLink(true);
		try {
			const response = await fetch(
				`/api/certificates/${recordToLink.id}/url`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ certificateUrl: trimmed }),
				},
			);
			if (!response.ok) {
				const payload = await response
					.json()
					.catch(() => ({}) as { error?: string });
				throw new Error(payload.error || "证书链接保存失败");
			}
			toast.success("证书链接已保存");
			setRecordToLink(null);
			await fetchRecords();
		} catch (error) {
			console.error(error);
			toast.error(
				error instanceof Error ? error.message : "证书链接保存失败",
			);
		} finally {
			setIsSavingLink(false);
		}
	};

	return (
		<div className={cn(HH_CARD_FLUSH, "mt-4")}>
			<div
				className={cn(
					HH_CARD_HEAD,
					"flex items-center justify-between",
				)}
			>
				<div>
					<h3 className={HH_H3}>
						<Trophy className="mr-1.5 inline h-4 w-4 text-hh-primary" />
						颁奖管理
					</h3>
					<p className="mt-1 text-[13px] text-hh-muted">
						为作品颁发奖项并回填证书链接；获奖记录同步至获奖者
						「我的证书」
					</p>
				</div>
				<div className="flex items-center gap-2">
					<Button
						variant="ghost"
						size="sm"
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						onClick={() => {
							setRecordsLoading(true);
							fetchRecords();
						}}
						aria-label="刷新获奖记录"
					>
						<RefreshCw className="h-3.5 w-3.5" />
					</Button>
					<Button
						size="sm"
						className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
						onClick={handleOpenBatch}
						disabled={catalogLoading || submissionsLoading}
					>
						<Award className="mr-1 h-3.5 w-3.5" />
						批量颁奖
					</Button>
				</div>
			</div>

			<div className={HH_CARD_BODY}>
				{recordsLoading ? (
					<div className="space-y-2">
						<Skeleton className="h-10 w-full" />
						<Skeleton className="h-10 w-full" />
					</div>
				) : records.length === 0 ? (
					<p className="py-6 text-center text-sm text-hh-muted">
						暂无获奖记录，点击「批量颁奖」为作品颁发奖项
					</p>
				) : (
					<div className="overflow-x-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>奖项</TableHead>
									<TableHead>作品</TableHead>
									<TableHead>获奖人</TableHead>
									<TableHead>分数</TableHead>
									<TableHead>证书</TableHead>
									<TableHead className="text-right">
										操作
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{records.map((record) => (
									<TableRow key={record.id}>
										<TableCell className="font-medium text-hh-ink">
											{record.award?.name ??
												record.awardId}
											<span className="ml-1.5 text-xs text-hh-muted">
												{LEVEL_LABELS[
													record.award?.level
												] ?? record.award?.level}
											</span>
										</TableCell>
										<TableCell className="max-w-[220px] truncate text-hh-ink">
											{record.project?.title ??
												record.projectId}
										</TableCell>
										<TableCell className="text-hh-muted">
											{record.project?.user?.name ?? "—"}
										</TableCell>
										<TableCell className="text-hh-muted">
											{record.score ?? "—"}
										</TableCell>
										<TableCell>
											{record.certificateUrl ? (
												<a
													href={record.certificateUrl}
													target="_blank"
													rel="noreferrer"
													className="inline-flex items-center gap-1 text-xs font-semibold text-hh-orange-d hover:underline"
												>
													<Link2 className="h-3 w-3" />
													查看
												</a>
											) : (
												<span className="text-xs text-hh-muted">
													未回填
												</span>
											)}
										</TableCell>
										<TableCell className="text-right">
											<Button
												variant="ghost"
												size="sm"
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
												onClick={() =>
													handleOpenLinkEditor(record)
												}
											>
												回填证书链接
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			<Dialog open={isBatchOpen} onOpenChange={setIsBatchOpen}>
				{/* MODAL-FIT-R1：批量颁奖（奖项+作品列表）表单/列表 2xl 档；box flex-col + 正文滚动保 footer 常驻 */}
				<DialogContent className="flex max-h-[85vh] flex-col rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-2xl lg:max-h-[88vh]">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							批量颁奖
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							选择奖项与作品，同一作品同一奖项重复颁发会自动跳过
						</DialogDescription>
					</DialogHeader>

					<div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
						<div className="space-y-2">
							<Label htmlFor="award-catalog">奖项</Label>
							<Select
								value={selectedAwardId}
								onValueChange={setSelectedAwardId}
							>
								<SelectTrigger id="award-catalog">
									<SelectValue
										placeholder={
											catalogLoading
												? "奖项加载中..."
												: "选择奖项"
										}
									/>
								</SelectTrigger>
								<SelectContent>
									{catalog.map((item) => (
										<SelectItem
											key={item.id}
											value={item.id}
										>
											{item.name}
											<span className="ml-1.5 text-xs text-hh-muted">
												{LEVEL_LABELS[item.level] ??
													item.level}
											</span>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<Label>可颁奖作品（已通过 / 已获奖）</Label>
								<span className="text-xs text-hh-muted">
									已选 {selectedSubmissionIds.length}
								</span>
							</div>
							{submissionsLoading ? (
								<Skeleton className="h-24 w-full" />
							) : submissions.length === 0 ? (
								<p className="rounded-[16px] bg-hh-fill px-3 py-4 text-center text-xs text-hh-muted">
									暂无可颁奖作品（需审核通过）
								</p>
							) : (
								<div className="max-h-56 space-y-1 overflow-y-auto rounded-[16px] border border-hh-line p-2">
									{submissions.map((submission) => {
										const checked =
											selectedSubmissionIds.includes(
												submission.id,
											);
										return (
											<label
												key={submission.id}
												className="flex cursor-pointer items-center justify-between gap-2 rounded-[12px] px-2 py-1.5 text-sm hover:bg-hh-fill"
											>
												<span className="flex min-w-0 items-center gap-2">
													<input
														type="checkbox"
														checked={checked}
														onChange={() =>
															toggleSubmission(
																submission.id,
															)
														}
														className="h-4 w-4 accent-[var(--brand-main,#d97757)]"
													/>
													<span className="truncate text-hh-ink">
														{submission.name}
													</span>
													<span className="shrink-0 text-xs text-hh-muted">
														{submission.teamLeader
															?.name ?? ""}
													</span>
												</span>
												<span
													className={cn(
														"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
														STATUS_TAGS[
															submission.status
														] ??
															"bg-hh-fill text-hh-muted",
													)}
												>
													{submission.status ===
													"AWARDED"
														? "已获奖"
														: "已通过"}
												</span>
											</label>
										);
									})}
								</div>
							)}
						</div>

						<div className="space-y-2">
							<Label htmlFor="award-reason">
								获奖理由（可选）
							</Label>
							<Textarea
								id="award-reason"
								value={batchReason}
								onChange={(event) =>
									setBatchReason(event.target.value)
								}
								placeholder="写明获奖理由，将随证书展示"
								rows={2}
								disabled={isSubmitting}
							/>
						</div>
					</div>

					<DialogFooter className="mt-2 flex gap-2">
						<Button
							variant="ghost"
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							onClick={() => setIsBatchOpen(false)}
							disabled={isSubmitting}
						>
							取消
						</Button>
						<Button
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
							onClick={handleBatchSubmit}
							disabled={
								isSubmitting ||
								selectedSubmissionIds.length === 0 ||
								!selectedAwardId
							}
						>
							{isSubmitting
								? "颁奖中..."
								: `颁发给 ${selectedSubmissionIds.length} 个作品`}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={!!recordToLink}
				onOpenChange={(open) => {
					if (!open) setRecordToLink(null);
				}}
			>
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							回填证书链接
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{recordToLink?.project?.title} ·{" "}
							{recordToLink?.award?.name}
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-2">
						<Label htmlFor="certificate-url">证书 URL</Label>
						<Input
							id="certificate-url"
							value={certificateUrlInput}
							onChange={(event) =>
								setCertificateUrlInput(event.target.value)
							}
							placeholder="https://..."
							disabled={isSavingLink}
						/>
						<p className="text-xs text-hh-muted">
							仅颁发者本人或平台管理员可回填
						</p>
					</div>
					<DialogFooter className="mt-2 flex gap-2">
						<Button
							variant="ghost"
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							onClick={() => setRecordToLink(null)}
							disabled={isSavingLink}
						>
							取消
						</Button>
						<Button
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
							onClick={handleSaveLink}
							disabled={isSavingLink}
						>
							{isSavingLink ? "保存中..." : "保存"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
