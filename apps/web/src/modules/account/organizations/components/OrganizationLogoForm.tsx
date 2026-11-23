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
import { toModerationUrl } from "@/modules/shared/lib/storage-url";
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

			const { error } = await authClient.organization.update({
				organizationId: activeOrganization.id,
				data: {
					logo: path,
				},
			});

			if (error) {
				throw error;
			}

			toast.success(t("settings.account.avatar.notifications.success"));

			// S3ACCT-2：cache 预写用 publicUrl（local driver 同源回读路径），
			// 与服务端 toLocalDisplayUrl 归一后的口径一致
			const publicLogoUrl = publicUrl ?? path;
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
