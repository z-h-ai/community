"use client";

import { Copy, Loader2, QrCode, RefreshCw, ShieldOff } from "lucide-react";
import { useRef, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import {
	useCreateTeamInvite,
	useDisableTeamInvite,
	useTeamInvite,
} from "@/features/event-submissions/hooks";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";

import { HH_BTN_SM } from "@/modules/account/events/components/huahuo-events";
import {
	copyText,
	downloadQrCodePng,
} from "@/modules/public/events/submissions/ShareSubmissionDialog";
import {
	HH_BTN_GHOST_SM,
	HH_BTN_PRIMARY,
	HH_MODAL_CONTENT,
	HH_MODAL_DESC,
	HH_MODAL_TITLE,
} from "@/modules/public/events/submissions/hh-style";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";

// TEAM-QR-01：队长侧「二维码邀请」弹窗（仿 ShareSubmissionDialog）。
//
// - 二维码编码「站点 origin + joinPath」的绝对地址——手机相机 / 微信扫一扫
//   打开后先登录（带回跳）再一键入队；
// - 邀请数据只在弹窗打开时才取 / 建，不随表单加载（令牌是敏感数据）；
// - 「重置二维码」= 轮换令牌，旧码立即失效；「关闭邀请」= 清空令牌。两者都走
//   二次确认（共享 ConfirmationAlert）。未开启时不自动替队长生成——重新打开
//   弹窗不应悄悄推翻队长刚做的「关闭邀请」。

interface TeamInviteDialogProps {
	eventId: string;
	submissionId: string;
	/** 作品名，仅用于下载二维码的文件名 */
	submissionName?: string;
}

export function TeamInviteDialog({
	eventId,
	submissionId,
	submissionName,
}: TeamInviteDialogProps) {
	const [open, setOpen] = useState(false);

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className={cn(HH_BTN_SM, "shrink-0")}
				>
					<QrCode className="size-4 text-hh-orange-d" />
					二维码邀请
				</Button>
			</DialogTrigger>
			{/* 弹层规范（值表 §10.6）：24px 圆角 + 30px 内距；移动端底部 sheet 限高可滚 */}
			<DialogContent
				className={cn(
					HH_MODAL_CONTENT,
					"max-h-[92vh] overflow-y-auto sm:max-w-md",
				)}
			>
				<DialogHeader className="!space-y-1.5 !text-left">
					<DialogTitle
						className={cn(
							"flex items-center gap-2",
							HH_MODAL_TITLE,
						)}
					>
						<QrCode className="h-5 w-5 text-hh-orange-d" />
						二维码邀请
					</DialogTitle>
					<DialogDescription className={HH_MODAL_DESC}>
						队友扫码即可加入队伍（需已报名活动）。
					</DialogDescription>
				</DialogHeader>

				{/* 打开后才挂载内容：取数 / 建码都由这里发起 */}
				{open ? (
					<TeamInvitePanel
						eventId={eventId}
						submissionId={submissionId}
						submissionName={submissionName}
					/>
				) : null}
			</DialogContent>
		</Dialog>
	);
}

/** 弹窗内容：取数 + 建码 / 轮换 / 关闭。拆出便于逐态验证。 */
export function TeamInvitePanel({
	eventId,
	submissionId,
	submissionName,
}: TeamInviteDialogProps) {
	const { confirm } = useConfirmationAlert();
	const invite = useTeamInvite(eventId, submissionId);
	const createInvite = useCreateTeamInvite(eventId, submissionId);
	const disableInvite = useDisableTeamInvite(eventId, submissionId);
	const qrRef = useRef<HTMLDivElement>(null);

	// 站点 origin 只在客户端可得（与 EventShareModal / ProfileQRDialog 同口径）；
	// 本组件仅在弹窗打开后渲染，不存在 hydration 不一致
	const origin = typeof window !== "undefined" ? window.location.origin : "";
	const joinPath = invite.data?.joinPath ?? null;
	const joinUrl = joinPath ? `${origin}${joinPath}` : "";
	const safeName = (submissionName ?? "")
		.trim()
		.slice(0, 30)
		.replaceAll(/[\\/:*?"<>|]/g, "-");
	const fileName = `${safeName || "team"}-team-invite.png`;
	const mutating = createInvite.isPending || disableInvite.isPending;

	const run = async (
		action: () => Promise<unknown>,
		successMessage: string,
	) => {
		try {
			await action();
			toast.success(successMessage);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "操作失败，请稍后重试",
			);
		}
	};

	const handleCreate = () =>
		run(() => createInvite.mutateAsync(), "邀请二维码已生成");

	// 确认框内文案说明后果；确认后才真正轮换 / 关闭
	const handleRotate = () =>
		confirm({
			title: "重置邀请二维码",
			message:
				"重置后，此前分享的二维码和链接会立即失效，队友需要重新扫码。",
			confirmLabel: "重置",
			cancelLabel: "取消",
			onConfirm: () =>
				run(
					() => createInvite.mutateAsync(),
					"二维码已重置，旧二维码已失效",
				),
		});
	const handleDisable = () =>
		confirm({
			title: "关闭邀请",
			message:
				"关闭后二维码和链接立即失效，队友无法再加入。之后可以重新开启。",
			confirmLabel: "关闭邀请",
			cancelLabel: "取消",
			destructive: true,
			onConfirm: () =>
				run(() => disableInvite.mutateAsync(), "邀请已关闭"),
		});

	const data = invite.data;
	const showActive = Boolean(data?.joinPath);

	return (
		<div className="space-y-5" data-testid="team-invite-panel">
			{invite.isLoading ? (
				<p className="flex items-center gap-2 text-[13px] leading-[1.6] text-hh-muted">
					<Loader2 className="size-4 animate-spin" />
					正在加载…
				</p>
			) : null}

			{invite.error && !invite.isLoading ? (
				<div className="flex flex-col items-start gap-3">
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						邀请信息读取失败
					</p>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className={cn(HH_BTN_GHOST_SM, HH_BTN_SM)}
						onClick={() => void invite.refetch()}
					>
						重试
					</Button>
				</div>
			) : null}

			{!invite.isLoading && !invite.error && !showActive ? (
				<div className="flex flex-col items-center gap-3 py-2 text-center">
					<div className="rounded-full bg-hh-orange-soft p-3">
						<QrCode className="size-6 text-hh-orange-d" />
					</div>
					<p className="text-sm leading-[1.6] font-semibold text-hh-ink">
						尚未开启邀请
					</p>
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						生成二维码后，队友用手机扫码即可加入队伍。
					</p>
					<Button
						type="button"
						className={HH_BTN_PRIMARY}
						disabled={mutating}
						onClick={() => void handleCreate()}
					>
						{createInvite.isPending ? (
							<Loader2 className="size-4 animate-spin" />
						) : (
							<QrCode className="size-4" />
						)}
						{createInvite.isPending ? "生成中…" : "生成邀请二维码"}
					</Button>
				</div>
			) : null}

			{showActive && data ? (
				<div className="space-y-5" data-testid="team-invite-active">
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						队伍人数{" "}
						<span className="font-brand font-bold text-hh-ink">
							{1 + data.memberCount} / {data.maxTeamSize}
						</span>
					</p>

					{/* 二维码必须落在白底上（含静区），手机扫屏同样依赖白底对比度 */}
					<div
						ref={qrRef}
						className="mx-auto w-fit rounded-[16px] border border-hh-line bg-white p-4"
					>
						<QRCode
							value={joinUrl}
							size={200}
							level="M"
							className="h-auto max-w-full"
						/>
					</div>
					<p className="text-center text-[13px] leading-[1.6] text-hh-muted">
						用手机相机或微信「扫一扫」加入队伍
					</p>

					<div className="flex gap-2">
						<Input
							className="!h-10 min-w-0 flex-1 !rounded-[12px] !border-hh-line !bg-hh-fill !text-[13px] !text-hh-ink"
							value={joinUrl}
							readOnly
							aria-label="邀请链接"
						/>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={cn("shrink-0 gap-1.5", HH_BTN_GHOST_SM)}
							onClick={() => void copyText(joinUrl)}
						>
							<Copy className="size-4" />
							复制链接
						</Button>
					</div>

					<div className="flex flex-wrap gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={cn("gap-1.5", HH_BTN_GHOST_SM)}
							onClick={() => {
								if (qrRef.current) {
									downloadQrCodePng(qrRef.current, fileName);
								}
							}}
						>
							下载二维码
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={cn("gap-1.5", HH_BTN_GHOST_SM)}
							disabled={mutating}
							onClick={handleRotate}
						>
							{createInvite.isPending ? (
								<Loader2 className="size-4 animate-spin" />
							) : (
								<RefreshCw className="size-4" />
							)}
							重置二维码
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							// 花火无红色系：危险动作走 orange-d 文字（值表 §11.1）
							className={cn(
								"gap-1.5 !text-hh-orange-d",
								HH_BTN_GHOST_SM,
							)}
							disabled={mutating}
							onClick={handleDisable}
						>
							<ShieldOff className="size-4" />
							关闭邀请
						</Button>
					</div>
				</div>
			) : null}
		</div>
	);
}
