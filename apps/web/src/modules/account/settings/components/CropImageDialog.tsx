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

		// 图片未成功解码（如 HEIC 在 Chromium/微信内核）时 cropper 可能抛错，
		// toBlob 也可能永不回调——try/catch + 3s 超时兜底 resolve(null)，
		// 让 onCrop(null) 的报错分支能触达用户而不是整个 promise 链静默挂死
		const imageBlob = await Promise.race([
			new Promise<Blob | null>((resolve) => {
				try {
					cropper
						?.getCroppedCanvas({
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
			<DialogContent>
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
