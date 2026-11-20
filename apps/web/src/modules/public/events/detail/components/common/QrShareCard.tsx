"use client";

import { cn } from "@community/lib-shared/utils";
import { useEffect, useState } from "react";
import QRCode from "react-qr-code";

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

	useEffect(() => {
		setQrValue(`${window.location.origin}${eventHref}`);
	}, [eventHref]);

	const copyLink = async () => {
		if (!qrValue) return;
		try {
			await navigator.clipboard.writeText(qrValue);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2000);
		} catch {
			// 剪贴板不可用（如非安全上下文）：静默，QR 仍是主要出口
		}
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
				</div>
			</div>
		</div>
	);
}
