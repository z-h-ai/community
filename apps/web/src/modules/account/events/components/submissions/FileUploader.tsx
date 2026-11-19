"use client";

import { config } from "@community/config";
import { uploadWithSignedUrlFallback } from "@community/lib-client/uploads/client";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { FileText, FileUp, Loader2, X } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { HH_CARD_SOFT } from "@/modules/account/events/components/huahuo-events";
import {
	HH_BTN_GHOST_SM,
	HH_BTN_ICON_SM,
} from "@/modules/public/events/submissions/hh-style";

interface FileUploaderProps {
	eventId: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
}

function truncateFileNameMiddle(name: string, max = 32) {
	if (!name) return "";
	if (name.length <= max) return name;
	const dot = name.lastIndexOf(".");
	const hasExt = dot > 0 && dot < name.length - 1;
	const ext = hasExt ? name.slice(dot) : "";
	const base = hasExt ? name.slice(0, dot) : name;
	const reserve = Math.max(
		6,
		Math.min(12, Math.floor((max - ext.length - 1) / 2)),
	);
	const head = base.slice(0, reserve);
	const tail = base.slice(-reserve);
	return `${head}…${tail}${ext}`;
}

export function FileUploader({
	eventId,
	value,
	onChange,
	placeholder,
}: FileUploaderProps) {
	const [isUploading, setIsUploading] = useState(false);
	const [fileName, setFileName] = useState<string>("");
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

			// Validate file size (max 50MB)
			if (file.size > 50 * 1024 * 1024) {
				toast.error("文件大小不能超过 50MB");
				return;
			}

			setIsUploading(true);
			try {
				const fileUrl = await uploadWithSignedUrlFallback({
					file,
					bucket,
					path: buildFilePath(file),
					contentType: file.type || undefined,
					publicEndpoint: config.storage.endpoints.public,
				});
				onChange(fileUrl);
				setFileName(file.name);
				toast.success("文件上传成功");
			} catch (error) {
				console.error("Upload error:", error);
				toast.error(
					error instanceof Error
						? error.message
						: "文件上传失败，请重试",
				);
			} finally {
				setIsUploading(false);
			}
		},
		[bucket, buildFilePath, onChange],
	);

	const handleRemove = useCallback(() => {
		onChange("");
		setFileName("");
	}, [onChange]);

	if (value) {
		return (
			<div
				className={cn(
					HH_CARD_SOFT,
					"flex items-center gap-2 rounded-[16px] px-3 py-2.5",
				)}
			>
				<FileText className="size-5 shrink-0 text-hh-muted" />
				<span
					className="flex-1 truncate text-[13px] text-hh-ink"
					title={fileName || "已上传文件"}
				>
					{fileName
						? truncateFileNameMiddle(fileName, 28)
						: "已上传文件"}
				</span>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className={HH_BTN_ICON_SM}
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
				onChange={handleFileChange}
				disabled={isUploading}
				className="hidden"
				id={`file-upload-${eventId}`}
			/>
			<label htmlFor={`file-upload-${eventId}`}>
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
								<FileUp className="mr-2 size-4" />
								{placeholder || "上传文件"}
							</>
						)}
					</span>
				</Button>
			</label>
		</div>
	);
}
