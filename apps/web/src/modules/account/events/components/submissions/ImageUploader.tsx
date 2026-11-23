"use client";

import {
	HH_BTN_GHOST_SM,
	HH_BTN_ICON_SM,
} from "@/modules/public/events/submissions/hh-style";
import { config } from "@community/config";
import { uploadWithSignedUrlFallback } from "@community/lib-client/uploads/client";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { ImagePlus, Loader2, X } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

interface ImageUploaderProps {
	eventId: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
}

export function ImageUploader({
	eventId,
	value,
	onChange,
	placeholder,
}: ImageUploaderProps) {
	const [isUploading, setIsUploading] = useState(false);
	const bucket = config.storage.bucketNames.public;

	const buildFilePath = useCallback(
		(file: File) => {
			const ext = (() => {
				const dot = file.name.lastIndexOf(".");
				return dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
			})();
			const unique = `${eventId}-${Date.now()}-${Math.random()
				.toString(36)
				.slice(2, 8)}`;
			return `events/${eventId}/custom-fields/${unique}${ext}`;
		},
		[eventId],
	);

	const handleFileChange = useCallback(
		async (e: React.ChangeEvent<HTMLInputElement>) => {
			const file = e.target.files?.[0];
			if (!file) return;

			// Validate file type
			if (!file.type.startsWith("image/")) {
				toast.error("请上传图片文件");
				return;
			}

			// Validate file size (max 10MB)
			if (file.size > 10 * 1024 * 1024) {
				toast.error("图片大小不能超过 10MB");
				return;
			}

			setIsUploading(true);
			try {
				const fileUrl = await uploadWithSignedUrlFallback({
					file,
					bucket,
					path: buildFilePath(file),
					contentType: file.type,
					publicEndpoint: config.storage.endpoints.public,
				});
				onChange(fileUrl);
				toast.success("图片上传成功");
			} catch (error) {
				console.error("Upload error:", error);
				toast.error(
					error instanceof Error
						? error.message
						: "图片上传失败，请重试",
				);
			} finally {
				setIsUploading(false);
			}
		},
		[bucket, buildFilePath, onChange],
	);

	const handleRemove = useCallback(() => {
		onChange("");
	}, [onChange]);

	if (value) {
		return (
			<div className="relative inline-block">
				<img
					src={value}
					alt="Uploaded"
					className="max-h-[200px] max-w-[200px] rounded-[16px] border border-hh-line object-cover"
				/>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className={cn(
						HH_BTN_ICON_SM,
						"absolute -top-2 -right-2 bg-hh-surface shadow-hh hover:!text-hh-orange-d",
					)}
					onClick={handleRemove}
				>
					<X className="size-4" />
				</Button>
			</div>
		);
	}

	return (
		<div className="flex items-center gap-2">
			<Input
				type="file"
				accept="image/*"
				onChange={handleFileChange}
				disabled={isUploading}
				className="hidden"
				id={`image-upload-${eventId}`}
			/>
			<label htmlFor={`image-upload-${eventId}`}>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={isUploading}
					className={HH_BTN_GHOST_SM}
					asChild
				>
					<span className="cursor-pointer">
						{isUploading ? (
							<>
								<Loader2 className="mr-2 size-4 animate-spin" />
								上传中...
							</>
						) : (
							<>
								<ImagePlus className="mr-2 size-4" />
								{placeholder || "上传图片"}
							</>
						)}
					</span>
				</Button>
			</label>
		</div>
	);
}
