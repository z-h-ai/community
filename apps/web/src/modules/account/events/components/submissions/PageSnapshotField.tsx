"use client";

import { Camera, ImageUp, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
	isScreenCaptureSupported,
	pickImageFromClipboard,
	validatePageSnapshotFile,
} from "@/features/event-submissions/page-snapshot-utils";
import type { SubmissionPageSnapshot } from "@/features/event-submissions/types";
import { useScreenCapture } from "@/features/event-submissions/use-screen-capture";
import { HH_REQUIRED_STAR } from "@/modules/account/events/components/submissions/huahuo-submissions";
import {
	HH_BTN_GHOST_SM,
	HH_BTN_PRIMARY,
	HH_MODAL_CONTENT,
	HH_MODAL_DESC,
	HH_MODAL_HEADER,
	HH_MODAL_TITLE,
} from "@/modules/public/events/submissions/hh-style";
import { config } from "@community/config";
import { uploadWithSignedUrlFallback } from "@community/lib-client/uploads/client";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { HH_DROP_ZONE, HH_DROP_ZONE_ACTIVE } from "./huahuo-submissions";

/**
 * 网页快照字段（add-event-submission-showcase §9/§10，tasks 4.4–4.6）：
 * 支持的浏览器提供「一键截取页面快照」（getDisplayMedia 取一帧）；所有环境
 * 都有上传/拖拽/粘贴兜底。截取或选图后先弹确认框，点「使用这张快照」才上传
 * 并落值。粘贴只在本组件内监听，不改其他上传组件。
 */

interface PageSnapshotFieldProps {
	eventId: string;
	value: SubmissionPageSnapshot | null;
	onChange: (value: SubmissionPageSnapshot | null) => void;
	disabled?: boolean;
	/** HH-ITER-R1-A6：创建投稿时快照必填（编辑态不强制） */
	required?: boolean;
}

interface PendingSnapshot {
	file: File;
	source: "capture" | "upload";
	previewUrl: string;
	width: number | null;
	height: number | null;
	capturedAt: string | null;
}

function readImageSize(url: string): Promise<{
	width: number;
	height: number;
}> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () =>
			resolve({
				width: image.naturalWidth,
				height: image.naturalHeight,
			});
		image.onerror = () => reject(new Error("无法读取图片尺寸"));
		image.src = url;
	});
}

/** 「2026-12-05 14:30」式本地时间；无法解析返回空串 */
function formatSnapshotTime(iso: string | null): string {
	if (!iso) return "";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
		date.getDate(),
	)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function PageSnapshotField({
	eventId,
	value,
	onChange,
	disabled = false,
	required = false,
}: PageSnapshotFieldProps) {
	const { captureScreenFrame } = useScreenCapture();
	const [captureSupported, setCaptureSupported] = useState(false);
	const [isCapturing, setIsCapturing] = useState(false);
	const [isUploading, setIsUploading] = useState(false);
	const [isDragOver, setIsDragOver] = useState(false);
	const [pending, setPending] = useState<PendingSnapshot | null>(null);
	const rootRef = useRef<HTMLDivElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	// 支持性放到 effect 里判断：SSR 与客户端首帧渲染保持一致（不显示截取
	// 按钮），挂载后再放开，避免 hydration 差异。
	useEffect(() => {
		setCaptureSupported(isScreenCaptureSupported());
	}, []);

	const releasePending = useCallback(() => {
		setPending((current) => {
			if (current) {
				URL.revokeObjectURL(current.previewUrl);
			}
			return null;
		});
	}, []);

	// 带预览的 object URL 在替换或组件卸载时回收（卸载路径不走 releasePending）
	useEffect(() => {
		if (!pending) return;
		const previewUrl = pending.previewUrl;
		return () => {
			URL.revokeObjectURL(previewUrl);
		};
	}, [pending]);

	const buildPending = useCallback(
		async (
			file: File,
			source: "capture" | "upload",
			options?: {
				capturedAt?: Date;
				width?: number | null;
				height?: number | null;
			},
		) => {
			const previewUrl = URL.createObjectURL(file);
			let width =
				options?.width !== undefined && options?.width !== null
					? options.width
					: null;
			let height =
				options?.height !== undefined && options?.height !== null
					? options.height
					: null;
			if (width === null || height === null) {
				try {
					const size = await readImageSize(previewUrl);
					width = size.width;
					height = size.height;
				} catch {
					// 尺寸读不出来就存 null（服务端允许 null）
				}
			}
			setPending({
				file,
				source,
				previewUrl,
				width,
				height,
				capturedAt: (options?.capturedAt ?? new Date()).toISOString(),
			});
		},
		[],
	);

	const handleCapture = useCallback(async () => {
		if (disabled || isCapturing || isUploading) return;
		setIsCapturing(true);
		try {
			const frame = await captureScreenFrame();
			// null = 用户取消浏览器弹窗或环境不支持：静默返回，不报错
			if (!frame) return;
			const file = new File(
				[frame.blob],
				`page-snapshot.${frame.blob.type === "image/png" ? "png" : "jpg"}`,
				{ type: frame.blob.type || "image/jpeg" },
			);
			await buildPending(file, "capture", {
				capturedAt: frame.capturedAt,
				width: frame.width,
				height: frame.height,
			});
		} catch (error) {
			console.error("Page snapshot capture failed:", error);
			toast.error("截取失败，请重试");
		} finally {
			setIsCapturing(false);
		}
	}, [buildPending, captureScreenFrame, disabled, isCapturing, isUploading]);

	const handleFileSelected = useCallback(
		(file: File | null | undefined) => {
			if (disabled || isUploading || !file) return;
			const error = validatePageSnapshotFile(file);
			if (error) {
				toast.error(error);
				return;
			}
			void buildPending(file, "upload");
		},
		[buildPending, disabled, isUploading],
	);

	const handleInputChange = useCallback(
		(event: React.ChangeEvent<HTMLInputElement>) => {
			const file = event.target.files?.[0];
			// 先清空 value，同一文件才能再次选择
			event.target.value = "";
			handleFileSelected(file);
		},
		[handleFileSelected],
	);

	const handleDrop = useCallback(
		(event: React.DragEvent<HTMLDivElement>) => {
			event.preventDefault();
			setIsDragOver(false);
			if (disabled || isUploading) return;
			handleFileSelected(event.dataTransfer.files?.[0]);
		},
		[disabled, handleFileSelected, isUploading],
	);

	// 粘贴只在快照区域生效：区域获得焦点（点击后 tabIndex 可聚焦）时，
	// 粘贴事件冒泡到这里，取第一张图片
	useEffect(() => {
		const node = rootRef.current;
		if (!node || disabled) return;
		const handlePaste = (event: ClipboardEvent) => {
			if (isUploading) return;
			const file = pickImageFromClipboard(event.clipboardData);
			if (!file) return;
			event.preventDefault();
			handleFileSelected(file);
		};
		node.addEventListener("paste", handlePaste);
		return () => node.removeEventListener("paste", handlePaste);
	}, [disabled, handleFileSelected, isUploading]);

	const handleConfirm = useCallback(async () => {
		if (!pending || isUploading) return;
		setIsUploading(true);
		try {
			const file = pending.file;
			// key 由服务端按用途分配（自报 path 可指向他人已有对象覆盖）
			const fileUrl = await uploadWithSignedUrlFallback({
				file,
				request: {
					purpose: "page-snapshot",
					eventId,
					contentType: file.type,
					filename: file.name,
				},
				publicEndpoint: config.storage.endpoints.public,
			});
			onChange({
				url: fileUrl,
				capturedAt: pending.capturedAt,
				width: pending.width,
				height: pending.height,
				source: pending.source,
			});
			releasePending();
		} catch (error) {
			console.error("Page snapshot upload failed:", error);
			toast.error(
				error instanceof Error ? error.message : "快照上传失败，请重试",
			);
		} finally {
			setIsUploading(false);
		}
	}, [eventId, isUploading, onChange, pending, releasePending]);

	const busy = disabled || isCapturing || isUploading;
	const confirmRecaptureByCapture =
		pending?.source === "capture" && captureSupported;
	const confirmRecaptureLabel = confirmRecaptureByCapture
		? "重新截取"
		: "重新选择";
	const cardTimeLabel = value
		? `${value.source === "upload" ? "上传于" : "截取于"} ${
				formatSnapshotTime(value.capturedAt) || "未知时间"
			}`
		: "";

	const openFilePicker = useCallback(() => {
		if (busy) return;
		fileInputRef.current?.click();
	}, [busy]);

	return (
		<div ref={rootRef} className="space-y-2">
			<p className="text-xs leading-[1.6] text-hh-muted">
				截取作品页面的一张画面，用于投屏展示
				{required && <span className={HH_REQUIRED_STAR}>*必填</span>}
			</p>

			{/* 文件选择入口：所有环境都有（隐藏 input 供卡片态「重新选择」复用） */}
			<input
				ref={fileInputRef}
				type="file"
				accept="image/*"
				data-testid="page-snapshot-input"
				className="hidden"
				onChange={handleInputChange}
				disabled={busy}
			/>

			{value ? (
				// 卡片态也作为拖拽/粘贴目标（可聚焦后 paste 才会冒泡到根节点）；
				// 键盘 Enter/空格与点击空白区域等效于「重新选择」
				<div
					data-testid="page-snapshot-card"
					role="button"
					tabIndex={0}
					className={cn(
						// 窄屏（手机、弹窗内）放不下一行时，操作按钮整体换到下一行
						"flex flex-wrap items-center gap-3 rounded-[16px] border border-hh-line bg-hh-fill p-3",
						isDragOver && HH_DROP_ZONE_ACTIVE,
					)}
					onDragOver={(event) => {
						event.preventDefault();
						setIsDragOver(true);
					}}
					onDragLeave={() => setIsDragOver(false)}
					onDrop={handleDrop}
					onKeyDown={(event) => {
						if (
							(event.key === "Enter" || event.key === " ") &&
							event.target === event.currentTarget
						) {
							event.preventDefault();
							openFilePicker();
						}
					}}
				>
					<img
						src={value.url}
						alt="网页快照"
						className="h-16 w-28 shrink-0 rounded-[10px] border border-hh-line object-cover"
					/>
					{/* 文字块保底宽度：否则三个操作按钮会把尺寸 / 时间挤成竖排 */}
					<div className="min-w-44 flex-1">
						<p className="text-[13px] leading-[1.6] text-hh-ink">
							{value.width && value.height
								? `${value.width} × ${value.height}`
								: "网页快照"}
						</p>
						<p className="mt-0.5 text-xs leading-[1.6] text-hh-muted">
							{cardTimeLabel}
						</p>
					</div>
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						{/* 支持截取的环境不论当前快照来源都提供「重新截取」，
							次级「重新选择」保留文件上传兜底 */}
						{captureSupported && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className={HH_BTN_GHOST_SM}
								disabled={busy}
								onClick={() => void handleCapture()}
							>
								<RefreshCw className="mr-1.5 size-3.5" />
								{isCapturing ? "截取中…" : "重新截取"}
							</Button>
						)}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={HH_BTN_GHOST_SM}
							disabled={busy}
							onClick={() => openFilePicker()}
						>
							<ImageUp className="mr-1.5 size-3.5" />
							重新选择
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={HH_BTN_GHOST_SM}
							disabled={busy}
							onClick={() => onChange(null)}
						>
							<Trash2 className="mr-1.5 size-3.5" />
							移除
						</Button>
					</div>
				</div>
			) : (
				<div className="space-y-2">
					{captureSupported && (
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
							<Button
								type="button"
								variant="secondary"
								size="sm"
								className={HH_BTN_GHOST_SM}
								disabled={busy}
								onClick={() => void handleCapture()}
							>
								{isCapturing ? (
									<Loader2 className="mr-1.5 size-3.5 animate-spin" />
								) : (
									<Camera className="mr-1.5 size-3.5" />
								)}
								{isCapturing
									? "等待选择窗口…"
									: "一键截取页面快照"}
							</Button>
							<span className="text-xs leading-[1.6] text-hh-muted">
								选择开着作品页面的标签页
							</span>
						</div>
					)}
					<div
						role="button"
						tabIndex={0}
						className={cn(
							HH_DROP_ZONE,
							isDragOver && HH_DROP_ZONE_ACTIVE,
							busy && "pointer-events-none opacity-60",
						)}
						onClick={() => openFilePicker()}
						onKeyDown={(event) => {
							if (event.key === "Enter" || event.key === " ") {
								event.preventDefault();
								openFilePicker();
							}
						}}
						onDragOver={(event) => {
							event.preventDefault();
							setIsDragOver(true);
						}}
						onDragLeave={() => setIsDragOver(false)}
						onDrop={handleDrop}
					>
						{isUploading ? (
							<span className="inline-flex items-center gap-2 text-[13px] font-semibold text-hh-ink">
								<Loader2 className="size-4 animate-spin" />
								正在上传快照…
							</span>
						) : (
							<span className="inline-flex items-center gap-2 text-[13px] font-semibold text-hh-ink">
								<ImageUp className="size-4" />
								上传、拖拽或粘贴截图
							</span>
						)}
					</div>
				</div>
			)}

			<Dialog
				open={Boolean(pending)}
				onOpenChange={(open) => {
					if (!open && !isUploading) {
						releasePending();
					}
				}}
			>
				<DialogContent className={cn(HH_MODAL_CONTENT, "sm:max-w-xl")}>
					<DialogHeader className={HH_MODAL_HEADER}>
						<DialogTitle className={HH_MODAL_TITLE}>
							使用这张快照？
						</DialogTitle>
						<DialogDescription className={HH_MODAL_DESC}>
							{pending?.source === "capture"
								? "刚截取的画面将随作品保存，用于投屏展示。"
								: "这张截图将随作品保存，用于投屏展示。"}
						</DialogDescription>
					</DialogHeader>
					{pending && (
						<img
							src={pending.previewUrl}
							alt="快照预览"
							className="max-h-[50vh] w-full rounded-[16px] border border-hh-line object-contain"
						/>
					)}
					<div className="mt-4 flex flex-wrap items-center justify-end gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={HH_BTN_GHOST_SM}
							disabled={isUploading}
							onClick={() => {
								const byCapture = confirmRecaptureByCapture;
								releasePending();
								if (byCapture) {
									void handleCapture();
								} else {
									openFilePicker();
								}
							}}
						>
							<RefreshCw className="mr-1.5 size-3.5" />
							{confirmRecaptureLabel}
						</Button>
						<Button
							type="button"
							className={HH_BTN_PRIMARY}
							disabled={isUploading}
							onClick={() => void handleConfirm()}
						>
							{isUploading && (
								<Loader2 className="mr-2 size-4 animate-spin" />
							)}
							使用这张快照
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
