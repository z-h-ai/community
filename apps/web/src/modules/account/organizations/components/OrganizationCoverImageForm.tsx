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
import { useQueryClient } from "@tanstack/react-query";
import { ImageIcon, Upload, X } from "lucide-react";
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

export function OrganizationCoverImageForm() {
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

	const coverImageUrl =
		typeof activeOrganization.coverImage === "string" &&
		activeOrganization.coverImage.trim().length > 0
			? activeOrganization.coverImage
			: null;

	const onCrop = async (croppedImageData: Blob | null) => {
		if (!croppedImageData) {
			// DEF-ACCOUNT-008（B3）：源图不可解码（如 HEIC 在 Chromium/微信
			// 内核）时原先静默 return——「点了没反应」，对齐头像链路明确报错
			reportUnparsableCropImage();
			return;
		}

		setUploading(true);
		try {
			const path = `cover-${activeOrganization.id}-${uuid()}.png`;
			const { signedUrl, publicUrl } =
				await getSignedUploadUrlMutation.mutateAsync({
					path,
					bucket: config.storage.bucketNames.public,
				});

			const uploadResponse = await fetch(signedUrl, {
				method: "PUT",
				body: croppedImageData,
				headers: {
					"Content-Type": "image/png",
				},
			});

			if (!uploadResponse.ok) {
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
				"content",
			);

			// S3ORG-3（T-ORG-E2E-S3-01）：local driver 的 signedUrl 是同源相对
			// 直传路径（此时 publicUrl 与之同值、可直接回读），落库它而非裸
			// path——裸 path 回读拼 S3 公网 endpoint 在 local mock 下是断链。
			// S3 模式 signedUrl 为 presigned 绝对地址，维持落库裸 path 契约。
			const storedCoverImage = signedUrl.startsWith("/")
				? (publicUrl ?? signedUrl)
				: path;

			const updateResponse = await fetch(
				`/api/organizations/${activeOrganization.id}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						coverImage: storedCoverImage,
					}),
				},
			);

			if (!updateResponse.ok) {
				throw new Error("Failed to update organization cover image");
			}

			toast.success("组织封面图更新成功");

			// S3ACCT-2 × S3ORG-2 冲突合成：cache 预写按实际落库值解析展示
			// URL——完整回读路径（local driver 落库形态）直通，裸 path（S3
			// 部署契约）拼 storage 端点
			const publicCoverUrl =
				toStorageDisplayUrl(storedCoverImage) ??
				publicUrl ??
				storedCoverImage;
			if (activeOrganization.slug) {
				queryClient.setQueryData(
					activeOrganizationQueryKey(activeOrganization.slug),
					(previous: any) =>
						previous
							? {
									...previous,
									coverImage: publicCoverUrl,
								}
							: previous,
				);
			}

			refetchActiveOrganization();
			queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});
		} catch (e) {
			toast.error("封面图更新失败，请重试");
		} finally {
			setUploading(false);
		}
	};

	const handleDelete = async (e: React.MouseEvent) => {
		e.stopPropagation();
		setUploading(true);
		try {
			const updateResponse = await fetch(
				`/api/organizations/${activeOrganization.id}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						coverImage: null,
					}),
				},
			);

			if (!updateResponse.ok) {
				throw new Error("Failed to delete organization cover image");
			}

			toast.success("组织封面图已删除");

			if (activeOrganization.slug) {
				queryClient.setQueryData(
					activeOrganizationQueryKey(activeOrganization.slug),
					(previous: any) =>
						previous
							? {
									...previous,
									coverImage: null,
								}
							: previous,
				);
			}

			refetchActiveOrganization();
			queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});
		} catch (e) {
			toast.error("封面图删除失败，请重试");
		} finally {
			setUploading(false);
		}
	};

	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<CardTitle className={HH_H3}>组织封面图</CardTitle>
				<CardDescription className={HH_MUTED_TEXT}>
					上传组织封面图，建议尺寸为1200x400像素
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div
					className={`relative aspect-[3/1] w-full cursor-pointer overflow-hidden rounded-[16px] border-[1.5px] border-dashed border-[color:var(--hh-line-dash-strong)] transition-colors duration-150 outline-none focus-visible:shadow-[var(--hh-focus-ring)] ${
						isDragActive
							? "border-hh-orange bg-hh-orange-soft"
							: "bg-hh-bg hover:border-hh-orange"
					}`}
					{...getRootProps()}
				>
					<input {...getInputProps()} />

					{coverImageUrl ? (
						<div className="relative h-full w-full">
							<img
								src={coverImageUrl}
								alt="组织封面图"
								className="h-full w-full object-cover"
							/>
							<div className="absolute inset-0 flex items-center justify-center rounded-[16px] bg-black/40 opacity-0 transition-opacity duration-150 hover:opacity-100">
								<div className="text-center text-white">
									<Upload className="mx-auto mb-2 h-6 w-6" />
									{/* D-ORG-02 同族自查：遮罩文字原 HH_MUTED_TEXT（灰）压在
										bg-black/40 上对比不足且与白色图标脱节，改白字（仅展示层） */}
									<p className="text-sm leading-[1.6] text-hh-white">
										点击或拖拽更换封面图
									</p>
								</div>
							</div>
							<button
								type="button"
								aria-label="删除封面图"
								className={`absolute top-2 right-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-orange-d opacity-0 shadow-hh transition-opacity duration-150 hover:bg-hh-fill hover:opacity-100 focus-visible:opacity-100 focus-visible:shadow-[var(--hh-focus-ring)] ${uploading ? "pointer-events-none opacity-40" : ""}`}
								onClick={handleDelete}
								disabled={uploading}
							>
								<X className="h-4 w-4" />
							</button>
						</div>
					) : (
						<div className="flex h-full w-full flex-col items-center justify-center text-hh-muted">
							<ImageIcon className="mb-2 h-8 w-8" />
							<p className={HH_MUTED_TEXT}>
								{isDragActive
									? "放开以上传封面图"
									: "点击或拖拽上传封面图"}
							</p>
							<p className={cn("mt-1", HH_META)}>
								支持 PNG、JPEG 格式
							</p>
						</div>
					)}

					{uploading && (
						<div className="absolute inset-0 z-20 flex items-center justify-center rounded-[16px] bg-hh-surface/90">
							<div className="text-center">
								<Spinner />
								<p className={cn("mt-2", HH_MUTED_TEXT)}>
									上传中...
								</p>
							</div>
						</div>
					)}
				</div>

				<CropImageDialog
					image={image}
					open={cropDialogOpen}
					onOpenChange={setCropDialogOpen}
					onCrop={onCrop}
					aspectRatio={3}
					maxWidth={1200}
					maxHeight={400}
				/>
			</CardContent>
		</Card>
	);
}
