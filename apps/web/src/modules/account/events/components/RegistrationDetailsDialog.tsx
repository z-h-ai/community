"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_DANGER_TEXT,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { getLifeStatusLabel } from "@community/lib-shared/utils/life-status";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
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
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

const currencyFormatter = new Intl.NumberFormat("zh-CN", {
	style: "currency",
	currency: "CNY",
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
});

const registrationDateFormat = "yyyy-MM-dd HH:mm";

export interface EventRegistration {
	id: string;
	status:
		| "PENDING_PAYMENT"
		| "PENDING"
		| "APPROVED"
		| "WAITLISTED"
		| "REJECTED"
		| "CANCELLED";
	eventId: string;
	registeredAt: string;
	note?: string;
	reviewedAt?: string;
	reviewNote?: string;
	allowDigitalCardDisplay?: boolean; // 是否愿意在现场屏幕公开数字名片
	user: {
		id: string;
		name: string;
		email: string;
		image?: string;
		username?: string;
		userRole?: string;
		userRoleString?: string;
		currentWorkOn?: string;
		lifeStatus?: string;
		city?: string;
		bio?: string;
		phoneNumber?: string;
		wechatId?: string;
	};
	ticketType?: {
		id: string;
		name: string;
		description?: string;
		price?: number;
	};
	answers: Array<{
		id: string;
		answer: string;
		question: {
			id: string;
			question: string;
			type: string;
			required: boolean;
			options?: string[];
		};
	}>;
	projectSubmission?: {
		id: string;
		title: string;
		description: string;
		status: string;
		project: {
			id: string;
			shortId?: string | null;
			title: string;
			description?: string;
			screenshots?: string[];
			stage: string;
			projectTags?: string[];
			url?: string;
		};
	} | null;
	order?: {
		id: string;
		orderNo: string;
		status:
			| "PENDING"
			| "PAID"
			| "CANCELLED"
			| "REFUND_PENDING"
			| "REFUNDED";
		totalAmount: number;
		expiredAt: string;
		paidAt?: string | null;
		paymentMethod?: string | null;
	} | null;
}

interface RegistrationDetailsDialogProps {
	registration: EventRegistration;
	eventQuestions?: Array<{
		id: string;
		question: string;
		type: string;
		required: boolean;
		options?: string[];
	}>;
	/** 名额已满（候补晋升按钮置灰，DEF-EVENTS-003） */
	capacityFull?: boolean;
	onUpdateStatus: (userId: string, status: string) => void;
	onCancelRegistration: (userId: string, reason: string) => void;
	allRegistrations?: EventRegistration[];
	currentIndex?: number;
	onNavigate?: (direction: "prev" | "next") => void;
	setCurrentIndex?: (index: number | null) => void;
}

export function RegistrationDetailsDialog({
	registration,
	eventQuestions,
	capacityFull = false,
	onUpdateStatus,
	onCancelRegistration,
	allRegistrations,
	currentIndex,
	onNavigate,
	setCurrentIndex,
}: RegistrationDetailsDialogProps) {
	const t = useTranslations("events.manage");
	const [cancelReason, setCancelReason] = useState("");
	const [showCancelDialog, setShowCancelDialog] = useState(false);
	const [markingPaid, setMarkingPaid] = useState(false);
	const [showMarkPaidDialog, setShowMarkPaidDialog] = useState(false);

	// Create a map of questionId -> answer for quick lookup
	const answersMap = new Map(
		registration.answers?.map((a) => [a.question.id, a.answer]) || [],
	);

	// Get all questions to display (either from eventQuestions prop or from registration.answers)
	const questionsToDisplay =
		eventQuestions || registration.answers?.map((a) => a.question) || [];

	const orderStatusLabels = {
		PENDING: t("registrations.dialog.order.status.pending"),
		PAID: t("registrations.dialog.order.status.paid"),
		CANCELLED: t("registrations.dialog.order.status.cancelled"),
		REFUND_PENDING: t("registrations.dialog.order.status.refundPending"),
		REFUNDED: t("registrations.dialog.order.status.refunded"),
	} as const;

	const paymentMethodLabels = {
		WECHAT_NATIVE: t(
			"registrations.dialog.order.paymentMethod.wechatNative",
		),
		WECHAT_JSAPI: t("registrations.dialog.order.paymentMethod.wechatJsapi"),
		STRIPE: t("registrations.dialog.order.paymentMethod.stripe"),
		FREE: t("registrations.dialog.order.paymentMethod.free"),
	} as const;

	const resolveOrderStatusLabel = (
		status?: NonNullable<EventRegistration["order"]>["status"],
	) => (status ? orderStatusLabels[status] || status : "-");

	const resolvePaymentMethodLabel = (
		method?: NonNullable<EventRegistration["order"]>["paymentMethod"],
	) => {
		if (!method) return "-";
		if (method in paymentMethodLabels) {
			return paymentMethodLabels[
				method as keyof typeof paymentMethodLabels
			];
		}
		return method;
	};

	const handleManualMarkPaid = async () => {
		if (!registration.order) return;
		setShowMarkPaidDialog(false);
		setMarkingPaid(true);
		try {
			const response = await fetch(
				`/api/events/${registration.eventId}/orders/${registration.order.id}/mark-paid`,
				{ method: "POST" },
			);
			const payload = await response.json();
			if (!response.ok) {
				throw new Error(
					payload?.error ||
						t("registrations.dialog.order.markPaidFailed"),
				);
			}
			toast.success(t("registrations.dialog.order.markPaidSuccess"));
			if (payload?.data?.registrationStatus) {
				onUpdateStatus(
					registration.user.id,
					payload.data.registrationStatus,
				);
			}
		} catch (error) {
			const message =
				error instanceof Error
					? error.message
					: t("registrations.dialog.order.markPaidFailed");
			toast.error(message);
		} finally {
			setMarkingPaid(false);
		}
	};

	return (
		<>
			<DialogContent className="sm:max-w-3xl rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
				<div className="max-h-[88vh] overflow-y-auto">
					{/* Navigation buttons */}
					{allRegistrations &&
						allRegistrations.length > 1 &&
						currentIndex !== undefined &&
						currentIndex !== null && (
							<div className="flex justify-between items-center mb-4">
								<Button
									variant="ghost"
									size="sm"
									onClick={() => onNavigate?.("prev")}
									disabled={currentIndex === 0}
								>
									← 上一个
								</Button>
								<span className="text-[13px] leading-[1.6] text-hh-muted">
									{currentIndex + 1} /{" "}
									{allRegistrations.length}
								</span>
								<Button
									variant="ghost"
									size="sm"
									onClick={() => onNavigate?.("next")}
									disabled={
										currentIndex ===
										allRegistrations.length - 1
									}
								>
									下一个 →
								</Button>
							</div>
						)}
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							{registration.user.name}
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{t("registrations.dialog.title")}
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-4">
						<div>
							<h4 className="text-[15px] font-semibold text-hh-ink mb-2">
								{t("registrations.dialog.contactInformation")}
							</h4>
							<div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-x-4">
								<p>
									<strong>
										{t("registrations.dialog.email")}
									</strong>{" "}
									{registration.user.email}
								</p>
								{registration.user.phoneNumber && (
									<p>
										<strong>手机号</strong>{" "}
										{registration.user.phoneNumber}
									</p>
								)}
								{registration.user.wechatId && (
									<p>
										<strong>微信号</strong>{" "}
										{registration.user.wechatId}
									</p>
								)}
								{registration.user.city && (
									<p>
										<strong>
											{t("registrations.dialog.city")}
										</strong>{" "}
										{registration.user.city}
									</p>
								)}
							</div>
						</div>

						<div>
							<h4 className="text-[15px] font-semibold text-hh-ink mb-2">
								用户详情
							</h4>
							<div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-x-4">
								{registration.user.userRoleString && (
									<p>
										<strong>用户角色</strong>{" "}
										{registration.user.userRoleString}
									</p>
								)}
								{registration.user.currentWorkOn && (
									<p>
										<strong>当前在做</strong>{" "}
										{registration.user.currentWorkOn}
									</p>
								)}
								{registration.user.lifeStatus && (
									<p>
										<strong>当前状态</strong>{" "}
										{getLifeStatusLabel(
											registration.user.lifeStatus,
										)}
									</p>
								)}
								{registration.user.bio && (
									<p className="sm:col-span-2">
										<strong>
											{t("registrations.dialog.bio")}
										</strong>{" "}
										{registration.user.bio}
									</p>
								)}
							</div>
						</div>

						<div>
							<h4 className="text-[15px] font-semibold text-hh-ink mb-2">
								屏幕展示偏好
							</h4>
							<div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-x-4">
								<p>
									<strong>允许屏幕展示自我介绍</strong>{" "}
									<span
										className={
											registration.allowDigitalCardDisplay
												? "font-semibold text-hh-ink"
												: "text-[13px] leading-[1.6] text-hh-muted"
										}
									>
										{registration.allowDigitalCardDisplay ===
										true
											? "✓ 是"
											: registration.allowDigitalCardDisplay ===
													false
												? "✗ 否"
												: "未设置"}
									</span>
								</p>
							</div>
						</div>

						{registration.order && (
							<div>
								<h4 className="text-[15px] font-semibold text-hh-ink mb-2">
									{t("registrations.dialog.order.title")}
								</h4>
								<div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-x-4">
									<p>
										<strong>
											{t(
												"registrations.dialog.order.number",
											)}
										</strong>{" "}
										{registration.order.orderNo}
									</p>
									<p>
										<strong>
											{t(
												"registrations.dialog.order.amount",
											)}
										</strong>{" "}
										{currencyFormatter.format(
											registration.order.totalAmount,
										)}
									</p>
									<p>
										<strong>
											{t(
												"registrations.dialog.order.statusLabel",
											)}
										</strong>{" "}
										{resolveOrderStatusLabel(
											registration.order.status,
										)}
									</p>
									<p>
										<strong>
											{t(
												"registrations.dialog.order.paymentMethodLabel",
											)}
										</strong>{" "}
										{resolvePaymentMethodLabel(
											registration.order.paymentMethod ??
												undefined,
										)}
									</p>
									<p>
										<strong>
											{t(
												"registrations.dialog.order.expiredAt",
											)}
										</strong>{" "}
										{format(
											new Date(
												registration.order.expiredAt,
											),
											registrationDateFormat,
										)}
									</p>
									{registration.order.paidAt && (
										<p>
											<strong>
												{t(
													"registrations.dialog.order.paidAt",
												)}
											</strong>{" "}
											{format(
												new Date(
													registration.order.paidAt,
												),
												registrationDateFormat,
											)}
										</p>
									)}
								</div>
								{registration.order.status === "PENDING" && (
									<div className="pt-2">
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												setShowMarkPaidDialog(true)
											}
											disabled={markingPaid}
										>
											{t(
												"registrations.dialog.order.markPaid",
											)}
										</Button>
									</div>
								)}
							</div>
						)}

						{questionsToDisplay.length > 0 && (
							<div>
								<h4 className="text-[15px] font-semibold text-hh-ink mb-2">
									{t("registrations.dialog.questionAnswers")}
								</h4>
								<div className="space-y-3">
									{questionsToDisplay.map((question) => {
										const answer = answersMap.get(
											question.id,
										);
										return (
											<div
												key={question.id}
												className="rounded-[14px] border border-hh-line bg-hh-bg p-3"
											>
												<p className="text-[15px] font-semibold text-hh-ink">
													{question.question}
													{question.required && (
														<span className="ml-1 text-hh-orange-d">
															*
														</span>
													)}
												</p>
												<p
													className={`mt-1 text-[13px] leading-[1.6] ${answer ? "text-hh-muted" : "text-hh-muted italic"}`}
												>
													{answer || "未回答"}
												</p>
											</div>
										);
									})}
								</div>
							</div>
						)}
					</div>

					{/* 操作按钮 */}
					<div className="flex justify-end gap-2 border-t border-hh-line pt-4">
						{registration.status === "PENDING" && (
							<>
								<Button
									className={cn(HH_BTN_PRIMARY)}
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"APPROVED",
										)
									}
								>
									{t(
										"registrations.dialog.approveRegistration",
									)}
								</Button>
								<Button
									variant="outline"
									className={cn(HH_BTN_GHOST, HH_DANGER_TEXT)}
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"REJECTED",
										)
									}
								>
									{t(
										"registrations.dialog.rejectRegistration",
									)}
								</Button>
							</>
						)}
						{registration.status === "REJECTED" && (
							<Button
								className={cn(HH_BTN_PRIMARY)}
								onClick={() =>
									onUpdateStatus(
										registration.user.id,
										"APPROVED",
									)
								}
							>
								{t("registrations.dialog.undoRejectApprove")}
							</Button>
						)}
						{/* DEF-EVENTS-003（B2）：候补 → 晋升为正式 / 拒绝（容量满时晋升置灰） */}
						{registration.status === "WAITLISTED" && (
							<>
								<Button
									className={cn(HH_BTN_PRIMARY)}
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
									variant="outline"
									className={cn(HH_BTN_GHOST, HH_DANGER_TEXT)}
									onClick={() =>
										onUpdateStatus(
											registration.user.id,
											"REJECTED",
										)
									}
								>
									拒绝
								</Button>
								<Button
									variant="destructive"
									className={cn(HH_BTN, HH_BTN_DANGER)}
									onClick={() => setShowCancelDialog(true)}
								>
									取消候补
								</Button>
							</>
						)}
						{(registration.status === "APPROVED" ||
							registration.status === "PENDING") && (
							<Button
								variant="destructive"
								className={cn(HH_BTN, HH_BTN_DANGER)}
								onClick={() => setShowCancelDialog(true)}
							>
								取消报名
							</Button>
						)}
					</div>
				</div>
			</DialogContent>

			{/* 取消报名确认对话框 */}
			<Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
				<DialogContent className="sm:max-w-md rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							取消报名确认
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							您确定要取消 {registration.user.name} 的报名吗？
							参与者将收到取消通知。
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-4">
						<div>
							<Label htmlFor="cancel-reason">取消原因 *</Label>
							<Input
								id="cancel-reason"
								value={cancelReason}
								onChange={(e) =>
									setCancelReason(e.target.value)
								}
								placeholder="请输入取消原因（必填）"
							/>
						</div>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							className={cn(HH_BTN_GHOST)}
							onClick={() => {
								setShowCancelDialog(false);
								setCancelReason("");
							}}
						>
							取消
						</Button>
						<Button
							variant="destructive"
							className={cn(HH_BTN, HH_BTN_DANGER)}
							onClick={() => {
								if (cancelReason.trim()) {
									onCancelRegistration(
										registration.user.id,
										cancelReason,
									);
									setShowCancelDialog(false);
									setCancelReason("");
								}
							}}
							disabled={!cancelReason.trim()}
						>
							确认取消
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* 手动标记已支付确认对话框 */}
			<AlertDialog
				open={showMarkPaidDialog}
				onOpenChange={setShowMarkPaidDialog}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("registrations.dialog.order.markPaid")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("registrations.dialog.order.markPaidConfirm")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction onClick={handleManualMarkPaid}>
							确认
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
