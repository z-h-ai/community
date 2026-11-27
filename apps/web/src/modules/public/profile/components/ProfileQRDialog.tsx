"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
} from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

interface ProfileQRDialogProps {
	username: string;
	open: boolean;
	onClose: () => void;
}

export function ProfileQRDialog({
	username,
	open,
	onClose,
}: ProfileQRDialogProps) {
	const [isMobile, setIsMobile] = useState(false);

	useEffect(() => {
		const checkMobile = () => setIsMobile(window.innerWidth <= 768);
		checkMobile();
		window.addEventListener("resize", checkMobile);
		return () => window.removeEventListener("resize", checkMobile);
	}, []);

	useEffect(() => {
		if (open && isMobile) {
			document.body.style.overflow = "hidden";
			return () => {
				document.body.style.overflow = "";
			};
		}
	}, [open, isMobile]);

	if (!open || !username) return null;

	const profileUrl =
		typeof window !== "undefined"
			? `${window.location.origin}/u/${username}`
			: "";

	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(profileUrl);
			toast.success("链接已复制");
		} catch {
			toast.error("复制失败");
		}
	};

	if (isMobile) {
		return (
			<div className="fixed inset-0 z-50 flex flex-col bg-hh-surface">
				<div className="flex items-center justify-between border-b border-hh-line p-4">
					<h3 className="text-base leading-[1.4] font-bold text-hh-ink">
						个人名片二维码
					</h3>
					<Button
						variant="ghost"
						size="sm"
						onClick={onClose}
						className="p-2"
					>
						<X className="h-5 w-5" />
					</Button>
				</div>
				<div className="flex-1 flex flex-col justify-center items-center p-6 space-y-6">
					<div className="rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh">
						<QRCode
							value={profileUrl}
							size={Math.min(
								typeof window !== "undefined"
									? window.innerWidth - 120
									: 300,
								300,
							)}
							level="M"
						/>
					</div>
					<div className="text-center space-y-4">
						<div>
							<p className="mb-2 text-sm leading-[1.6] text-hh-muted">
								扫码查看我的个人主页
							</p>
							<code className="rounded-[8px] bg-hh-fill px-2.5 py-1 font-brand text-sm text-hh-ink">
								@{username}
							</code>
						</div>
						<div className="space-y-2">
							<Button
								onClick={copyLink}
								className={cn(HH_BTN_PRIMARY, "w-full")}
							>
								复制链接
							</Button>
							<Button
								variant="outline"
								onClick={onClose}
								className={cn(HH_BTN_GHOST, "w-full")}
							>
								关闭
							</Button>
						</div>
					</div>
				</div>
			</div>
		);
	}

	return (
		<>
			<div
				className="fixed inset-0 z-40 bg-[var(--hh-scrim)]"
				onClick={onClose}
			/>
			{/* MODAL-FIT-R1 确认/展示类 → md 档 448（本分支仅 isMobile=false 即 ≥769px 视口渲染；w-[calc(100%-2rem)] 冗余防溢出） */}
			<div className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh-lg">
				<div className="flex justify-center mb-4">
					<div className="rounded-[14px] border border-hh-line bg-hh-bg p-3">
						<QRCode value={profileUrl} size={240} level="M" />
					</div>
				</div>
				<div className="text-center mb-4">
					<p className="mb-2 text-sm leading-[1.6] text-hh-muted">
						个人名片二维码
					</p>
					<code className="rounded-[8px] bg-hh-fill px-2.5 py-1 font-brand text-sm text-hh-ink">
						@{username}
					</code>
				</div>
				<div className="flex gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={copyLink}
						className={cn(HH_BTN_PRIMARY, HH_BTN_SM, "flex-1")}
					>
						复制链接
					</Button>
					<Button
						variant="outline"
						size="sm"
						onClick={onClose}
						className={cn(HH_BTN_GHOST, HH_BTN_SM, "flex-1")}
					>
						关闭
					</Button>
				</div>
			</div>
		</>
	);
}
