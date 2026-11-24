"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_CARD_HEAD,
	HH_DANGER_TEXT,
	HH_H3,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { getProjectStageLabel } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Dialog, DialogTrigger } from "@community/ui/ui/dialog";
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
import {
	BanknotesIcon,
	CheckCircleIcon,
	ClockIcon,
	ArrowDownTrayIcon as DownloadIcon,
	ExclamationTriangleIcon,
	UsersIcon,
	XCircleIcon,
} from "@heroicons/react/24/outline";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import type { EventRegistration } from "./RegistrationDetailsDialog";
import { RegistrationDetailsDialog } from "./RegistrationDetailsDialog";
import { RegistrationMobileCard } from "./RegistrationMobileCard";

const currencyFormatter = new Intl.NumberFormat("zh-CN", {
	style: "currency",
	currency: "CNY",
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
});

const registrationDateFormat = "yyyy-MM-dd HH:mm";

interface EventRegistrationsTabProps {
	registrations: EventRegistration[];
	loading: boolean;
	statusFilter: string;
	requireProjectSubmission?: boolean;
	/** 名额上限；缺省 = 不限席（晋升按钮不置灰） */
	maxAttendees?: number;
	/** 当前占位名额（APPROVED + PENDING 计数，与报名端容量口径一致） */
	occupyingCount?: number;
	eventQuestions?: Array<{
		id: string;
		question: string;
		type: string;
		required: boolean;
		options?: string[];
	}>;
	onStatusFilterChange: (status: string) => void;
	onUpdateRegistrationStatus: (userId: string, status: string) => void;
	onCancelRegistration: (userId: string, reason: string) => void;
	onExportRegistrations: () => void;
}

// 仅保留图标；颜色统一走 hhStatusTagClass（花火三色标签，值表 §10.5）
const registrationStatusColors: Record<string, { icon: any }> = {
	APPROVED: { icon: CheckCircleIcon },
	PENDING_PAYMENT: { icon: BanknotesIcon },
	PENDING: { icon: ClockIcon },
	WAITLISTED: { icon: ExclamationTriangleIcon },
	REJECTED: { icon: XCircleIcon },
	CANCELLED: { icon: XCircleIcon },
};

export function EventRegistrationsTab({
	registrations,
	loading,
	statusFilter,
	requireProjectSubmission,
	maxAttendees,
	occupyingCount = 0,
	eventQuestions,
	onStatusFilterChange,
	onUpdateRegistrationStatus,
	onCancelRegistration,
	onExportRegistrations,
}: EventRegistrationsTabProps) {
	const t = useTranslations("events.manage");
	const safeRegistrations = registrations || [];
	const [selectedRegistrationIndex, setSelectedRegistrationIndex] = useState<
		number | null
	>(null);
	const statusLabels: Record<string, string> = {
		PENDING_PAYMENT: t("registrations.filter.pendingPayment"),
		PENDING: t("registrations.filter.pending"),
		APPROVED: t("registrations.filter.confirmed"),
		WAITLISTED: t("registrations.filter.waitlisted"),
		REJECTED: t("registrations.filter.rejected"),
		CANCELLED: t("registrations.filter.cancelled"),
	};
	// DEF-EVENTS-003（B2）：容量满时「晋升为正式」置灰（与后端容量硬闸同口径）
	const isCapacityFull =
		typeof maxAttendees === "number" && occupyingCount >= maxAttendees;

	const handleNavigate = (direction: "prev" | "next") => {
		if (selectedRegistrationIndex === null) return;

		const newIndex =
			direction === "prev"
				? selectedRegistrationIndex - 1
				: selectedRegistrationIndex + 1;

		if (newIndex >= 0 && newIndex < safeRegistrations.length) {
			setSelectedRegistrationIndex(newIndex);
		}
	};

	const handleUpdateStatus = (userId: string, status: string) => {
		onUpdateRegistrationStatus(userId, status);
		// 通过报名后自动跳转到下一个
		if (
			status === "APPROVED" &&
			selectedRegistrationIndex !== null &&
			selectedRegistrationIndex < safeRegistrations.length - 1
		) {
			setSelectedRegistrationIndex(selectedRegistrationIndex + 1);
		}
	};

	return (
		<Card className="rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh">
			<CardHeader className={cn(HH_CARD_HEAD, "pb-4")}>
				<div className="flex w-full items-center justify-between gap-4">
					<div>
						<CardTitle className={HH_H3}>
							{t("registrations.title")}
						</CardTitle>
						<CardDescription className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
							{t("registrations.subtitle")}
						</CardDescription>
					</div>
					<div className="flex gap-2">
						<Select
							value={statusFilter}
							onValueChange={onStatusFilterChange}
						>
							<SelectTrigger className="w-32">
								<SelectValue
									placeholder={t(
										"registrations.filter.status",
									)}
								/>
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">
									{t("registrations.filter.all")}
								</SelectItem>
								<SelectItem value="PENDING_PAYMENT">
									{t("registrations.filter.pendingPayment")}
								</SelectItem>
								<SelectItem value="PENDING">
									{t("registrations.filter.pending")}
								</SelectItem>
								<SelectItem value="APPROVED">
									{t("registrations.filter.confirmed")}
								</SelectItem>
								<SelectItem value="WAITLISTED">
									{t("registrations.filter.waitlisted")}
								</SelectItem>
								<SelectItem value="REJECTED">
									{t("registrations.filter.rejected")}
								</SelectItem>
								<SelectItem value="CANCELLED">
									{t("registrations.filter.cancelled")}
								</SelectItem>
							</SelectContent>
						</Select>
						<Button
							variant="outline"
							size="sm"
							onClick={onExportRegistrations}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<DownloadIcon className="w-4 h-4 mr-2" />
							{t("registrations.export")}
						</Button>
					</div>
				</div>
			</CardHeader>
			<CardContent className="px-4 py-6 md:px-6">
				{loading ? (
					<div className="space-y-4">
						{[...Array(5)].map((_, i) => (
							<div
								key={i}
								className="flex items-center space-x-4"
							>
								<Skeleton className="h-8 w-8 rounded-full bg-hh-fill" />
								<div className="space-y-2 flex-1">
									<Skeleton className="h-4 w-1/3 rounded-full bg-hh-fill" />
									<Skeleton className="h-3 w-1/2 rounded-full bg-hh-fill" />
								</div>
								<Skeleton className="h-6 w-20 rounded-[14px] bg-hh-fill" />
							</div>
						))}
					</div>
				) : safeRegistrations.length === 0 ? (
					<div className={cn(HH_CARD_DASHED, "py-8")}>
						<UsersIcon className="mx-auto mb-4 h-12 w-12 text-hh-muted" />
						<h3 className="mb-2 text-base font-bold text-hh-ink">
							{t("registrations.noRegistrations")}
						</h3>
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							{t("registrations.noRegistrationsDesc")}
						</p>
					</div>
				) : (
					<>
						{/* Desktop Table Layout */}
						<div className="hidden md:block">
							<Table>
								<TableHeader>
									<TableRow className="border-b border-hh-line hover:bg-transparent">
										<TableHead className="text-xs font-semibold text-hh-muted">
											{t(
												"registrations.table.participant",
											)}
										</TableHead>
										{requireProjectSubmission && (
											<TableHead className="text-xs font-semibold text-hh-muted">
												关联作品
											</TableHead>
										)}
										<TableHead className="text-xs font-semibold text-hh-muted">
											{t(
												"registrations.table.ticketType",
											)}
										</TableHead>
										<TableHead className="text-xs font-semibold text-hh-muted">
											{t("registrations.table.status")}
										</TableHead>
										<TableHead className="text-xs font-semibold text-hh-muted">
											{t(
												"registrations.table.registered",
											)}
										</TableHead>
										<TableHead className="text-xs font-semibold text-hh-muted">
											{t("registrations.table.actions")}
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{safeRegistrations.map((registration) => {
										const statusInfo =
											registrationStatusColors[
												registration.status
											] ||
											registrationStatusColors.PENDING;
										const StatusIcon = statusInfo.icon;

										return (
											<TableRow
												key={registration.id}
												className="border-b border-hh-line"
											>
												<TableCell>
													<div className="flex items-center gap-3">
														<UserAvatar
															name={
																registration
																	.user.name
															}
															avatarUrl={
																registration
																	.user.image
															}
															className="w-8 h-8"
															userId={
																registration
																	.user.id
															}
														/>
														<div>
															<Link
																href={`/u/${registration.user.username || registration.user.id}`}
																className="text-[15px] font-semibold text-hh-ink hover:text-hh-orange-d hover:underline"
															>
																{
																	registration
																		.user
																		.name
																}
															</Link>
															<p className="text-[13px] leading-[1.6] text-hh-muted">
																{
																	registration
																		.user
																		.email
																}
															</p>
														</div>
													</div>
												</TableCell>
												{requireProjectSubmission && (
													<TableCell>
														{registration.projectSubmission ? (
															<div className="flex items-start gap-2">
																{registration
																	.projectSubmission
																	.project
																	.screenshots?.[0] ? (
																	<img
																		src={
																			registration
																				.projectSubmission
																				.project
																				.screenshots[0]
																		}
																		alt={
																			registration
																				.projectSubmission
																				.project
																				.title
																		}
																		className="w-8 h-8 rounded object-cover flex-shrink-0"
																	/>
																) : (
																	<div className="w-8 h-8 rounded-[12px] bg-hh-fill flex items-center justify-center flex-shrink-0">
																		<span className="text-hh-muted text-xs">
																			📁
																		</span>
																	</div>
																)}
																<div className="flex-1 min-w-0">
																	<Link
																		href={`/projects/${registration.projectSubmission.project.shortId || registration.projectSubmission.project.id}`}
																		className="text-sm font-semibold text-hh-ink hover:text-hh-orange-d truncate block"
																	>
																		{
																			registration
																				.projectSubmission
																				.project
																				.title
																		}
																	</Link>
																	{registration
																		.projectSubmission
																		.project
																		.stage && (
																		<div className="text-[13px] leading-[1.6] text-hh-muted truncate">
																			{getProjectStageLabel(
																				registration
																					.projectSubmission
																					.project
																					.stage as any,
																				t,
																			)}
																		</div>
																	)}
																</div>
															</div>
														) : (
															<span className="text-[13px] leading-[1.6] text-hh-muted">
																无关联作品
															</span>
														)}
													</TableCell>
												)}
												<TableCell>
													{registration.ticketType ? (
														<div className="flex flex-col">
															<span className="text-[15px] font-semibold text-hh-ink">
																{
																	registration
																		.ticketType
																		.name
																}
															</span>
															{typeof registration
																.ticketType
																.price ===
																"number" && (
																<span className="text-[13px] leading-[1.6] text-hh-muted">
																	{currencyFormatter.format(
																		registration
																			.ticketType
																			.price,
																	)}
																</span>
															)}
														</div>
													) : (
														<span className="text-[13px] leading-[1.6] text-hh-muted">
															{t(
																"registrations.table.noTicketType",
															)}
														</span>
													)}
												</TableCell>
												<TableCell>
													<Badge
														variant="outline"
														className={cn(
															hhStatusTagClass(
																registration.status,
															),
															"flex items-center gap-1 w-fit",
														)}
													>
														<StatusIcon className="w-3 h-3" />
														{statusLabels[
															registration.status
														] ||
															registration.status}
													</Badge>
												</TableCell>
												<TableCell>
													{format(
														new Date(
															registration.registeredAt,
														),
														registrationDateFormat,
													)}
												</TableCell>
												<TableCell>
													<div className="flex gap-1">
														{/* 查看按钮 - 放在最前面 */}
														<Dialog>
															<DialogTrigger
																asChild
															>
																<Button
																	size="sm"
																	variant="ghost"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																	onClick={() =>
																		setSelectedRegistrationIndex(
																			safeRegistrations.findIndex(
																				(
																					r,
																				) =>
																					r.id ===
																					registration.id,
																			),
																		)
																	}
																>
																	{t(
																		"registrations.table.view",
																	)}
																</Button>
															</DialogTrigger>
															{selectedRegistrationIndex !==
																null &&
																safeRegistrations[
																	selectedRegistrationIndex
																] && (
																	<RegistrationDetailsDialog
																		registration={
																			safeRegistrations[
																				selectedRegistrationIndex
																			]
																		}
																		eventQuestions={
																			eventQuestions
																		}
																		capacityFull={
																			isCapacityFull
																		}
																		onUpdateStatus={
																			handleUpdateStatus
																		}
																		onCancelRegistration={
																			onCancelRegistration
																		}
																		allRegistrations={
																			safeRegistrations
																		}
																		currentIndex={
																			selectedRegistrationIndex
																		}
																		onNavigate={
																			handleNavigate
																		}
																		setCurrentIndex={
																			setSelectedRegistrationIndex
																		}
																	/>
																)}
														</Dialog>

														{/* 审核按钮 */}
														{registration.status ===
															"PENDING" && (
															<>
																<Button
																	size="sm"
																	variant="outline"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																	onClick={() =>
																		onUpdateRegistrationStatus(
																			registration
																				.user
																				.id,
																			"APPROVED",
																		)
																	}
																>
																	{t(
																		"registrations.table.approve",
																	)}
																</Button>
																<Button
																	size="sm"
																	variant="outline"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																	onClick={() =>
																		onUpdateRegistrationStatus(
																			registration
																				.user
																				.id,
																			"REJECTED",
																		)
																	}
																>
																	{t(
																		"registrations.table.reject",
																	)}
																</Button>
															</>
														)}
														{registration.status ===
															"REJECTED" && (
															<Button
																size="sm"
																variant="outline"
																className={cn(
																	HH_BTN_GHOST,
																	HH_BTN_SM,
																)}
																onClick={() =>
																	onUpdateRegistrationStatus(
																		registration
																			.user
																			.id,
																		"APPROVED",
																	)
																}
															>
																{t(
																	"registrations.table.undoReject",
																)}
															</Button>
														)}
														{/* DEF-EVENTS-003（B2）：候补 → 晋升为正式 / 拒绝（容量满时晋升置灰） */}
														{registration.status ===
															"WAITLISTED" && (
															<>
																<Button
																	size="sm"
																	variant="outline"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																	disabled={
																		isCapacityFull
																	}
																	title={
																		isCapacityFull
																			? "名额已满，无法晋升"
																			: undefined
																	}
																	onClick={() =>
																		onUpdateRegistrationStatus(
																			registration
																				.user
																				.id,
																			"APPROVED",
																		)
																	}
																>
																	{t(
																		"registrations.table.promote",
																	)}
																</Button>
																<Button
																	size="sm"
																	variant="outline"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																	onClick={() =>
																		onUpdateRegistrationStatus(
																			registration
																				.user
																				.id,
																			"REJECTED",
																		)
																	}
																>
																	{t(
																		"registrations.table.reject",
																	)}
																</Button>
															</>
														)}
														{(registration.status ===
															"APPROVED" ||
															registration.status ===
																"PENDING") && (
															<Button
																size="sm"
																variant="destructive"
																className={cn(
																	HH_BTN_GHOST,
																	HH_DANGER_TEXT,
																	HH_BTN_SM,
																)}
																onClick={() => {
																	const reason =
																		prompt(
																			"请输入取消原因：",
																		);
																	if (
																		reason?.trim()
																	) {
																		onCancelRegistration(
																			registration
																				.user
																				.id,
																			reason,
																		);
																	}
																}}
															>
																取消
															</Button>
														)}
													</div>
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</div>

						{/* Mobile Card Layout */}
						<div className="md:hidden space-y-4">
							{safeRegistrations.map((registration) => (
								<RegistrationMobileCard
									key={registration.id}
									registration={registration}
									requireProjectSubmission={
										requireProjectSubmission
									}
									eventQuestions={eventQuestions}
									capacityFull={isCapacityFull}
									onUpdateStatus={handleUpdateStatus}
									onCancelRegistration={onCancelRegistration}
									allRegistrations={safeRegistrations}
									currentIndex={selectedRegistrationIndex}
									onNavigate={handleNavigate}
									setCurrentIndex={
										setSelectedRegistrationIndex
									}
								/>
							))}
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
