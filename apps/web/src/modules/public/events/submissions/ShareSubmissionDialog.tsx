"use client";

import type React from "react";
import { useMemo, useRef } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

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

import { Copy, Download, Link2, QrCode, Share2 } from "lucide-react";

import {
	HH_BTN_GHOST_SM,
	HH_BTN_ICON_SM,
	HH_MODAL_CONTENT,
	HH_MODAL_DESC,
	HH_MODAL_TITLE,
} from "./hh-style";

// TEAM-QR-01：复制链接 / 下载二维码两个工具导出给队长侧「二维码邀请」弹窗
//（modules/account/events/components/submissions/TeamInviteDialog）复用，避免各写一份。
export async function copyText(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast.success("已复制到剪贴板");
		return;
	} catch (error) {
		console.error("Failed to copy text:", error);
	}

	const textArea = document.createElement("textarea");
	textArea.value = text;
	document.body.appendChild(textArea);
	textArea.focus();
	textArea.select();
	try {
		document.execCommand("copy");
		toast.success("已复制到剪贴板");
	} catch (fallbackError) {
		console.error("Fallback copy failed:", fallbackError);
		toast.error("复制失败");
	} finally {
		document.body.removeChild(textArea);
	}
}

function svgToPngBlob(
	svg: SVGSVGElement,
	{ size, background }: { size: number; background: string },
): Promise<Blob> {
	return new Promise((resolve, reject) => {
		const svgData = new XMLSerializer().serializeToString(svg);
		const canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d");
		const img = new Image();

		canvas.width = size;
		canvas.height = size;

		img.onload = () => {
			if (!ctx) {
				reject(new Error("Canvas context not available"));
				return;
			}
			ctx.fillStyle = background;
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

			canvas.toBlob((blob) => {
				if (!blob) {
					reject(new Error("Failed to create PNG blob"));
					return;
				}
				resolve(blob);
			}, "image/png");
		};

		img.onerror = () => reject(new Error("Failed to load SVG image"));
		img.src = `data:image/svg+xml;base64,${btoa(svgData)}`;
	});
}

async function copyQrCodeAsImage(qrContainer: HTMLDivElement) {
	const svg = qrContainer.querySelector("svg");
	if (!svg) {
		toast.error("二维码生成失败");
		return;
	}

	if (
		!navigator.clipboard ||
		typeof navigator.clipboard.write !== "function" ||
		typeof ClipboardItem === "undefined"
	) {
		toast.error("当前浏览器不支持复制图片，请使用下载二维码");
		return;
	}

	try {
		const blob = await svgToPngBlob(svg, {
			size: 512,
			background: "white",
		});
		await navigator.clipboard.write([
			new ClipboardItem({
				[blob.type]: blob,
			}),
		]);
		toast.success("二维码已复制到剪贴板");
	} catch (error) {
		console.error("Failed to copy QR code:", error);
		toast.error("复制二维码失败，请尝试下载二维码");
	}
}

export function downloadQrCodePng(
	qrContainer: HTMLDivElement,
	fileName: string,
) {
	const svg = qrContainer.querySelector("svg");
	if (!svg) return;

	const svgData = new XMLSerializer().serializeToString(svg);
	const canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d");
	const img = new Image();

	canvas.width = 512;
	canvas.height = 512;

	img.onload = () => {
		if (!ctx) return;
		ctx.fillStyle = "white";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

		const link = document.createElement("a");
		link.download = fileName;
		link.href = canvas.toDataURL("image/png");
		link.click();
		toast.success("二维码已下载");
	};

	img.src = `data:image/svg+xml;base64,${btoa(svgData)}`;
}

interface ShareSubmissionDialogProps {
	shareUrl: string;
	submissionName: string;
	triggerLabel?: string;
	iconOnly?: boolean;
	triggerVariant?: React.ComponentProps<typeof Button>["variant"];
	triggerSize?: React.ComponentProps<typeof Button>["size"];
	triggerClassName?: string;
}

export function ShareSubmissionDialog({
	shareUrl,
	submissionName,
	triggerLabel = "分享",
	iconOnly = false,
	triggerVariant = "outline",
	triggerSize = "default",
	triggerClassName,
}: ShareSubmissionDialogProps) {
	const qrRef = useRef<HTMLDivElement>(null);
	const fileName = useMemo(() => {
		const safeName = submissionName
			.trim()
			.slice(0, 30)
			.replaceAll(/[\\/:*?"<>|]/g, "-");
		return `${safeName || "submission"}-qrcode.png`;
	}, [submissionName]);

	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					variant={triggerVariant}
					size={triggerSize}
					className={triggerClassName}
				>
					{iconOnly ? (
						<Share2 className="h-4 w-4" />
					) : (
						<>
							<Share2 className="h-4 w-4 mr-1.5" />
							{triggerLabel}
						</>
					)}
				</Button>
			</DialogTrigger>
			{/* 弹层规范（值表 §10.6）：24px 圆角 + 30px 内距 + ink 标题 */}
			<DialogContent className={`${HH_MODAL_CONTENT} sm:max-w-md`}>
				<DialogHeader className="!space-y-1.5 !text-left">
					<DialogTitle
						className={`flex items-center gap-2 ${HH_MODAL_TITLE}`}
					>
						<Link2 className="h-5 w-5 text-hh-orange-d" />
						分享作品
					</DialogTitle>
					<DialogDescription className={HH_MODAL_DESC}>
						复制链接，分享给朋友。
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-5">
					<div className="space-y-2">
						<div className="text-[13px] font-semibold text-hh-ink">
							链接
						</div>
						<div className="flex gap-2">
							<Input
								className="!h-10 min-w-0 flex-1 !rounded-[12px] !border-hh-line !bg-hh-fill !text-[13px] !text-hh-ink"
								value={shareUrl}
								readOnly
							/>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className={`shrink-0 ${HH_BTN_ICON_SM}`}
								onClick={() => copyText(shareUrl)}
								disabled={!shareUrl}
								aria-label="复制链接"
							>
								<Copy className="h-4 w-4" />
							</Button>
						</div>
					</div>

					<div className="hidden lg:block space-y-3 border-t pt-4">
						<div className="flex items-center gap-2 text-[13px] font-semibold text-hh-ink">
							<QrCode className="h-4 w-4 text-hh-orange-d" />
							二维码
						</div>

						<div
							ref={qrRef}
							className="mx-auto w-fit rounded-[16px] border border-hh-line bg-white p-4"
						>
							<QRCode
								value={shareUrl || " "}
								size={200}
								className="h-auto max-w-full"
							/>
						</div>

						<div className="flex gap-2">
							<Button
								type="button"
								variant="ghost"
								className={`flex-1 gap-2 ${HH_BTN_GHOST_SM}`}
								onClick={async () => {
									if (!qrRef.current) return;
									await copyQrCodeAsImage(qrRef.current);
								}}
								disabled={!shareUrl}
							>
								<Copy className="h-4 w-4" />
								复制二维码
							</Button>
							<Button
								type="button"
								variant="ghost"
								className={`flex-1 gap-2 ${HH_BTN_GHOST_SM}`}
								onClick={() => {
									if (!qrRef.current) return;
									downloadQrCodePng(qrRef.current, fileName);
								}}
								disabled={!shareUrl}
							>
								<Download className="h-4 w-4" />
								下载二维码
							</Button>
						</div>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
