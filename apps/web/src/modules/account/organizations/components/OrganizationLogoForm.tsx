"use client";

import {
	HH_CARD,
	HH_H3,
	HH_MUTED_TEXT,
} from "@account/organizations/components/huahuo-org-settings";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import {
	activeOrganizationQueryKey,
	organizationListQueryKey,
} from "@account/organizations/lib/api";
import { useSignedUploadUrlMutation } from "@account/shared/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { requestImageModeration } from "@community/lib-client/content-moderation/client";
import {
	toModerationUrl,
	toStorageDisplayUrl,
} from "@/modules/shared/lib/storage-url";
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

			const { error } = await authClient.organization.update({
				organizationId: activeOrganization.id,
				data: {
					logo: storedLogo,
				},
			});

			if (error) {
				throw error;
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
			toast.error(t("settings.account.avatar.notifications.error"));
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
