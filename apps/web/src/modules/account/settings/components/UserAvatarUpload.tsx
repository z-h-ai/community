"use client";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { useSession } from "@account/auth/hooks/use-session";
import { useSignedUploadUrlMutation } from "@account/shared/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { requestImageModeration } from "@community/lib-client/content-moderation/client";
import { toModerationUrl } from "@/modules/shared/lib/storage-url";
import { Spinner } from "@community/ui/shared/Spinner";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { v4 as uuid } from "uuid";
import { CropImageDialog } from "./CropImageDialog";

export function UserAvatarUpload({
	onSuccess,
	onError,
}: {
	onSuccess: () => void;
	onError?: (message?: string) => void;
}) {
	const { user, reloadSession } = useSession();
	const [uploading, setUploading] = useState(false);
	const [cropDialogOpen, setCropDialogOpen] = useState(false);
	const [image, setImage] = useState<File | null>(null);

	const getSignedUploadUrlMutation = useSignedUploadUrlMutation();

	const { getRootProps, getInputProps } = useDropzone({
		onDrop: (acceptedFiles) => {
			setImage(acceptedFiles[0]);
			setCropDialogOpen(true);
		},
		accept: {
			"image/png": [".png"],
			"image/jpeg": [".jpg", ".jpeg"],
			// iPhone 相册「保留原片」/文件 App 选片时是真 HEIC，iOS Safari 可解码；
			// 不支持的浏览器（Chromium/微信内核）由 onCrop 空图兜底提示
			"image/heic": [".heic"],
			"image/heif": [".heif"],
		},
		multiple: false,
	});

	if (!user) {
		return null;
	}
	const onCrop = async (croppedImageData: Blob | null) => {
		if (!croppedImageData) {
			// 图片解码失败（如 HEIC 在 Chromium/微信内核）：原先静默 return，
			// 用户看到的是「点了没反应」，改为明确报错
			onError?.("图片格式无法解析，请换用 JPG 或 PNG 格式");
			return;
		}

		setUploading(true);
		try {
			const path = `${user.id}-${uuid()}.png`;
			const { signedUrl, publicUrl } =
				await getSignedUploadUrlMutation.mutateAsync({
					path,
					bucket: config.storage.bucketNames.public,
				});

			const response = await fetch(signedUrl, {
				method: "PUT",
				body: croppedImageData,
				headers: {
					"Content-Type": "image/png",
				},
			});

			if (!response.ok) {
				throw new Error("Failed to upload image");
			}

			// S3ACCT-1：审核预检 URL 用签名接口回传的 publicUrl（local driver
			// 是同源回读路由），不再拼 COS 域导致审核拉取 404
			await requestImageModeration(
				toModerationUrl(
					publicUrl,
					config.storage.bucketNames.public,
					path,
				),
				"avatar",
			);

			const { error } = await authClient.updateUser({
				// 存 publicUrl（local driver 为 /api/uploads/file 同源回读路径，
				// S3 driver 为 COS 绝对 URL）而非纯 path：toStorageDisplayUrl
				// 只识别 http//与 / 开头，纯 path 会被拼回 S3 endpoint 导致
				// local driver 下显示 404
				image: publicUrl,
			});

			if (error) {
				throw error;
			}

			await reloadSession();

			onSuccess();
		} catch (e) {
			const errorMessage = e instanceof Error ? e.message : undefined;
			onError?.(errorMessage);
		} finally {
			setUploading(false);
		}
	};

	return (
		<>
			<div
				className="relative size-24 rounded-full overflow-hidden"
				{...getRootProps()}
			>
				<input {...getInputProps()} />
				<UserAvatar
					className="size-24 cursor-pointer text-xl"
					avatarUrl={user.image}
					name={user.name ?? ""}
					userId={user.id}
				/>

				{uploading && (
					<div className="absolute inset-0 z-20 flex items-center justify-center bg-card/90 rounded-full">
						<Spinner className="size-6" />
					</div>
				)}
			</div>

			<CropImageDialog
				image={image}
				open={cropDialogOpen}
				onOpenChange={setCropDialogOpen}
				onCrop={onCrop}
			/>
		</>
	);
}
