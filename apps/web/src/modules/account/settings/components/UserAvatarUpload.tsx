"use client";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { toModerationUrl } from "@/modules/shared/lib/storage-url";
import { useSession } from "@account/auth/hooks/use-session";
import { useSignedUploadUrlMutation } from "@account/shared/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { requestImageModeration } from "@community/lib-client/content-moderation/client";
import { Spinner } from "@community/ui/shared/Spinner";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { v4 as uuid } from "uuid";
import { CropImageDialog } from "./CropImageDialog";
import {
	UNPARSABLE_IMAGE_MESSAGE,
	UNSUPPORTED_IMAGE_MESSAGE_AVATAR,
} from "./crop-image-decode";

/**
 * T-ACCT-V5-02：失败原因解析。
 *
 * better-auth client（better-fetch 非抛出路径）返回的 error 是普通对象
 * （{ ...body, status, statusText }，见 @better-fetch/fetch 的返回形态），
 * 不是 Error 实例——此前 `throw error` 后 catch 里 `instanceof Error`
 * 判不出，message 恒 undefined，用户只见通用「无法更新头像」（D-诊断
 * 实锤：Origin 非 trusted 时 signed-url 200 / PUT 200 / update-user 403
 * INVALID_ORIGIN）。这里把各形态里可诊断的信息抽成一行可读串：
 * message · code · HTTP status。
 */
export const extractErrorDetail = (e: unknown): string | null => {
	if (typeof e === "string" && e.trim()) {
		return e;
	}
	if (e instanceof Error && e.message.trim()) {
		return e.message;
	}
	if (e && typeof e === "object") {
		const record = e as Record<string, unknown>;
		const message =
			typeof record.message === "string" ? record.message.trim() : "";
		const code = typeof record.code === "string" ? record.code.trim() : "";
		const status =
			typeof record.status === "number" ? `HTTP ${record.status}` : "";
		const parts = [...new Set([message, code, status].filter(Boolean))];
		if (parts.length > 0) {
			return parts.join(" · ");
		}
	}
	return null;
};

export function UserAvatarUpload({
	onSuccess,
	onError,
}: {
	onSuccess: () => void;
	onError?: (message?: string) => void;
}) {
	const { user, reloadSession } = useSession();
	const t = useTranslations();
	const [uploading, setUploading] = useState(false);
	const [cropDialogOpen, setCropDialogOpen] = useState(false);
	const [image, setImage] = useState<File | null>(null);

	const getSignedUploadUrlMutation = useSignedUploadUrlMutation();

	const { getRootProps, getInputProps } = useDropzone({
		onDrop: (acceptedFiles) => {
			setImage(acceptedFiles[0]);
			setCropDialogOpen(true);
		},
		// DEF-ACCOUNT-008（B3）：不支持类型此前被 dropzone 静默丢弃（无
		// onDropRejected 回调）——补明确提示，与 onCrop(null) 报错同口径
		onDropRejected: () => {
			onError?.(UNSUPPORTED_IMAGE_MESSAGE_AVATAR);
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
			// 用户看到的是「点了没反应」，改为明确报错（口径收敛到共享常量）
			onError?.(UNPARSABLE_IMAGE_MESSAGE);
			return;
		}

		setUploading(true);
		// T-ACCT-V5-02：signed-url + PUT 成功后文件已落存储（域内无 DELETE
		// 端点，孤儿文件治理走依赖单）；此后失败只是 user.image 绑定没写进
		// DB，原 path 重试即可闭环——文案必须区分这个阶段
		let fileUploaded = false;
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
			fileUploaded = true;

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
			const detail = extractErrorDetail(e);
			// 失败原因透出到用户可见文案（不再只剩通用 toast）；fileUploaded
			// 阶段明确告知「文件已上传但保存失败」，重试即可闭环
			const message = fileUploaded
				? `头像文件已上传但保存失败${detail ? `：${detail}` : "，请稍后重试"}`
				: detail
					? `${t("settings.account.avatar.notifications.error")}：${detail}`
					: undefined;
			onError?.(message);
			// 失败收敛：清理裁剪态残留（上传态由 finally 复位，成功 toast
			// 只由 onSuccess 触发，不误报）
			setImage(null);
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
