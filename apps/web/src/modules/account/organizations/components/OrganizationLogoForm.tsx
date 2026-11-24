"use client";

import {
	toModerationUrl,
	toStorageDisplayUrl,
} from "@/modules/shared/lib/storage-url";
import {
	HH_CARD,
	HH_H3,
	HH_MUTED_TEXT,
} from "@account/organizations/components/huahuo-org-settings";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import {
	activeOrganizationQueryKey,
	extractOrganizationApiError,
	organizationListQueryKey,
} from "@account/organizations/lib/api";
import { useSignedUploadUrlMutation } from "@account/shared/lib/api";
import { config } from "@community/config";
import { requestImageModeration } from "@community/lib-client/content-moderation/client";
import { Spinner } from "@community/ui/shared/Spinner";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import { CropImageDialog } from "../../settings/components/CropImageDialog";
import {
	UNSUPPORTED_IMAGE_MESSAGE_JPG_PNG,
	reportUnparsableCropImage,
} from "../../settings/components/crop-image-decode";

export function OrganizationLogoForm() {
	const t = useTranslations();
	const [uploading, setUploading] = useState(false);
	const [cropDialogOpen, setCropDialogOpen] = useState(false);
	const [image, setImage] = useState<File | null>(null);
	const { activeOrganization, refetchActiveOrganization } =
		useActiveOrganization();
	const queryClient = useQueryClient();
	const getSignedUploadUrlMutation = useSignedUploadUrlMutation();

	const { getRootProps, getInputProps } = useDropzone({
		onDrop: (acceptedFiles) => {
			setImage(acceptedFiles[0]);
			setCropDialogOpen(true);
		},
		// DEF-ACCOUNT-008（B3）：HEIC 等不支持类型此前被 dropzone 静默丢弃
		//（无 onDropRejected 回调，用户「选了没反应」）——补明确提示
		onDropRejected: () => {
			toast.error(UNSUPPORTED_IMAGE_MESSAGE_JPG_PNG);
		},
		accept: {
			"image/png": [".png"],
			"image/jpeg": [".jpg", ".jpeg"],
		},
		multiple: false,
	});

	if (!activeOrganization) {
		return null;
	}

	const onCrop = async (croppedImageData: Blob | null) => {
		if (!croppedImageData) {
			// DEF-ACCOUNT-008（B3）：源图不可解码（如 HEIC 在 Chromium/微信
			// 内核）时原先静默 return——「点了没反应」，对齐头像链路明确报错
			reportUnparsableCropImage();
			return;
		}

		setUploading(true);
		try {
			const path = `${activeOrganization.id}-${uuid()}.png`;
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

			// S3ORG-2（T-ORG-E2E-S3-01）：local driver 的 signedUrl 是同源相对
			// 直传路径（此时 publicUrl 与之同值、可直接回读），落库它而非裸
			// path——裸 path 回读拼 S3 公网 endpoint 在 local mock 下是断链。
			// S3 模式 signedUrl 为 presigned 绝对地址，维持落库裸 path 契约。
			const storedLogo = signedUrl.startsWith("/")
				? (publicUrl ?? signedUrl)
				: path;

			// T-ORG-RUNTIME-03：组织 logo 编辑统一走 Hono PUT
			// /api/organizations/:id（与 OrganizationCoverImageForm 同族），
			// 不再经 better-auth organization.update 双写——后者绕过
			// ensureImageSafe 图片审核与 withLocalDisplayUrls URL 归一。
			const updateResponse = await fetch(
				`/api/organizations/${activeOrganization.id}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ logo: storedLogo }),
				},
			);

			if (!updateResponse.ok) {
				const errorBody = await updateResponse.json().catch(() => ({}));
				throw new Error(
					extractOrganizationApiError(errorBody) ??
						t("settings.account.avatar.notifications.error"),
				);
			}

			toast.success(t("settings.account.avatar.notifications.success"));

			// S3ACCT-2 × S3ORG-2 冲突合成：cache 预写按实际落库值解析展示
			// URL——完整回读路径（local driver 落库形态）直通，裸 path（S3
			// 部署契约）拼 storage 端点
			const publicLogoUrl =
				toStorageDisplayUrl(storedLogo) ?? publicUrl ?? storedLogo;
			if (activeOrganization.slug) {
				queryClient.setQueryData(
					activeOrganizationQueryKey(activeOrganization.slug),
					(previous: any) =>
						previous
							? {
									...previous,
									logo: publicLogoUrl,
								}
							: previous,
				);
			}

			refetchActiveOrganization();
			queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});
		} catch (e) {
			toast.error(
				e instanceof Error && e.message
					? e.message
					: t("settings.account.avatar.notifications.error"),
			);
		} finally {
			setUploading(false);
		}
	};

	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<CardTitle className={HH_H3}>
					{t("organizations.settings.logo.title")}
				</CardTitle>
				<CardDescription className={HH_MUTED_TEXT}>
					{t("organizations.settings.logo.description")}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div
					className="relative size-24 rounded-full outline-none focus-visible:shadow-[var(--hh-focus-ring)]"
					{...getRootProps()}
				>
					<input {...getInputProps()} />
					<OrganizationLogo
						className="size-24 cursor-pointer text-xl"
						logoUrl={activeOrganization.logo}
						name={activeOrganization.name ?? ""}
					/>

					{uploading && (
						<div className="absolute inset-0 z-20 flex items-center justify-center rounded-full bg-hh-surface/90">
							<Spinner />
						</div>
					)}
				</div>
			</CardContent>

			<CropImageDialog
				image={image}
				open={cropDialogOpen}
				onOpenChange={setCropDialogOpen}
				onCrop={onCrop}
			/>
		</Card>
	);
}
