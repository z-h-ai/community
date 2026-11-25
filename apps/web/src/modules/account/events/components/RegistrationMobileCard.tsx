"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { getProjectStageLabel } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Dialog, DialogTrigger } from "@community/ui/ui/dialog";
import {
	BanknotesIcon,
	CheckCircleIcon,
	ClockIcon,
	ExclamationTriangleIcon,
	XCircleIcon,
} from "@heroicons/react/24/outline";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { EventRegistration } from "./RegistrationDetailsDialog";
import { RegistrationDetailsDialog } from "./RegistrationDetailsDialog";

const currencyFormatter = new Intl.NumberFormat("zh-CN", {
	style: "currency",
	currency: "CNY",
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
});

const registrationDateFormat = "yyyy-MM-dd HH:mm";

interface RegistrationMobileCardProps {
	registration: EventRegistration;
	requireProjectSubmission?: boolean;
	/** 名额已满（候补晋升按钮置灰，DEF-EVENTS-003） */
	capacityFull?: boolean;
	eventQuestions?: Array<{
		id: string;
		question: string;
		type: string;
		required: boolean;
		options?: string[];
	}>;
	onUpdateStatus: (userId: string, status: string) => void;
	onCancelRegistration: (userId: string, reason: string) => void;
	allRegistrations?: EventRegistration[];
	currentIndex?: number | null;
	onNavigate?: (direction: "prev" | "next") => void;
	setCurrentIndex?: (index: number | null) => void;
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

export function RegistrationMobileCard({
	registration,
	requireProjectSubmission,
	capacityFull = false,
	eventQuestions,
	onUpdateStatus,
	onCancelRegistration,
	allRegistrations,
	currentIndex = null,
	onNavigate,
	setCurrentIndex,
}: RegistrationMobileCardProps) {
	const t = useTranslations("events.manage");
	const statusLabels: Record<string, string> = {
		PENDING_PAYMENT: t("registrations.filter.pendingPayment"),
		PENDING: t("registrations.filter.pending"),
		APPROVED: t("registrations.filter.confirmed"),
		WAITLISTED: t("registrations.filter.waitlisted"),
		REJECTED: t("registrations.filter.rejected"),
		CANCELLED: t("registrations.filter.cancelled"),
	};
	const statusInfo =
		registrationStatusColors[registration.status] ||
		registrationStatusColors.PENDING;
	const StatusIcon = statusInfo.icon;

	return (
		<div className={cn(HH_CARD, "p-4")}>
			<div className="flex items-start gap-3">
				<UserAvatar
					name={registration.user.name}
					avatarUrl={registration.user.image}
					userId={registration.user.id}
					className="w-10 h-10"
				/>
				<div className="flex-1 min-w-0">
					<div className="flex items-start justify-between">
						<div className="flex-1 min-w-0">
							<Link
								href={`/u/${registration.user.username || registration.user.id}`}
								className="text-[15px] font-semibold text-hh-ink hover:text-hh-orange-d hover:underline block truncate"
							>
								{registration.user.name}
							</Link>
							<p className="text-[13px] leading-[1.6] text-hh-muted truncate">
								{registration.user.email}
							</p>
						</div>
						<Badge
							variant="outline"
							className={cn(
								hhStatusTagClass(registration.status),
								"ml-2 flex-shrink-0",
							)}
						>
							<StatusIcon className="w-3 h-3" />
							<span className="text-xs">
								{statusLabels[registration.status] ||
									registration.status}
							</span>
						</Badge>
					</div>

					<div className="mt-2 space-y-1">
						{registration.ticketType && (
							<div className="text-sm">
								<span className="text-[13px] leading-[1.6] text-hh-muted">
									票种：
								</span>
								<span className="font-semibold text-hh-ink">
									{registration.ticketType.name}
								</span>
								{typeof registration.ticketType.price ===
									"number" && (
									<span className="text-[13px] leading-[1.6] text-hh-muted ml-1">
										{currencyFormatter.format(
											registration.ticketType.price,
										)}
									</span>
								)}
							</div>
						)}

						{requireProjectSubmission && (
							<div className="text-sm">
								<span className="text-[13px] leading-[1.6] text-hh-muted">
									关联作品：
								</span>
								{registration.projectSubmission ? (
									<div className="flex items-center gap-2 mt-1">
										{registration.projectSubmission.project
											.screenshots?.[0] ? (
											<img
												src={
													registration
														.projectSubmission
														.project.screenshots[0]
												}
												alt={
													registration
														.projectSubmission
														.project.title
												}
												className="w-6 h-6 rounded object-cover flex-shrink-0"
											/>
										) : (
											<div className="w-6 h-6 rounded-[12px] bg-hh-fill flex items-center justify-center flex-shrink-0">
												<span className="text-hh-muted text-xs">
													📁
												</span>
											</div>
										)}
										<div className="flex-1 min-w-0">
											<Link
												href={`/projects/${registration.projectSubmission.project.shortId || registration.projectSubmission.project.id}`}
												className="font-semibold text-hh-ink hover:text-hh-orange-d text-sm truncate block"
											>
												{
													registration
														.projectSubmission
														.project.title
												}
											</Link>
											{registration.projectSubmission
												.project.stage && (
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
							</div>
						)}

						<div className="text-[13px] leading-[1.6] text-hh-muted">
							注册时间：
							{format(
								new Date(registration.registeredAt),
								registrationDateFormat,
							)}
						</div>
					</div>

					<div className="flex gap-1 mt-3">
						{/* 查看按钮 - 放在最前面 */}
						<Dialog>
							<DialogTrigger asChild>
								<Button
									size="sm"
									variant="ghost"
									className={cn(
										HH_BTN_GHOST,
										HH_BTN_SM,
										"px-2",
									)}
									onClick={() =>
										setCurrentIndex?.(
											allRegistrations?.findIndex(
												(r) => r.id === registration.id,
											) ?? null,
										)
									}
								>
									{t("registrations.table.view")}
								</Button>
							</DialogTrigger>
							{currentIndex !== null &&
								allRegistrations?.[currentIndex] && (
									<RegistrationDetailsDialog
										registration={
											allRegistrations[currentIndex]
										}
										eventQuestions={eventQuestions}
										onUpdateStatus={onUpdateStatus}
										onCancelRegistration={
											onCancelRegistration
										}
										allRegistrations={allRegistrations}
										currentIndex={currentIndex}
										onNavigate={onNavigate}
										setCurrentIndex={setCurrentIndex}
									/>
								)}
						</Dialog>

						{/* 审核按钮 */}
						{registration.status === "PENDING" && (
							<>
								<Button
									size="sm"
									variant="outline"
									className={cn(
										HH_BTN_GHOST,
										HH_BTN_SM,
										"flex-1",
									)}
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"APPROVED",
										)
									}
								>
									批准
								</Button>
								<Button
									size="sm"
									variant="outline"
									className="flex-1 text-xs"
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"REJECTED",
										)
									}
								>
									拒绝
								</Button>
							</>
						)}
						{registration.status === "REJECTED" && (
							<Button
								size="sm"
								variant="outline"
								className="flex-1 text-xs"
								onClick={() =>
									onUpdateStatus(
										registration.user.id,
										"APPROVED",
									)
								}
							>
								撤销拒绝
							</Button>
						)}
						{/* DEF-EVENTS-003（B2）：候补 → 晋升为正式 / 拒绝（容量满时晋升置灰） */}
						{registration.status === "WAITLISTED" && (
							<>
								<Button
									size="sm"
									variant="outline"
									className="flex-1 text-xs"
									disabled={capacityFull}
									title={
										capacityFull
											? "名额已满，无法晋升"
											: undefined
									}
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"APPROVED",
										)
									}
								>
									晋升为正式
								</Button>
								<Button
									size="sm"
									variant="outline"
									className="flex-1 text-xs"
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"REJECTED",
										)
									}
								>
									拒绝
								</Button>
							</>
						)}
						{(registration.status === "APPROVED" ||
							registration.status === "PENDING") && (
							<Button
								size="sm"
								variant="destructive"
								className="text-xs px-2"
								onClick={() => {
									const reason = prompt("请输入取消原因：");
									if (reason?.trim()) {
										onCancelRegistration(
											registration.user.id,
											reason,
										);
									}
								}}
							>
								取消
							</Button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
