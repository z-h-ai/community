"use client";

import {
	toModerationUrl,
	toStorageDisplayUrl,
} from "@/modules/shared/lib/storage-url";
import {
	HH_CARD,
	HH_H3,
	HH_META,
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
import { cn } from "@community/lib-shared/utils";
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
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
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

	const { getRootProps, getInputProps, isDragActive } = useDropzone({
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
			// key 由服务端按用途分配（自报 path 可指向他人已有对象覆盖）
			const { signedUrl, publicUrl, path } =
				await getSignedUploadUrlMutation.mutateAsync({
					purpose: "organization-logo",
					organizationId: activeOrganization.id,
					filename: "logo.png",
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

	// D-ORG-02：无 logo 时 OrganizationLogo（shared，只读）渲染的 BoringAvatar
	// sunset 兜底被用户当成「已有 Logo」，加上 dropzone 本体无虚线环/无提示/cursor
	// 默认值，整卡呈现「标题 + 96px 圆形色块」的假 logo 空态，无法感知可上传。
	// 修复点只在消费层展示：无 logo 时改渲染纯 CSS 上传占位（虚线圆环 + 图标 +
	// 提示文字），有 logo 时保留预览并加 hover 更换提示；上传 handler/mutation
	// 与校验零改动。
	const hasLogo =
		typeof activeOrganization.logo === "string" &&
		activeOrganization.logo.trim().length > 0;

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
				<div className="flex items-center gap-4">
					<div
						className={cn(
							"relative size-24 shrink-0 cursor-pointer rounded-full outline-none transition-colors duration-150 focus-visible:shadow-[var(--hh-focus-ring)]",
							hasLogo
								? "overflow-hidden bg-hh-fill hover:shadow-hh-lg"
								: "border-[1.5px] border-dashed border-[color:var(--hh-line-dash-strong)] bg-hh-bg hover:border-hh-orange hover:bg-hh-orange-soft",
						)}
						{...getRootProps()}
					>
						<input {...getInputProps()} />

						{hasLogo ? (
							<>
								<OrganizationLogo
									className="size-24 cursor-pointer text-xl"
									logoUrl={activeOrganization.logo}
									name={activeOrganization.name ?? ""}
								/>
								<div className="absolute inset-0 z-10 flex items-center justify-center rounded-full bg-hh-scrim opacity-0 transition-opacity duration-150 hover:opacity-100">
									<span className="text-[11px] leading-[1.4] font-semibold text-hh-white">
										更换 Logo
									</span>
								</div>
							</>
						) : (
							<div className="flex size-full flex-col items-center justify-center gap-1 text-hh-muted">
								<Upload className="size-4" />
								<span className="text-[11px] leading-[1.4] font-semibold">
									上传 Logo
								</span>
							</div>
						)}

						{uploading && (
							<div className="absolute inset-0 z-20 flex items-center justify-center rounded-full bg-hh-surface/90">
								<Spinner />
							</div>
						)}
					</div>

					<div className="min-w-0">
						<p className={HH_MUTED_TEXT}>
							{isDragActive
								? "放开以上传 Logo"
								: hasLogo
									? "点击或拖拽更换 Logo"
									: "点击或拖拽上传 Logo"}
						</p>
						<p className={cn("mt-1", HH_META)}>
							支持 PNG、JPEG 格式
						</p>
					</div>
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
