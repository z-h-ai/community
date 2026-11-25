"use client";

import { useToast } from "@/hooks/use-toast";
import { HH_BTN_DANGER } from "@/modules/account/profile/components/huahuo-profile";
import { useSignedUploadUrlMutation } from "@account/shared/lib/api";
import { config } from "@community/config";
import { requestImageModeration } from "@community/lib-client/content-moderation/client";
import {
	toModerationUrl,
	toStorageDisplayUrl,
} from "@/modules/shared/lib/storage-url";
import { cn } from "@community/lib-shared/utils";
import { Spinner } from "@community/ui/shared/Spinner";
import { Button } from "@community/ui/ui/button";
import { Image as ImageIcon, Upload, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { v4 as uuid } from "uuid";

interface WechatQrCodeUploadProps {
	userId: string;
	currentQrCode?: string | null;
	onSuccess: (imageUrl: string) => void;
	onRemove: () => void;
	disabled?: boolean;
}

export function WechatQrCodeUpload({
	userId,
	currentQrCode,
	onSuccess,
	onRemove,
	disabled = false,
}: WechatQrCodeUploadProps) {
	const [uploading, setUploading] = useState(false);
	const [preview, setPreview] = useState<string | null>(null);
	const { toast } = useToast();
	const getSignedUploadUrlMutation = useSignedUploadUrlMutation();

	const uploadFile = useCallback(
		async (file: File) => {
			if (!file) return;

			setUploading(true);
			try {
				// Generate unique filename
				const extension = file.name.split(".").pop() || "jpg";
				const path = `wechat-qr/${userId}-${uuid()}.${extension}`;

				// Get signed upload URL
				const { signedUrl, publicUrl } =
					await getSignedUploadUrlMutation.mutateAsync({
						path,
						bucket: config.storage.bucketNames.public,
						contentType: file.type,
					});

				// Upload file to S3
				const response = await fetch(signedUrl, {
					method: "PUT",
					body: file,
					headers: {
						"Content-Type": file.type,
					},
				});

				if (!response.ok) {
					throw new Error("Failed to upload image");
				}

				// S3ACCT-1：审核预检 URL 用签名接口回传的 publicUrl（local
				// driver 是同源回读路由），不再拼 COS 域导致审核拉取 404
				await requestImageModeration(
					toModerationUrl(
						publicUrl,
						config.storage.bucketNames.public,
						path,
					),
					"content",
				);

				// Success - return the display URL（local driver 同源回读路径，
				// S3 driver COS 绝对地址），与回显/入库剥前缀口径一致
				onSuccess(publicUrl ?? path);
				// Clean up preview after successful upload
				if (preview) {
					URL.revokeObjectURL(preview);
				}
				setPreview(null);

				toast({
					title: "上传成功",
					description: "微信二维码已上传",
				});
			} catch (error) {
				console.error("Upload error:", error);
				// Clean up preview on error
				if (preview) {
					URL.revokeObjectURL(preview);
					setPreview(null);
				}
				toast({
					title: "上传失败",
					description:
						error instanceof Error ? error.message : "请重试",
				});
			} finally {
				setUploading(false);
			}
		},
		[userId, getSignedUploadUrlMutation, onSuccess, toast],
	);

	const { getRootProps, getInputProps, isDragActive } = useDropzone({
		onDrop: (acceptedFiles) => {
			const file = acceptedFiles[0];
			if (file) {
				// Create preview
				const previewUrl = URL.createObjectURL(file);
				setPreview(previewUrl);

				// Upload file
				uploadFile(file);
			}
		},
		accept: {
			"image/png": [".png"],
			"image/jpeg": [".jpg", ".jpeg"],
			"image/webp": [".webp"],
		},
		multiple: false,
		disabled: disabled || uploading,
	});

	const handleRemove = useCallback(() => {
		if (preview) {
			URL.revokeObjectURL(preview);
			setPreview(null);
		}
		onRemove();
	}, [preview, onRemove]);

	// Clean up preview URL on unmount
	useEffect(() => {
		return () => {
			if (preview) {
				URL.revokeObjectURL(preview);
			}
		};
	}, [preview]);

	// S3ACCT-2：回显 URL 统一口径——同源回读相对路径（local driver）与
	// 绝对 URL 原样，裸存储 path 才拼 storage public 端点（S3 语义）
	const displayImage = preview || toStorageDisplayUrl(currentQrCode);

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<div>
					<label className="text-sm font-medium">微信二维码</label>
					<p className="text-xs text-muted-foreground mt-1">
						上传您的微信二维码，仅在互相关注时显示给对方，确保隐私安全
					</p>
				</div>
				{displayImage && !uploading && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={handleRemove}
						disabled={disabled}
						// AC-17：destructive 红系 → 值表 §11.4 危险动作文字
						// orange-d（花火无红色系）
						className={cn(HH_BTN_DANGER, "hover:text-hh-orange-d")}
					>
						<X className="h-4 w-4 mr-1" />
						删除
					</Button>
				)}
			</div>

			{displayImage ? (
				<div className="relative">
					<div className="w-48 h-48 mx-auto border rounded-lg overflow-hidden bg-muted">
						<img
							src={displayImage}
							alt="微信二维码"
							className="w-full h-full object-contain"
						/>
					</div>
					{uploading && (
						<div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-lg">
							<Spinner className="h-6 w-6" />
						</div>
					)}
				</div>
			) : (
				<div
					{...getRootProps()}
					className={`
						w-48 h-48 mx-auto border-2 border-dashed rounded-lg 
						flex flex-col items-center justify-center cursor-pointer
						transition-colors hover:bg-muted/50
						${isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25"}
						${disabled || uploading ? "cursor-not-allowed opacity-50" : ""}
					`}
				>
					<input {...getInputProps()} />
					{uploading ? (
						<Spinner className="h-8 w-8 text-muted-foreground" />
					) : (
						<>
							<div className="flex flex-col items-center gap-2">
								<ImageIcon className="h-8 w-8 text-muted-foreground" />
								<div className="text-center">
									<p className="text-sm font-medium">
										{isDragActive
											? "放下图片文件"
											: "上传二维码"}
									</p>
									<p className="text-xs text-muted-foreground">
										拖拽或点击选择图片
									</p>
								</div>
							</div>
							<div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
								<Upload className="h-3 w-3" />
								支持 PNG, JPG, WEBP
							</div>
						</>
					)}
				</div>
			)}
		</div>
	);
}
