"use client";

import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Drawer, DrawerContent } from "@community/ui/ui/drawer";
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import QRCode from "react-qr-code";

interface EventInfo {
	startTime: string;
	endTime: string;
	isOnline: boolean;
	address?: string;
}

interface RegistrationSuccessModalProps {
	isOpen: boolean;
	onClose: () => void;
	eventTitle: string;
	successInfo?: string;
	successImage?: string;
	requireApproval?: boolean;
	registrationStatus?: string;
	pendingInfo?: string;
	pendingImage?: string;
	onShowQR?: () => void;
	eventInfo?: EventInfo;
	/** G-10：活动详情页路径（如 `/events/{id}`），用于 QR 分享卡与「上传本场作品」next-step */
	eventHref?: string;
	/**
	 * DEF-CROSS-02（B1）：投稿开放（插件 + submissionsOpen，调用方经
	 * event-stage.eventSubmissionCta 同口径判定）。与报名 APPROVED 共同
	 * 决定是否展示「立即提交作品」次级动作；缺省 false 不渲染。
	 */
	submissionsEnabled?: boolean;
}

export function RegistrationSuccessModal({
	isOpen,
	onClose,
	eventTitle,
	successInfo,
	successImage,
	requireApproval = false,
	registrationStatus,
	pendingInfo,
	pendingImage,
	onShowQR,
	eventInfo,
	eventHref,
	submissionsEnabled,
}: RegistrationSuccessModalProps) {
	const isMobile = useIsMobile();
	// Determine if we should show pending state (for approval-required events with PENDING status)
	const isPendingState = requireApproval && registrationStatus === "PENDING";
	const displayInfo = isPendingState ? pendingInfo : successInfo;
	const displayImage = isPendingState ? pendingImage : successImage;
	const titleText = isPendingState ? "报名申请已提交" : "报名成功！";
	const descriptionText = isPendingState
		? `您已成功提交报名申请「${eventTitle}」，请等待审核结果`
		: `您已成功报名活动「${eventTitle}」`;
	const handleOpenChange = (open: boolean) => {
		if (!open) {
			onClose();
		}
	};

	const renderHeader = (withDialogSemantics: boolean) => (
		<div className="flex items-center gap-2 sm:gap-3 mb-2">
			{isPendingState ? (
				<div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-hh-orange flex items-center justify-center flex-shrink-0">
					<span className="text-white text-sm font-bold">⏳</span>
				</div>
			) : (
				<CheckCircleIcon className="h-7 w-7 sm:h-8 sm:w-8 text-hh-orange-d flex-shrink-0" />
			)}
			<div className="flex-1 min-w-0">
				{withDialogSemantics ? (
					<>
						<DialogTitle
							className={`text-base sm:text-lg font-semibold ${
								isPendingState
									? "text-hh-warn-text"
									: "text-hh-orange-d"
							}`}
						>
							{titleText}
						</DialogTitle>
						<DialogDescription
							className={`text-xs sm:text-sm ${
								isPendingState
									? "text-hh-warn-text"
									: "text-hh-orange-d"
							}`}
						>
							{descriptionText}
						</DialogDescription>
					</>
				) : (
					<>
						<p
							className={`text-base sm:text-lg font-semibold ${
								isPendingState
									? "text-hh-warn-text"
									: "text-hh-orange-d"
							}`}
						>
							{titleText}
						</p>
						<p
							className={`text-xs sm:text-sm ${
								isPendingState
									? "text-hh-warn-text"
									: "text-hh-orange-d"
							}`}
						>
							{descriptionText}
						</p>
					</>
				)}
			</div>
		</div>
	);

	const importantInfoCard = (
		<div
			className={`border rounded-lg overflow-hidden ${
				isPendingState ? "border-hh-warn-text" : "border-hh-line"
			}`}
		>
			<div
				className={`px-3 sm:px-4 py-2 sm:py-3 border-b ${
					isPendingState
						? "bg-hh-warn-bg border-hh-warn-text"
						: "bg-hh-fill border-hh-line"
				}`}
			>
				<h4
					className={`text-sm sm:text-base font-semibold flex items-center gap-2 ${
						isPendingState ? "text-hh-warn-text" : "text-hh-ink"
					}`}
				>
					<span className="text-base sm:text-lg">
						{isPendingState ? "⏰" : "📋"}
					</span>
					{isPendingState
						? "审核中 - 请仔细阅读"
						: "重要信息 - 请仔细阅读"}
				</h4>
			</div>
			<div
				className={`p-3 sm:p-4 space-y-3 sm:space-y-4 ${
					isPendingState ? "bg-hh-warn-bg" : "bg-hh-fill"
				}`}
			>
				{/* 文字信息 */}
				{displayInfo?.trim() ? (
					<div className="text-xs sm:text-sm text-hh-ink leading-relaxed whitespace-pre-wrap">
						{displayInfo}
					</div>
				) : (
					<div className="text-xs sm:text-sm text-hh-muted space-y-2">
						{isPendingState ? (
							<>
								<p>⏳ 您的报名申请正在审核中</p>
								<p>📧 审核结果将通过短信或邮箱通知您</p>
								<p>💡 请保持联系方式畅通，耐心等待审核结果</p>
							</>
						) : (
							<>
								<p>✅ 您的报名已确认</p>
								{eventInfo && (
									<>
										<p>
											📅{" "}
											{format(
												new Date(eventInfo.startTime),
												"M月d日 HH:mm",
												{ locale: zhCN },
											)}{" "}
											–{" "}
											{format(
												new Date(eventInfo.endTime),
												"M月d日 HH:mm",
												{ locale: zhCN },
											)}
										</p>
										<p>
											📍{" "}
											{eventInfo.isOnline
												? "线上活动"
												: eventInfo.address ||
													"地点待定"}
										</p>
									</>
								)}
								<p>📧 如有问题请联系主办方</p>
							</>
						)}
					</div>
				)}
				{/* 图片 */}
				{displayImage?.trim() && (
					<div className="flex justify-center">
						<img
							src={displayImage}
							alt={
								isPendingState
									? "审核中信息图片"
									: "重要信息图片"
							}
							className="max-w-full h-auto rounded-lg shadow-sm border"
							style={{ maxHeight: "250px" }}
						/>
					</div>
				)}
			</div>
		</div>
	);

	const confirmationButton = (
		<div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
			{/* DEF-CROSS-02（B1）：报名成功后直达投稿的次级动作——报名 APPROVED
				且投稿开放（调用方传 submissionsEnabled，与详情页 Sidebar 同口径） */}
			{registrationStatus === "APPROVED" &&
			eventHref &&
			submissionsEnabled ? (
				<Button
					onClick={() => {
						onClose();
						window.location.assign(`${eventHref}/submissions/new`);
					}}
					variant="outline"
					// FORM-SOLO-R1-E4：尺寸档 h-10 rounded-full（花火按钮规范形）；HH_BTN_LG 档
					// 本模块不存在（新增违反统筹口径4），常量收敛归 FORM-CROSS-1
					className="h-10 rounded-full px-6 font-medium w-full sm:w-auto border-hh-orange-soft bg-hh-orange-soft text-hh-orange-d hover:bg-hh-orange-soft/70 hover:text-hh-orange-d"
				>
					立即提交作品
				</Button>
			) : null}
			{onShowQR && registrationStatus === "APPROVED" && (
				<Button
					onClick={() => {
						onClose();
						onShowQR();
					}}
					variant="outline"
					className="h-10 rounded-full px-6 font-medium w-full sm:w-auto border-hh-line text-hh-muted hover:bg-hh-fill hover:text-hh-ink"
				>
					查看电子票
				</Button>
			)}
			<Button
				onClick={onClose}
				className={`h-10 rounded-full px-6 text-white font-medium w-full sm:w-auto ${
					isPendingState
						? "bg-hh-orange hover:bg-hh-orange"
						: "bg-hh-ink hover:bg-hh-ink-2"
				}`}
			>
				我已阅读并确认
			</Button>
		</div>
	);

	// G-10（T-EVENTS-V31-01）：花火原型报名成功态的 next-steps + QR 分享卡
	// （huahuo event.js:41-55 / style.css:344-349）。
	// 仅报名成功（非审核中）且已知活动路径时展示。
	const showSuccessExtras = !isPendingState && Boolean(eventHref);

	// Google Calendar 模板链接的 UTC 紧凑日期（yyyyMMddTHHmmssZ）
	const toGcalDate = (value: string) =>
		new Date(value)
			.toISOString()
			.replace(/[-:]/g, "")
			.replace(/\.\d{3}/, "");
	const gcalUrl =
		eventInfo && eventHref
			? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${toGcalDate(eventInfo.startTime)}/${toGcalDate(eventInfo.endTime)}&location=${encodeURIComponent(eventInfo.isOnline ? "线上活动" : eventInfo.address || "")}`
			: null;
	const qrValue =
		eventHref && typeof window !== "undefined"
			? `${window.location.origin}${eventHref}`
			: eventHref;

	// 原型 .next-steps：fill 底 rounded-[14px] 行块，hover orange-soft，图标 26px 白底块
	const nextStepRowClass =
		"flex w-full items-center gap-2.5 rounded-[14px] bg-hh-fill px-3 py-2.5 text-left text-[13px] font-semibold text-hh-ink transition-colors hover:bg-hh-orange-soft hover:text-hh-orange-d";
	const nextStepIconClass =
		"grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg bg-white text-[13px] not-italic";

	const nextStepsCard = showSuccessExtras ? (
		<div className="grid gap-2">
			{gcalUrl ? (
				<a
					href={gcalUrl}
					target="_blank"
					rel="noreferrer"
					className={nextStepRowClass}
				>
					<span className={nextStepIconClass} aria-hidden="true">
						📅
					</span>
					加到日历，前一天提醒
				</a>
			) : null}
			<a href="/settings/profile" className={nextStepRowClass}>
				<span className={nextStepIconClass} aria-hidden="true">
					✎
				</span>
				完善资料，让队友认识你
			</a>
			{registrationStatus === "APPROVED" && eventHref ? (
				<a
					href={`${eventHref}/submissions/new`}
					className={nextStepRowClass}
				>
					<span className={nextStepIconClass} aria-hidden="true">
						＋
					</span>
					上传本场作品
				</a>
			) : null}
		</div>
	) : null;

	// 原型 .qr-mini：QR 92px 白底圆角 + 「拉朋友一起来 / 扫码直达这一场」
	const qrShareCard =
		showSuccessExtras && qrValue ? (
			<div className="flex items-center gap-3.5 rounded-[14px] border border-hh-line px-4 py-3">
				<div className="w-[92px] shrink-0 rounded-xl bg-white p-1.5 shadow-hh">
					<QRCode
						value={qrValue}
						size={80}
						style={{ width: "100%" }}
					/>
				</div>
				<div className="min-w-0">
					<p className="text-[14px] font-bold text-hh-ink">
						拉朋友一起来
					</p>
					<p className="mt-0.5 mb-2 text-[12px] text-hh-muted">
						扫码直达这一场
					</p>
					{onShowQR && registrationStatus === "APPROVED" ? (
						<button
							type="button"
							onClick={() => {
								onClose();
								onShowQR();
							}}
							className="text-[12px] font-semibold text-hh-orange-d hover:underline"
						>
							查看我的签到电子票 →
						</button>
					) : null}
				</div>
			</div>
		) : null;

	const infoSection = (
		<>
			{importantInfoCard}
			{nextStepsCard}
			{qrShareCard}
		</>
	);

	if (isMobile) {
		return (
			<Drawer open={isOpen} onOpenChange={handleOpenChange}>
				<DrawerContent className="h-[92dvh] max-h-[92dvh] rounded-t-3xl border-t px-4 pb-4 pt-2">
					<div className="flex h-full flex-col gap-4">
						<div className="pt-2">{renderHeader(false)}</div>
						<div className="flex-1 overflow-y-auto pr-1">
							<div className="space-y-3 sm:space-y-4">
								{infoSection}
							</div>
						</div>
						<div className="border-t pt-3">
							{confirmationButton}
						</div>
					</div>
				</DrawerContent>
			</Drawer>
		);
	}

	return (
		<Dialog open={isOpen} onOpenChange={handleOpenChange}>
			{/* MODAL-FIT-R1-B：桌面整体滚 → body 滚 + 确认按钮常驻底部
				（Dialog 基类是 grid，必须显式 flex 才能让 flex-col 生效，
				参照 EventRegistrationModal HH_MODAL_BOX 注释） */}
			<DialogContent className="sm:max-w-[600px] flex max-h-[85vh] flex-col overflow-hidden sm:max-h-[88vh] p-4 sm:p-6">
				<DialogHeader className="shrink-0">
					{renderHeader(true)}
				</DialogHeader>

				<div className="flex min-h-0 flex-1 flex-col space-y-3 sm:space-y-4">
					<div className="min-h-0 flex-1 overflow-y-auto pr-1">
						{infoSection}
					</div>

					<div className="flex shrink-0 justify-center border-t pt-2 sm:pt-4">
						{confirmationButton}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
