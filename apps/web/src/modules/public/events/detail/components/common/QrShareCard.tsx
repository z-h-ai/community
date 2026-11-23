"use client";

import { cn } from "@community/lib-shared/utils";
import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import { HH_CARD } from "../../hh-style";

/**
 * EV-2（T-EVENTS-V31-02）：详情页右栏常驻 QR 分享卡
 * （原型 event.js rail `.qr-mini`：QR 白底圆角 + 「拉朋友一起来 /
 * 扫码直达这一场」+ 复制链接按钮）。复用 G-10 成功弹窗 QR 卡语言
 * （react-qr-code、92px 白底圆角容器）。
 *
 * 仅桌面右栏渲染（右栏容器 hidden lg:block），移动端不新增悬浮层、
 * 分享能力收敛进现有分享入口。
 */
export function QrShareCard({ eventHref }: { eventHref: string }) {
	// 挂载后才拼 origin（SSR 输出确定，避免水合不一致；SSR 期渲染白底占位）
	const [qrValue, setQrValue] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);
	// EV-5（T-EVENTS-V32-03）：复制全面失败时的手抄兜底态
	const [copyFailed, setCopyFailed] = useState(false);

	useEffect(() => {
		setQrValue(`${window.location.origin}${eventHref}`);
	}, [eventHref]);

	const copyLink = async () => {
		if (!qrValue) return;
		// navigator.clipboard 仅 secure context（https/localhost）暴露，http
		// 公网下为 undefined——V32-03 背景诊断：公网点击无任何反应。降级链：
		// Clipboard API → textarea+execCommand → 展示链接文本手抄。
		if (navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(qrValue);
				markCopied();
				return;
			} catch {
				// 权限被拒/写入失败：落到 legacy 方案
			}
		}
		try {
			const helper = document.createElement("textarea");
			helper.value = qrValue;
			helper.setAttribute("readonly", "");
			helper.style.position = "fixed";
			helper.style.opacity = "0";
			document.body.appendChild(helper);
			helper.select();
			const ok = document.execCommand("copy");
			document.body.removeChild(helper);
			if (!ok) throw new Error("execCommand copy failed");
			markCopied();
		} catch {
			setCopyFailed(true);
			window.setTimeout(() => setCopyFailed(false), 8000);
			toast.error("复制失败，请手动复制下方链接");
		}
	};

	const markCopied = () => {
		setCopied(true);
		toast.success("链接已复制");
		window.setTimeout(() => setCopied(false), 2000);
	};

	return (
		<div className={cn(HH_CARD, "p-4")} data-testid="qr-share-card">
			<div className="flex items-center gap-3.5">
				<div className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-hh">
					{qrValue ? (
						<QRCode
							value={qrValue}
							size={80}
							style={{ width: "100%" }}
						/>
					) : null}
				</div>
				<div className="min-w-0">
					<p className="text-[14px] font-bold text-hh-ink">
						拉朋友一起来
					</p>
					<p className="mt-0.5 mb-2 text-[12px] text-hh-muted">
						扫码直达这一场
					</p>
					<button
						type="button"
						onClick={copyLink}
						data-testid="qr-copy-link"
						className="!h-8 !rounded-full !border-transparent !bg-hh-ink !px-3.5 !text-[13px] !font-semibold !text-hh-white transition-colors hover:!bg-hh-ink-2"
					>
						{copied ? "已复制 ✓" : "复制链接"}
					</button>
					{/* EV-5：程序化复制全部失败时展示链接文本供手抄（select-all 点击即全选） */}
					{copyFailed && qrValue ? (
						<p
							data-testid="qr-copy-link-fallback"
							className="mt-2 max-w-[190px] select-all rounded-[10px] bg-hh-fill px-2 py-1.5 text-[11px] leading-[1.5] break-all text-hh-muted"
						>
							{qrValue}
						</p>
					) : null}
				</div>
			</div>
		</div>
	);
}
