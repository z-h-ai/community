"use client";

import type React from "react";
import { useState } from "react";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "@community/ui/ui/sheet";
import {
	LayoutDashboard,
	MoreHorizontal,
	QrCode,
	ScanLine,
	Share2,
	Trophy,
} from "lucide-react";
import { HH_BTN_PRIMARY } from "../../hh-style";

type MoreAction = {
	key: string;
	label: string;
	icon?: React.ReactNode;
	onClick: () => void;
	show?: boolean;
	disabled?: boolean;
};

export function MobileCTA({
	locale,
	eventId,
	isEventAdmin,
	registerLabel,
	metaLabel,
	eventTitle,
	onRegister,
	onCancel,
	onShare,
	onFeedback,
	onContact,
	onShowQR,
	onShowSuccessInfo,
	canCancel,
	hasPhotos,
	registerDisabled,
	canShowQr,
	submissionsEnabled = true,
	canContact = true,
	canFeedback = true,
	hasImportantInfo = true,
}: {
	locale: string;
	eventId: string;
	isEventAdmin?: boolean;
	registerLabel: string;
	/** mbar small 行：日期 · 剩余席位（值表 §10.6 .mbar） */
	metaLabel?: string;
	/** mbar b 行：活动名 */
	eventTitle?: string;
	onRegister: () => void;
	onCancel: () => void;
	onShare: () => void;
	onFeedback: () => void;
	onContact: () => void;
	onShowQR: () => void;
	canCancel: boolean;
	hasPhotos: boolean;
	registerDisabled?: boolean;
	canShowQr?: boolean;
	submissionsEnabled?: boolean;
	canContact?: boolean;
	canFeedback?: boolean;
	onShowSuccessInfo?: () => void;
	hasImportantInfo?: boolean;
}) {
	const [isMoreOpen, setIsMoreOpen] = useState(false);
	const handleManage = () => {
		window.location.assign(`/events/${eventId}/manage`);
	};

	const moreActions = (
		[
			// DEF-EVENTS-028（B3）：签到二维码入口接线（MAIN 裁决=接线侧）——
			// onShowQR/canShowQr 此前声明未使用，APPROVED 用户一键直达
			// 既有 QRGenerator 弹窗（EventDetailsClient setShowQRGenerator），
			// 替代原「查看须知 → 查看电子票」两跳动线；非 APPROVED 不渲染
			{
				key: "qr",
				label: "签到二维码",
				icon: <QrCode className="mr-2 h-4 w-4" />,
				onClick: onShowQR,
				show: canShowQr === true,
			},
			canCancel
				? {
						key: "cancel",
						label: "取消报名",
						onClick: onCancel,
					}
				: null,
			{
				key: "works",
				label: "提交/查看作品",
				onClick: () =>
					window.location.assign(`/events/${eventId}/submissions`),
				show: submissionsEnabled,
			},
			hasPhotos
				? {
						key: "album",
						label: "查看相册",
						onClick: () =>
							window.location.assign(`/events/${eventId}/photos`),
					}
				: null,
			{
				key: "feedback",
				label: "反馈",
				onClick: onFeedback,
				show: canFeedback,
			},
			{
				key: "contact",
				label: "联系组织者",
				onClick: onContact,
				show: canContact,
			},
			{
				key: "scan",
				label: "扫码验票",
				icon: <ScanLine className="mr-2 h-4 w-4" />,
				onClick: () =>
					window.location.assign(`/events/${eventId}/manage?scan=1`),
				show: isEventAdmin,
			},
			{
				key: "manage",
				label: "后台管理",
				icon: <LayoutDashboard className="mr-2 h-4 w-4" />,
				onClick: () =>
					window.location.assign(`/events/${eventId}/manage`),
				show: isEventAdmin,
			},
			{
				key: "awards",
				label: "颁奖模式",
				icon: <Trophy className="mr-2 h-4 w-4" />,
				onClick: () =>
					window.location.assign(
						`/events/${eventId}/awards-ceremony`,
					),
				show: isEventAdmin,
			},
		] as (MoreAction | null)[]
	)
		.filter((item): item is MoreAction => Boolean(item))
		.filter((item) => item.show !== false);

	return (
		<>
			{/* 移动端底部报名条（值表 §9.4/§10.6 .mbar，style.css:377）：
				fixed 下 calc(86px + safe-area)、z 45、圆角 20px、
				padding 10px 10px 10px 18px；用户裁决（2026-11-20）原版 ink 黑条
				改 surface 白条（TabBar 同款视觉语言，全站无黑块）；
				small 日期/席位 + b 活动名双行 */}
			<div
				className="fixed inset-x-3 z-[45] lg:hidden"
				style={{
					bottom: "calc(86px + env(safe-area-inset-bottom, 0px))",
				}}
			>
				<div className="flex items-center gap-2 rounded-[20px] bg-hh-surface p-2 pl-[18px] text-hh-ink shadow-hh-lg">
					<div className="min-w-0 flex-1">
						{metaLabel ? (
							<small className="block text-[11px] leading-[1.4] text-hh-muted">
								{metaLabel}
							</small>
						) : null}
						<b className="block truncate text-sm leading-[1.4] font-semibold">
							{eventTitle ?? registerLabel}
						</b>
					</div>
					{isEventAdmin ? (
						<Button
							variant="ghost"
							className="!h-10 !w-10 !shrink-0 !rounded-full !border-transparent !bg-transparent !p-0 !text-hh-ink !shadow-none hover:!bg-hh-ink/10"
							onClick={handleManage}
							aria-label="后台管理"
						>
							<LayoutDashboard className="h-4 w-4" />
						</Button>
					) : null}
					<Button
						variant="ghost"
						className="!h-10 !w-10 shrink-0 !rounded-full !border-transparent !bg-transparent !px-0 !text-hh-ink !shadow-none hover:!bg-hh-ink/10"
						onClick={() => setIsMoreOpen(true)}
						aria-label="更多操作"
					>
						<MoreHorizontal className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						className="!h-10 !w-10 shrink-0 !rounded-full !border-transparent !bg-transparent !px-0 !text-hh-ink !shadow-none hover:!bg-hh-ink/10"
						onClick={onShare}
						aria-label="分享"
					>
						<Share2 className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						className={`${HH_BTN_PRIMARY} shrink-0`}
						onClick={onRegister}
						disabled={registerDisabled}
					>
						{registerLabel}
					</Button>
				</div>
			</div>

			<Sheet open={isMoreOpen} onOpenChange={setIsMoreOpen}>
				<SheetContent
					side="bottom"
					className="rounded-t-[24px] border-hh-line bg-hh-surface pb-6"
				>
					<SheetHeader className="text-left">
						<SheetTitle>更多操作</SheetTitle>
					</SheetHeader>
					<div className="mt-4 space-y-2">
						{moreActions.length === 0 ? (
							<p className="text-sm text-hh-muted">
								暂无更多操作
							</p>
						) : (
							moreActions.map((action) => (
								<Button
									key={action.key}
									variant="ghost"
									className={cn(
										"w-full justify-start rounded-md border border-hh-line text-sm",
										action.key === "cancel" &&
											"text-destructive hover:bg-destructive/10 hover:text-destructive",
									)}
									disabled={action.disabled}
									onClick={() => {
										setIsMoreOpen(false);
										action.onClick();
									}}
								>
									{action.icon}
									{action.label}
								</Button>
							))
						)}
					</div>
				</SheetContent>
			</Sheet>
		</>
	);
}
