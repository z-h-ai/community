"use client";

import type React from "react";
import { useState } from "react";

import { Button } from "@community/ui/ui/button";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "@community/ui/ui/sheet";
import { cn } from "@community/lib-shared/utils";
import { HH_BTN_GHOST, HH_BTN_PRIMARY } from "../../hh-style";
import {
	LayoutDashboard,
	MoreHorizontal,
	ScanLine,
	Share2,
	Trophy,
} from "lucide-react";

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
			{/* 移动端底部操作条（§9.3/.mbar）：悬浮 24px 圆角 surface 条 + shadow-hh-lg */}
			<div
				className={cn("fixed inset-x-3 bottom-0 z-30 lg:hidden")}
				style={{
					paddingBottom:
						"calc(12px + env(safe-area-inset-bottom, 12px))",
				}}
			>
				<div className="flex items-center gap-2 rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-hh-lg">
					{isEventAdmin ? (
						<Button
							variant="ghost"
							className="!h-10 !w-10 !shrink-0 !rounded-full !p-0 !text-hh-ink !shadow-none hover:!bg-hh-fill"
							onClick={handleManage}
							aria-label="后台管理"
						>
							<LayoutDashboard className="h-4 w-4" />
						</Button>
					) : null}
					<Button
						variant="ghost"
						className={`${HH_BTN_GHOST} !w-10 shrink-0 !px-0`}
						onClick={() => setIsMoreOpen(true)}
						aria-label="更多操作"
					>
						<MoreHorizontal className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						className={`${HH_BTN_GHOST} !w-10 shrink-0 !px-0`}
						onClick={onShare}
						aria-label="分享"
					>
						<Share2 className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						className={`${HH_BTN_PRIMARY} flex-1`}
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
