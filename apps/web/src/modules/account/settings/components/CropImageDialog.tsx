"use client";

import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { useMemo, useRef } from "react";
import type { ReactCropperElement } from "react-cropper";
import Cropper from "react-cropper";
import { waitForCropDecode } from "./crop-image-decode";

export function CropImageDialog({
	image,
	open,
	onOpenChange,
	onCrop,
	aspectRatio = 1,
	maxWidth = 256,
	maxHeight = 256,
}: {
	image: File | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCrop: (croppedImage: Blob | null) => void;
	aspectRatio?: number;
	maxWidth?: number;
	maxHeight?: number;
}) {
	const cropperRef = useRef<ReactCropperElement>(null);

	const getCroppedImage = async () => {
		const cropper = cropperRef.current?.cropper;
		if (!cropper) {
			return null;
		}

		// cropperjs 运行时属性（d.ts 未导出）：ready=源图解码完成可裁剪；
		// image 在源图加载失败（如 HEIC 在 Chromium/微信内核）时被 stop()
		// 置 null
		const runtime = cropper as typeof cropper & {
			ready?: boolean;
			image?: HTMLImageElement | null;
		};

		// DEF-ACCOUNT-008（B3）：解码状态确定性收敛（原实现靠 try/catch +
		// 3s toBlob 超时 race，慢解码的可解码图会被误报「格式无法解析」，
		// 失败图则干等 3s）——已解码直接裁剪；已判加载失败立即 null；
		// 慢解码等待至多 5s 后正常裁剪；超时仍未就绪走 null 明确报错兜底
		const decoded = await waitForCropDecode({
			isDecoded: () => Boolean(runtime.ready && runtime.image),
			hasFailed: () => runtime.image == null,
		});
		if (!decoded) {
			return null;
		}

		// 解码完成后 toBlob 仍可能挂死——保留超时兜底 resolve(null)，让
		// onCrop(null) 的报错分支能触达用户而不是整个 promise 链静默挂死
		const imageBlob = await Promise.race([
			new Promise<Blob | null>((resolve) => {
				try {
					cropper
						.getCroppedCanvas({
							maxWidth,
							maxHeight,
						})
						.toBlob(resolve);
				} catch {
					resolve(null);
				}
			}),
			new Promise<Blob | null>((resolve) =>
				setTimeout(() => resolve(null), 3000),
			),
		]);

		return imageBlob;
	};

	const imageSrc = useMemo(
		() => image && URL.createObjectURL(image),
		[image],
	);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* MODAL-FIT-R1：预览类定档 2xl；竖图裁剪画布随宽度撑高，桌面限高内滚兜底 */}
			<DialogContent className="sm:max-w-2xl lg:max-h-[88vh] lg:overflow-y-auto">
				<DialogHeader>
					<DialogTitle />
				</DialogHeader>
				<div>
					{imageSrc && (
						<Cropper
							src={imageSrc}
							style={{ width: "100%" }}
							initialAspectRatio={aspectRatio}
							aspectRatio={aspectRatio}
							guides={true}
							ref={cropperRef}
						/>
					)}
				</div>
				<DialogFooter>
					<Button
						onClick={async () => {
							onCrop(await getCroppedImage());
							onOpenChange(false);
						}}
					>
						Save
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
