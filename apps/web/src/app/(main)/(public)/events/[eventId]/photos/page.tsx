"use client";

import { SITE_URL } from "@/lib/brand";
import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD_DASHED,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import { HH_TAB_TRIGGER } from "@/modules/public/events/detail/hh-style";
import { buildPhotosLoginHref } from "@/modules/public/events/photos/login-callback";
import {
	PHOTO_ALBUM_SHARE_OPTIONS,
	buildPhotoAlbumShareText,
} from "@/modules/public/events/photos/share-options";
import { useConfirmationAlert } from "@/modules/shared/components/ConfirmationAlertProvider";
import { config } from "@community/config";
import { useSession } from "@community/lib-client/auth/client";
import { buildPublicUrl } from "@community/lib-client/uploads/client";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Checkbox } from "@community/ui/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	useInfiniteQuery,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	ArrowLeft,
	Download,
	Grid3x3,
	Link2,
	Loader2,
	QrCode,
	Share2,
	Smartphone,
	Upload,
	User,
} from "lucide-react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

/**
 * P082 活动相册（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+
 * huahuo-events.ts / hh-style.ts 已签收常量（只 import 不改）：
 * - 画布（§1.1 --bg）HH_CANVAS；顶栏（§9.2 glass-tabs）sticky 玻璃吸顶条
 *   （1px line 下边 + blur），返回为 .btn-ghost sm、标题 15px/700。
 * - Tab（§9.3 .tabs）：pill 触发器 HH_TAB_TRIGGER（选中 ink 底白字），
 *   不保留旧下划线 tab。
 * - 视图切换（最新/最早/网格/列表/按拍摄者/批量管理）：§9.3 .seg 分段
 *   胶囊（28px、fill 轨道、选中 ink 底白字）。
 * - 照片瓦片（§10.2 卡片推导）：16px 圆角 + 1px line + fill 底，
 *   选中 ring-2 --primary（§10.3 focus 同源）；时间角标 ink/70 玻璃 chip。
 * - 删除（值表无红色系）：ghost 壳 + --orange-d 文字（HH_DANGER 语言），
 *   禁 destructive 红底。
 * - 空态（§10.2 .card.dashed）HH_CARD_DASHED；上传拖拽区 .drop 语言
 *   （1.5px 虚线 + 16px 圆角 + --bg 底 + hover 橙）；进度条（§10.9）
 *   6px、fill 轨道 + --primary 填充。
 * - 权限引导卡（§10.2 .card）+ 主操作橙胶囊；灯箱（预览/下载）逻辑
 *   零改动，仅下载胶囊改 glass-arrow 玻璃底 + ink 字（B01 口径）。
 * - 取数/上传/删除/批量/分享/权限判定逻辑零改动。
 */

/** §9.3 .seg 分段胶囊轨道 + 项（视图/排序/分组切换） */
const HH_SEG_TRACK =
	"inline-flex items-center gap-1 rounded-full bg-hh-fill p-1";
const HH_SEG_ITEM =
	"h-7 rounded-full px-3 text-[13px] font-medium transition-colors duration-200 ease-hh";
const HH_SEG_ON = "bg-hh-ink font-semibold text-hh-white shadow-none";
const HH_SEG_OFF = "text-hh-muted hover:bg-hh-surface hover:text-hh-ink";

/** 照片删除（值表无红色系）：ghost 壳 + orange-d（§11.1 危险动作推导） */
const HH_BTN_DELETE =
	"bg-transparent text-hh-orange-d shadow-none hover:bg-hh-orange-soft hover:text-hh-orange-d";

/** 照片瓦片（§10.2 卡片推导：16px 圆角 + line + fill 底） */
const HH_PHOTO_TILE =
	"relative group aspect-square overflow-hidden rounded-[16px] border border-hh-line bg-hh-fill";

/** 瓦片时间角标（ink/70 玻璃 chip） */
const HH_PHOTO_TIME_CHIP =
	"absolute bottom-1 left-1 rounded-[8px] bg-hh-ink/70 px-2 py-0.5 text-[11px] text-hh-white backdrop-blur-sm";

interface Photo {
	id: string;
	imageUrl: string;
	thumbnailUrl?: string | null;
	originalUrl?: string | null;
	caption?: string | null;
	createdAt: string;
	user: {
		id: string;
		name: string;
		image?: string | null;
		username?: string | null;
	};
}

// Format relative time
function formatRelativeTime(dateString: string): string {
	const date = new Date(dateString);
	const now = new Date();
	const diffInSeconds = Math.floor(now.getTime() - date.getTime()) / 1000;

	if (diffInSeconds < 60) {
		return "刚刚";
	}

	const diffInMinutes = Math.floor(diffInSeconds / 60);
	if (diffInMinutes < 60) {
		return `${diffInMinutes}分钟前`;
	}

	const diffInHours = Math.floor(diffInMinutes / 60);
	if (diffInHours < 24) {
		return `${diffInHours}小时前`;
	}

	const diffInDays = Math.floor(diffInHours / 24);
	if (diffInDays < 7) {
		return `${diffInDays}天前`;
	}

	const diffInWeeks = Math.floor(diffInDays / 7);
	if (diffInWeeks < 4) {
		return `${diffInWeeks}周前`;
	}

	// More than 4 weeks, show date
	return date.toLocaleDateString("zh-CN", {
		month: "short",
		day: "numeric",
	});
}

interface PhotosResponse {
	success: boolean;
	data: { photos: Photo[]; nextCursor?: string | null };
}

export default function EventPhotosPage() {
	const params = useParams();
	const router = useRouter();
	const { data: session } = useSession();
	const queryClient = useQueryClient();
	const { confirm } = useConfirmationAlert();

	const eventId = params.eventId as string;
	const [activeTab, setActiveTab] = useState<"all" | "my">("all");
	const [uploadOpen, setUploadOpen] = useState(false);
	const [selectedImage, setSelectedImage] = useState<string | null>(null);
	const [isUploading, setIsUploading] = useState(false);
	const [uploadProgress, setUploadProgress] = useState(0);
	const [uploadingFileName, setUploadingFileName] = useState<string | null>(
		null,
	);
	const [uploadingFileIndex, setUploadingFileIndex] = useState(0);
	const [uploadingTotalFiles, setUploadingTotalFiles] = useState(0);
	const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");
	const [groupBy, setGroupBy] = useState<"none" | "photographer">("none");
	const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
	const [selectionMode, setSelectionMode] = useState(false);
	const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(
		new Set(),
	);
	const [isBatchDeleting, setIsBatchDeleting] = useState(false);
	const [shareQrOpen, setShareQrOpen] = useState(false);
	const [shareQrUrl, setShareQrUrl] = useState("");
	const allPhotosLoadMoreRef = useRef<HTMLDivElement | null>(null);
	const myPhotosLoadMoreRef = useRef<HTMLDivElement | null>(null);

	// Fetch event information for sharing
	const { data: eventData } = useQuery({
		queryKey: ["event", eventId],
		queryFn: async () => {
			const res = await fetch(`/api/events/${eventId}`);
			if (!res.ok) {
				throw new Error("获取活动信息失败");
			}
			return res.json();
		},
		retry: 1,
	});

	// Check if user is registered for the event
	const { data: registrationData } = useQuery({
		queryKey: ["event-registration", eventId],
		queryFn: async () => {
			if (!session?.user) {
				return { isRegistered: false };
			}
			const res = await fetch(`/api/events/${eventId}/registration`);
			if (!res.ok) {
				return { isRegistered: false };
			}
			const data = await res.json();
			return { isRegistered: !!data.data }; // Check if registration exists
		},
		enabled: !!session?.user,
		retry: 1,
	});

	// Fetch all photos
	const {
		data: allPhotosPages,
		isLoading: allPhotosLoading,
		isFetchingNextPage: isFetchingMorePhotos,
		error: allPhotosErrorRaw,
		fetchNextPage,
		hasNextPage,
	} = useInfiniteQuery<PhotosResponse, Error>({
		queryKey: ["event-photos", eventId],
		queryFn: async ({ pageParam }) => {
			const searchParams = new URLSearchParams({
				limit: "24",
			});

			if (typeof pageParam === "string" && pageParam.length > 0) {
				searchParams.set("cursor", pageParam);
			}

			const res = await fetch(
				`/api/events/${eventId}/photos?${searchParams.toString()}`,
			);
			if (!res.ok) {
				const errorData = await res.json().catch(() => ({}));
				throw new Error(errorData.error || "获取照片失败");
			}
			return res.json();
		},
		getNextPageParam: (lastPage) => lastPage?.data?.nextCursor ?? undefined,
		initialPageParam: undefined,
		retry: 2,
		retryDelay: 1000,
	});

	// Fetch my photos
	const {
		data: myPhotosPages,
		isLoading: myPhotosLoading,
		error: myPhotosErrorRaw,
		isFetchingNextPage: isFetchingMoreMyPhotos,
		fetchNextPage: fetchNextMyPhotos,
		hasNextPage: hasMoreMyPhotos,
	} = useInfiniteQuery<PhotosResponse, Error>({
		queryKey: ["my-event-photos", eventId],
		queryFn: async ({ pageParam }) => {
			const searchParams = new URLSearchParams({
				limit: "24",
			});

			if (typeof pageParam === "string" && pageParam.length > 0) {
				searchParams.set("cursor", pageParam);
			}

			const res = await fetch(
				`/api/events/${eventId}/photos/my?${searchParams.toString()}`,
			);
			if (!res.ok) {
				const errorData = await res.json().catch(() => ({}));
				throw new Error(errorData.error || "获取我的照片失败");
			}
			return res.json();
		},
		enabled: !!session?.user,
		getNextPageParam: (lastPage) => lastPage?.data?.nextCursor ?? undefined,
		initialPageParam: undefined,
		retry: 2,
		retryDelay: 1000,
	});

	const allPhotos =
		allPhotosPages?.pages.flatMap((page) => page.data.photos) || [];
	const myPhotos =
		myPhotosPages?.pages.flatMap((page) => page.data.photos) || [];
	const allPhotosError = allPhotosErrorRaw ?? null;
	const myPhotosError = myPhotosErrorRaw ?? null;

	// Check if user can upload
	const canUpload = !!session?.user && !!registrationData?.isRegistered;

	useEffect(() => {
		const target = allPhotosLoadMoreRef.current;
		if (!target || !hasNextPage) return;

		const observer = new IntersectionObserver(
			(entries) => {
				const [entry] = entries;
				if (
					entry.isIntersecting &&
					hasNextPage &&
					!isFetchingMorePhotos
				) {
					fetchNextPage();
				}
			},
			{ rootMargin: "480px", threshold: 0.01 },
		);

		observer.observe(target);

		return () => observer.disconnect();
	}, [fetchNextPage, hasNextPage, isFetchingMorePhotos]);

	useEffect(() => {
		const target = myPhotosLoadMoreRef.current;
		if (!target || !hasMoreMyPhotos) return;

		const observer = new IntersectionObserver(
			(entries) => {
				const [entry] = entries;
				if (
					entry.isIntersecting &&
					hasMoreMyPhotos &&
					!isFetchingMoreMyPhotos
				) {
					fetchNextMyPhotos();
				}
			},
			{ rootMargin: "480px", threshold: 0.01 },
		);

		observer.observe(target);

		return () => observer.disconnect();
	}, [fetchNextMyPhotos, hasMoreMyPhotos, isFetchingMoreMyPhotos]);

	// Check upload permission
	const checkUploadPermission = useCallback(() => {
		// Check if user is logged in
		if (!session?.user) {
			toast.error("请先登录后再上传照片", {
				action: {
					label: "去登录",
					onClick: () =>
						router.push(
							buildPhotosLoginHref(
								window.location.href,
								window.location.origin,
							),
						),
				},
			});
			return false;
		}

		// Check if user is registered for the event
		const isRegistered = registrationData?.isRegistered;
		if (!isRegistered) {
			toast.error("您需要报名参加活动后才能上传照片", {
				action: {
					label: "去报名",
					onClick: () => router.push(`/events/${eventId}/register`),
				},
			});
			return false;
		}

		return true;
	}, [session, registrationData, router, eventId]);

	const uploadToSignedUrl = (
		signedUrl: string,
		file: File,
		onProgress?: (loaded: number, total?: number) => void,
	) =>
		new Promise<void>((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			xhr.open("PUT", signedUrl, true);

			if (file.type) {
				xhr.setRequestHeader("Content-Type", file.type);
			}

			xhr.upload.onprogress = (event) => {
				if (onProgress) {
					onProgress(
						event.loaded,
						event.lengthComputable ? event.total : undefined,
					);
				}
			};

			xhr.onerror = () => reject(new Error("图片上传失败，请重试"));
			xhr.onload = () => {
				if (xhr.status >= 200 && xhr.status < 300) {
					resolve();
				} else {
					reject(new Error("图片上传失败，请重试"));
				}
			};

			xhr.send(file);
		});

	// Handle file upload (shared logic)
	const uploadFile = async (
		file: File,
		onProgress?: (loaded: number, total?: number) => void,
	) => {
		// Check file size (max 10MB)
		if (file.size > 10 * 1024 * 1024) {
			throw new Error("图片大小不能超过10MB");
		}

		// Check file type
		if (!file.type.startsWith("image/")) {
			throw new Error("请选择图片文件");
		}

		try {
			// Generate unique path for the file
			const timestamp = Date.now();
			const randomStr = Math.random().toString(36).substring(2, 8);
			const extension =
				file.name.split(".").pop()?.toLowerCase() || "jpg";
			const fileName = `events/${eventId}/photos/${timestamp}_${randomStr}.${extension}`;

			const searchParams = new URLSearchParams({
				bucket: config.storage.bucketNames.public,
				path: fileName,
			});

			if (file.type) {
				searchParams.set("contentType", file.type);
			}

			// Get signed upload URL to let the client upload directly to S3
			const signedUrlRes = await fetch(
				`/api/uploads/signed-upload-url?${searchParams.toString()}`,
				{
					method: "POST",
					credentials: "include",
				},
			);

			if (!signedUrlRes.ok) {
				const errorData = await signedUrlRes.json().catch(() => ({}));
				throw new Error(
					errorData.error || errorData.message || "获取上传地址失败",
				);
			}

			const { signedUrl, publicUrl } = (await signedUrlRes.json()) as {
				signedUrl?: string;
				publicUrl?: string;
			};

			if (!signedUrl) {
				throw new Error("获取上传地址失败");
			}

			await uploadToSignedUrl(signedUrl, file, onProgress);

			const fileUrl =
				publicUrl ??
				buildPublicUrl(
					fileName,
					config.storage.endpoints.public,
					signedUrl,
				);

			// Then submit to photos API
			const submitRes = await fetch(`/api/events/${eventId}/photos`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ imageUrl: fileUrl }),
			});

			if (!submitRes.ok) {
				const errorData = await submitRes.json().catch(() => ({}));
				throw new Error(errorData.error || "提交照片失败");
			}

			return submitRes.json();
		} catch (error) {
			if (error instanceof Error) {
				throw error;
			}
			throw new Error("上传失败，请检查网络连接");
		}
	};

	// Handle image upload from file input (supports multiple files) - 带上传进度
	const handleImageUpload = async (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		const files = event.target.files;
		if (!files || files.length === 0) return;

		setIsUploading(true);
		const fileArray = Array.from(files);
		const totalFiles = fileArray.length;
		const totalBytes = fileArray.reduce((sum, file) => sum + file.size, 0);
		let uploadedBytes = 0;

		setUploadProgress(0);
		setUploadingTotalFiles(totalFiles);
		setUploadingFileIndex(0);
		setUploadingFileName(null);

		// 立即关闭上传对话框，在后台上传
		setUploadOpen(false);

		try {
			// 显示开始上传提示
			if (totalFiles > 1) {
				toast.info(`开始上传 ${totalFiles} 张照片，将在后台完成...`);
			}

			// 逐个上传文件，带进度
			const results: Array<PromiseSettledResult<unknown>> = [];

			for (let i = 0; i < fileArray.length; i++) {
				const file = fileArray[i];
				setUploadingFileName(file.name);
				setUploadingFileIndex(i + 1);

				const updateProgress = (loaded: number, total?: number) => {
					const currentLoaded = Math.min(
						loaded,
						typeof total === "number" ? total : file.size,
					);
					const overallLoaded = uploadedBytes + currentLoaded;
					const percent =
						totalBytes === 0
							? 100
							: Math.min(
									100,
									Math.round(
										(overallLoaded / totalBytes) * 100,
									),
								);
					setUploadProgress(percent);
				};

				try {
					const value = await uploadFile(file, updateProgress);
					results.push({ status: "fulfilled", value });
				} catch (error) {
					results.push({ status: "rejected", reason: error });
				} finally {
					uploadedBytes += file.size;
					const percent =
						totalBytes === 0
							? 100
							: Math.min(
									100,
									Math.round(
										(uploadedBytes / totalBytes) * 100,
									),
								);
					setUploadProgress(percent);
				}
			}
			setUploadingFileName(null);

			const successCount = results.filter(
				(r) => r.status === "fulfilled",
			).length;
			const failCount = results.filter(
				(r) => r.status === "rejected",
			).length;

			// 如果有失败，显示哪些文件失败了
			const errors: string[] = [];
			results.forEach((result, index) => {
				if (
					result.status === "rejected" &&
					result.reason instanceof Error
				) {
					errors.push(
						`文件 ${fileArray[index].name}: ${result.reason.message}`,
					);
				}
			});

			if (successCount > 0) {
				const message =
					totalFiles === 1
						? "照片上传成功！"
						: `成功上传 ${successCount} 张照片${failCount > 0 ? `，${failCount} 张失败` : ""}`;
				toast.success(message);

				// Invalidate queries to refresh photos
				queryClient.invalidateQueries({
					queryKey: ["event-photos", eventId],
				});
				queryClient.invalidateQueries({
					queryKey: ["my-event-photos", eventId],
				});
			} else {
				// All failed
				const errorMsg =
					errors.length > 0
						? `上传失败: ${errors[0]}`
						: "所有文件上传失败，请重试";
				toast.error(errorMsg);
			}
		} catch (error) {
			console.error("Upload error:", error);
			toast.error("上传失败，请重试");
		} finally {
			setIsUploading(false);
			setUploadProgress(0);
			setUploadingFileName(null);
			setUploadingFileIndex(0);
			setUploadingTotalFiles(0);
			// Reset input
			event.target.value = "";
		}
	};

	const clearSelection = () => {
		setSelectionMode(false);
		setSelectedPhotoIds(new Set());
	};

	// Handle photo delete
	const handleDeletePhoto = async (photoId: string) => {
		confirm({
			title: "确定要删除这张照片吗？",
			destructive: true,
			onConfirm: async () => {
				try {
					const res = await fetch(`/api/events/${eventId}/photos`, {
						method: "DELETE",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ photoId }),
					});

					if (!res.ok) {
						const errorData = await res.json().catch(() => ({}));
						throw new Error(errorData.error || "删除失败");
					}

					toast.success("照片已删除");
					queryClient.invalidateQueries({
						queryKey: ["event-photos", eventId],
					});
					queryClient.invalidateQueries({
						queryKey: ["my-event-photos", eventId],
					});
				} catch (error) {
					console.error("Delete error:", error);
					toast.error(
						error instanceof Error
							? error.message
							: "删除失败，请重试",
					);
				}
			},
		});
	};

	const handleBatchDelete = async () => {
		const ids = Array.from(selectedPhotoIds);
		if (ids.length === 0) {
			toast.error("请先选择要删除的照片");
			return;
		}
		confirm({
			title: `确定删除选中的 ${ids.length} 张照片吗？`,
			destructive: true,
			onConfirm: async () => {
				setIsBatchDeleting(true);

				try {
					await Promise.all(
						ids.map(async (photoId) => {
							const res = await fetch(
								`/api/events/${eventId}/photos`,
								{
									method: "DELETE",
									headers: {
										"Content-Type": "application/json",
									},
									body: JSON.stringify({ photoId }),
								},
							);
							if (!res.ok) {
								const errorData = await res
									.json()
									.catch(() => ({}));
								throw new Error(errorData.error || "删除失败");
							}
						}),
					);

					toast.success(`已删除 ${ids.length} 张照片`);
					clearSelection();
					queryClient.invalidateQueries({
						queryKey: ["event-photos", eventId],
					});
					queryClient.invalidateQueries({
						queryKey: ["my-event-photos", eventId],
					});
				} catch (error) {
					console.error("Batch delete error:", error);
					toast.error(
						error instanceof Error
							? error.message
							: "删除失败，请重试",
					);
				} finally {
					setIsBatchDeleting(false);
				}
			},
		});
	};

	// Share album
	const eventTitle = eventData?.data?.title || "活动";

	const resolveShareUrl = useCallback(() => {
		if (typeof window === "undefined") {
			return "";
		}
		return window.location.href;
	}, []);

	const handleOpenShareQr = () => {
		const shareUrl = resolveShareUrl();
		if (!shareUrl) {
			toast.error("暂时无法获取分享链接");
			return;
		}
		setShareQrUrl(shareUrl);
		setShareQrOpen(true);
	};

	const handleNativeShare = async () => {
		const shareUrl = resolveShareUrl();
		if (!shareUrl) {
			toast.error("暂时无法获取分享链接");
			return;
		}

		if (!navigator.share) {
			toast.info("当前设备不支持原生分享，请使用复制链接");
			return;
		}

		try {
			await navigator.share({
				title: `${eventTitle}活动相册`,
				text: buildPhotoAlbumShareText(eventTitle),
				url: shareUrl,
			});
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") {
				return;
			}
			toast.error("分享失败");
		}
	};

	const handleCopyShareLink = async () => {
		const shareUrl = resolveShareUrl();
		if (!shareUrl) {
			toast.error("暂时无法获取分享链接");
			return;
		}

		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(shareUrl);
				toast.success("链接已复制");
				return;
			}

			window.prompt("复制链接", shareUrl);
			toast.success("请手动复制链接");
		} catch {
			toast.error("复制失败");
		}
	};

	const handleShareOptionClick = async (
		optionId: (typeof PHOTO_ALBUM_SHARE_OPTIONS)[number]["id"],
	) => {
		switch (optionId) {
			case "qr":
				handleOpenShareQr();
				return;
			case "native":
				await handleNativeShare();
				return;
			case "copyLink":
				await handleCopyShareLink();
				return;
			default:
				return;
		}
	};
	const shareQrCodeValue = shareQrUrl || `${SITE_URL}/events`;

	const PhotoGrid = ({
		photos,
		loading,
		canDelete,
		error,
		sortBy,
		groupBy,
		loadMoreRef,
		isFetchingMore,
		hasMore,
		selectionMode: selectionModeProp = false,
		selectedPhotoIds: selectedPhotoIdsProp = new Set<string>(),
		onToggleSelect,
		onManualLoadMore,
		viewMode: viewModeProp = "grid",
	}: {
		photos: Photo[];
		loading: boolean;
		canDelete?: boolean;
		error?: Error | null;
		sortBy?: "newest" | "oldest";
		groupBy?: "none" | "photographer";
		loadMoreRef?: React.RefObject<HTMLDivElement | null>;
		isFetchingMore?: boolean;
		hasMore?: boolean;
		selectionMode?: boolean;
		selectedPhotoIds?: Set<string>;
		onToggleSelect?: (photoId: string) => void;
		onManualLoadMore?: () => void;
		viewMode?: "grid" | "list";
	}) => {
		const renderLoadMore = () => {
			if (!loadMoreRef) return null;
			if (!hasMore && !isFetchingMore) return null;

			return (
				<div
					ref={(node) => {
						if (loadMoreRef) {
							loadMoreRef.current = node;
						}
					}}
					className="flex flex-col items-center justify-center gap-3 py-6 text-sm text-hh-muted"
				>
					{isFetchingMore ? (
						<>
							<Loader2 className="size-4 animate-spin" />
							<span>加载更多照片...</span>
						</>
					) : (
						<>
							<span>继续下滑加载更多</span>
							<Button
								variant="outline"
								size="sm"
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								onClick={onManualLoadMore}
								disabled={!hasMore || isFetchingMore}
							>
								点击加载更多
							</Button>
						</>
					)}
				</div>
			);
		};

		if (loading) {
			return (
				<div className="flex justify-center py-12">
					<Loader2 className="size-8 animate-spin text-hh-muted" />
				</div>
			);
		}

		if (error) {
			return (
				<div className="flex flex-col items-center justify-center py-12 text-center">
					<div className="mb-4 text-hh-orange-d">
						<svg
							className="mx-auto size-12"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
							/>
						</svg>
					</div>
					<p className="mb-2 text-[13px] leading-[1.6] text-hh-muted">
						{error.message || "加载照片失败"}
					</p>
					<Button
						variant="outline"
						size="sm"
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						onClick={() => {
							queryClient.invalidateQueries({
								queryKey: ["event-photos", eventId],
							});
							queryClient.invalidateQueries({
								queryKey: ["my-event-photos", eventId],
							});
						}}
					>
						重试
					</Button>
				</div>
			);
		}

		if (photos.length === 0) {
			return (
				<div
					className={cn(
						HH_CARD_DASHED,
						"mx-auto flex max-w-md flex-col items-center py-10 text-center",
					)}
				>
					<div className="mb-4 flex size-12 items-center justify-center rounded-full bg-hh-fill">
						<Grid3x3 className="size-6 text-hh-muted" />
					</div>
					<p className={cn(HH_PAGE_TITLE, "text-base")}>还没有照片</p>
					<p className={cn(HH_PAGE_SUB, "mt-1")}>
						成为第一个上传照片的人！
					</p>
				</div>
			);
		}

		// Sort photos
		const sortedPhotos = [...photos];
		if (sortBy === "newest") {
			sortedPhotos.sort(
				(a, b) =>
					new Date(b.createdAt).getTime() -
					new Date(a.createdAt).getTime(),
			);
		} else if (sortBy === "oldest") {
			sortedPhotos.sort(
				(a, b) =>
					new Date(a.createdAt).getTime() -
					new Date(b.createdAt).getTime(),
			);
		}

		// Group photos by photographer or just display grid
		if (groupBy === "photographer") {
			// Group photos by user
			const groupedPhotos = sortedPhotos.reduce(
				(acc, photo) => {
					const userId = photo.user.id;
					const userName = photo.user.name;
					if (!acc[userId]) {
						acc[userId] = {
							user: photo.user,
							photos: [],
						};
					}
					acc[userId].photos.push(photo);
					return acc;
				},
				{} as Record<string, { user: Photo["user"]; photos: Photo[] }>,
			);

			// Sort groups by user name
			const sortedGroups = Object.values(groupedPhotos).sort((a, b) =>
				a.user.name.localeCompare(b.user.name),
			);

			return (
				<div className="space-y-8">
					{sortedGroups.map((group) => (
						<div key={group.user.id}>
							<div className="flex items-center gap-3 mb-4">
								{group.user.image ? (
									<Image
										src={group.user.image}
										alt={group.user.name}
										width={32}
										height={32}
										className="rounded-full border border-hh-line object-cover"
									/>
								) : (
									<div className="flex size-8 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d">
										<User className="size-4" />
									</div>
								)}
								<h3 className="text-sm font-bold text-hh-ink">
									{group.user.name}
									<span className="ml-2 text-[13px] font-medium text-hh-muted tabular-nums">
										({group.photos.length} 张)
									</span>
								</h3>
							</div>
							<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
								{group.photos.map((photo) => {
									const displayUrl = photo.imageUrl;
									const thumbnailUrl =
										photo.thumbnailUrl || displayUrl;

									return (
										<div
											key={photo.id}
											className={HH_PHOTO_TILE}
										>
											<Image
												src={thumbnailUrl}
												alt={
													photo.caption || "活动照片"
												}
												fill
												sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
												className="object-cover transition-transform duration-200 ease-hh group-hover:scale-[1.04]"
												onClick={() =>
													setSelectedImage(displayUrl)
												}
												loading="lazy"
											/>
											{canDelete && (
												<Button
													variant="ghost"
													size="sm"
													className={cn(
														HH_BTN_DELETE,
														"absolute top-1 right-1 bg-hh-surface/85 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100",
													)}
													onClick={() =>
														handleDeletePhoto(
															photo.id,
														)
													}
													aria-label="删除照片"
												>
													×
												</Button>
											)}
											<div className={HH_PHOTO_TIME_CHIP}>
												{formatRelativeTime(
													photo.createdAt,
												)}
											</div>
										</div>
									);
								})}
							</div>
						</div>
					))}
					{renderLoadMore()}
				</div>
			);
		}

		if (viewModeProp === "list") {
			return (
				<>
					<div className="space-y-3">
						{sortedPhotos.map((photo) => {
							const isSelected =
								selectionModeProp &&
								selectedPhotoIdsProp.has(photo.id);
							const displayUrl = photo.imageUrl;
							const thumbnailUrl =
								photo.thumbnailUrl || displayUrl;

							return (
								<div
									key={photo.id}
									className={cn(
										"flex items-center gap-3 rounded-[16px] border border-hh-line bg-hh-surface p-2 pr-3 shadow-hh",
										isSelected
											? "ring-2 ring-hh-primary"
											: "",
									)}
								>
									<div className="relative size-20 overflow-hidden rounded-[10px] bg-hh-fill">
										<Image
											src={thumbnailUrl}
											alt={photo.caption || "活动照片"}
											fill
											sizes="80px"
											className="object-cover"
											onClick={() =>
												setSelectedImage(displayUrl)
											}
										/>
									</div>
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2">
											<p className="truncate text-sm font-semibold text-hh-ink">
												{photo.caption || "未添加描述"}
											</p>
											<span className="text-xs text-hh-muted">
												{formatRelativeTime(
													photo.createdAt,
												)}
											</span>
										</div>
										<p className="truncate text-xs text-hh-muted">
											{photo.user?.name}
										</p>
									</div>
									{selectionModeProp && onToggleSelect ? (
										<Checkbox
											checked={isSelected}
											onCheckedChange={() =>
												onToggleSelect(photo.id)
											}
										/>
									) : null}
									{canDelete && !selectionModeProp && (
										<Button
											variant="ghost"
											size="sm"
											className={HH_BTN_DELETE}
											onClick={() =>
												handleDeletePhoto(photo.id)
											}
										>
											删除
										</Button>
									)}
								</div>
							);
						})}
					</div>
					{renderLoadMore()}
				</>
			);
		}

		// Default grid view
		return (
			<>
				<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
					{sortedPhotos.map((photo) => {
						const isSelected =
							selectionModeProp &&
							selectedPhotoIdsProp.has(photo.id);
						const displayUrl = photo.imageUrl;
						const thumbnailUrl = photo.thumbnailUrl || displayUrl;

						return (
							<div
								key={photo.id}
								className={cn(
									HH_PHOTO_TILE,
									isSelected ? "ring-2 ring-hh-primary" : "",
								)}
							>
								<Image
									src={thumbnailUrl}
									alt={photo.caption || "活动照片"}
									fill
									sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
									className="object-cover transition-transform duration-200 ease-hh group-hover:scale-[1.04]"
									onClick={() => setSelectedImage(displayUrl)}
									loading="lazy"
								/>
								{selectionModeProp && onToggleSelect ? (
									<div className="absolute top-2 left-2">
										<Checkbox
											checked={isSelected}
											onCheckedChange={() =>
												onToggleSelect(photo.id)
											}
											className="bg-hh-surface/90 shadow-none"
										/>
									</div>
								) : null}
								{canDelete && !selectionModeProp && (
									<Button
										variant="ghost"
										size="sm"
										className={cn(
											HH_BTN_DELETE,
											"absolute top-1 right-1 bg-hh-surface/85 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100",
										)}
										onClick={() =>
											handleDeletePhoto(photo.id)
										}
										aria-label="删除照片"
									>
										×
									</Button>
								)}
								{/* Time label */}
								<div className={HH_PHOTO_TIME_CHIP}>
									{formatRelativeTime(photo.createdAt)}
								</div>
							</div>
						);
					})}
				</div>
				{renderLoadMore()}
			</>
		);
	};

	return (
		<div className={cn(HH_CANVAS, "pb-24 lg:pb-6")}>
			{/* Header（§9.2 glass-tabs 吸顶玻璃条） */}
			<div className="sticky top-0 z-40 w-full border-b border-hh-line bg-hh-glass-tabs backdrop-blur-xl">
				<div className="flex h-14 items-center justify-between px-4 lg:px-6">
					<Button
						variant="ghost"
						size="sm"
						className={cn(HH_BTN_GHOST, HH_BTN_SM, "shadow-none")}
						onClick={() => router.push(`/events/${eventId}`)}
					>
						<ArrowLeft className="size-4" />
						返回活动
					</Button>
					<h1 className="text-[15px] font-bold tracking-[-0.01em] text-hh-ink">
						活动相册
					</h1>
					<div className="flex items-center gap-2">
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="ghost"
									size="icon"
									className={cn(
										HH_BTN_GHOST,
										"size-9 shadow-none",
									)}
									title="分享"
								>
									<Share2 className="size-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-40">
								{PHOTO_ALBUM_SHARE_OPTIONS.map((option) => (
									<DropdownMenuItem
										key={option.id}
										className="gap-2"
										onClick={() =>
											handleShareOptionClick(option.id)
										}
									>
										{option.id === "qr" ? (
											<QrCode className="h-4 w-4" />
										) : option.id === "native" ? (
											<Smartphone className="h-4 w-4" />
										) : (
											<Link2 className="h-4 w-4" />
										)}
										<span>{option.label}</span>
									</DropdownMenuItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>
			</div>

			{/* Tabs */}
			<div className="p-4 pb-24">
				<Tabs
					value={activeTab}
					defaultValue="all"
					className="w-full"
					onValueChange={(value) => {
						const next = value as "all" | "my";
						setActiveTab(next);
						if (next === "all") {
							clearSelection();
							setViewMode("grid");
						}
					}}
				>
					<div className="mb-4">
						<TabsList className="h-auto w-full justify-start gap-2 border-none bg-transparent p-0">
							<TabsTrigger value="all" className={HH_TAB_TRIGGER}>
								<Grid3x3 className="mr-2 size-4" />
								所有照片
							</TabsTrigger>
							<TabsTrigger
								value="my"
								disabled={!session?.user}
								className={HH_TAB_TRIGGER}
							>
								<User className="mr-2 size-4" />
								我的照片
							</TabsTrigger>
						</TabsList>
					</div>

					<div className="mb-4">
						<TabsContent value="all">
							{/* Controls for all photos */}
							<div className="mb-4 flex flex-wrap items-center gap-2">
								<div className={HH_SEG_TRACK}>
									<button
										onClick={() => setSortBy("newest")}
										className={cn(
											HH_SEG_ITEM,
											sortBy === "newest"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										最新上传
									</button>
									<button
										onClick={() => setSortBy("oldest")}
										className={cn(
											HH_SEG_ITEM,
											sortBy === "oldest"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										最早上传
									</button>
								</div>

								<div className={HH_SEG_TRACK}>
									<button
										onClick={() => setGroupBy("none")}
										className={cn(
											HH_SEG_ITEM,
											groupBy === "none"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										网格视图
									</button>
									<button
										onClick={() =>
											setGroupBy("photographer")
										}
										className={cn(
											HH_SEG_ITEM,
											groupBy === "photographer"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										按拍摄者分组
									</button>
								</div>
							</div>

							<PhotoGrid
								photos={allPhotos}
								loading={
									allPhotosLoading && !isFetchingMorePhotos
								}
								error={allPhotosError}
								sortBy={sortBy}
								groupBy={groupBy}
								loadMoreRef={allPhotosLoadMoreRef}
								isFetchingMore={isFetchingMorePhotos}
								hasMore={Boolean(hasNextPage)}
								onManualLoadMore={() => {
									if (hasNextPage && !isFetchingMorePhotos) {
										fetchNextPage();
									}
								}}
							/>
						</TabsContent>

						<TabsContent value="my">
							<div className="mb-4 flex flex-wrap items-center gap-2">
								<div className={HH_SEG_TRACK}>
									<button
										onClick={() => setViewMode("grid")}
										className={cn(
											HH_SEG_ITEM,
											viewMode === "grid"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										网格视图
									</button>
									<button
										onClick={() => setViewMode("list")}
										className={cn(
											HH_SEG_ITEM,
											viewMode === "list"
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										列表视图
									</button>
								</div>

								<div className={HH_SEG_TRACK}>
									<button
										onClick={() => {
											const next = !selectionMode;
											setSelectionMode(next);
											if (!next) {
												setSelectedPhotoIds(new Set());
											}
										}}
										className={cn(
											HH_SEG_ITEM,
											selectionMode
												? HH_SEG_ON
												: HH_SEG_OFF,
										)}
									>
										批量管理
									</button>
									<Button
										variant="outline"
										size="sm"
										disabled={
											selectedPhotoIds.size === 0 ||
											isBatchDeleting
										}
										onClick={handleBatchDelete}
										className={cn(
											HH_BTN_DELETE,
											HH_BTN_SM,
											"text-xs font-bold tabular-nums",
										)}
									>
										{isBatchDeleting
											? "删除中..."
											: `删除选中 (${selectedPhotoIds.size})`}
									</Button>
								</div>
							</div>

							<PhotoGrid
								photos={myPhotos}
								loading={
									myPhotosLoading && !isFetchingMoreMyPhotos
								}
								canDelete={true}
								error={myPhotosError}
								sortBy="newest"
								groupBy="none"
								loadMoreRef={myPhotosLoadMoreRef}
								isFetchingMore={isFetchingMoreMyPhotos}
								hasMore={Boolean(hasMoreMyPhotos)}
								selectionMode={selectionMode}
								selectedPhotoIds={selectedPhotoIds}
								onToggleSelect={(photoId) => {
									setSelectedPhotoIds((prev) => {
										const next = new Set(prev);
										if (next.has(photoId)) {
											next.delete(photoId);
										} else {
											next.add(photoId);
										}
										return next;
									});
								}}
								onManualLoadMore={() => {
									if (
										hasMoreMyPhotos &&
										!isFetchingMoreMyPhotos
									) {
										fetchNextMyPhotos();
									}
								}}
								viewMode={viewMode}
							/>
						</TabsContent>
					</div>
				</Tabs>
			</div>

			<Dialog open={shareQrOpen} onOpenChange={setShareQrOpen}>
				<DialogContent className="sm:max-w-sm">
					<DialogHeader>
						<DialogTitle>分享二维码</DialogTitle>
					</DialogHeader>
					<div className="flex flex-col items-center gap-4 py-2">
						<div className="rounded-[16px] border border-hh-line bg-hh-surface p-3 shadow-hh">
							<QRCode value={shareQrCodeValue} size={200} />
						</div>
						<p className="text-center text-xs leading-[1.6] text-hh-muted">
							扫码即可查看当前活动相册
						</p>
						<Button
							variant="outline"
							size="sm"
							className={cn(HH_BTN_GHOST, HH_BTN_SM, "w-full")}
							onClick={handleCopyShareLink}
						>
							<Link2 className="mr-2 size-4" />
							复制链接
						</Button>
					</div>
				</DialogContent>
			</Dialog>

			{isUploading && (
				<div className="fixed bottom-24 left-0 right-0 z-40 px-4 lg:bottom-20">
					<div className="mx-auto max-w-lg rounded-[16px] border border-hh-line bg-hh-surface/95 p-4 shadow-hh-lg backdrop-blur-xl">
						<div className="flex items-center justify-between text-sm font-semibold text-hh-ink">
							<span className="tabular-nums">
								正在上传照片
								{uploadingTotalFiles > 0
									? ` (${uploadingFileIndex}/${uploadingTotalFiles})`
									: ""}
							</span>
							<span className="text-hh-orange-d tabular-nums">
								{uploadProgress}%
							</span>
						</div>
						<p className="mt-1 truncate text-xs text-hh-muted">
							{uploadingFileName
								? `当前：${uploadingFileName}`
								: "准备上传..."}
						</p>
						{/* §10.9 进度条：6px、fill 轨道 + --primary 填充 */}
						<div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-hh-fill">
							<div
								className="h-full bg-hh-primary transition-[width] duration-200"
								style={{ width: `${uploadProgress}%` }}
							/>
						</div>
					</div>
				</div>
			)}

			{/* Upload Button */}
			{canUpload ? (
				<div className="fixed bottom-20 lg:bottom-4 left-0 right-0 flex justify-center gap-3 sm:gap-4 px-4 z-30">
					<Dialog
						open={uploadOpen}
						onOpenChange={(open) => {
							if (open && !checkUploadPermission()) {
								return;
							}
							setUploadOpen(open);
						}}
					>
						<DialogTrigger asChild>
							<Button
								className="h-12 rounded-full bg-none bg-hh-primary px-6 text-sm font-bold text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
								disabled={isUploading}
							>
								<Upload className="mr-2 size-5" />
								{isUploading ? "上传中..." : "上传照片"}
							</Button>
						</DialogTrigger>
						<DialogContent className="sm:max-w-md">
							<DialogHeader>
								<DialogTitle>从相册上传</DialogTitle>
							</DialogHeader>
							<div className="py-4">
								{/* §10.2 .drop 语言：1.5px 虚线 + 16px 圆角 + hover 橙 */}
								<label className="flex h-44 w-full cursor-pointer flex-col items-center justify-center rounded-[16px] border-[1.5px] border-dashed border-hh-line bg-hh-bg transition-colors duration-200 ease-hh hover:border-hh-orange hover:bg-hh-orange-soft/40">
									<div className="flex flex-col items-center justify-center pt-5 pb-6">
										<Upload className="mb-4 size-10 text-hh-muted" />
										<p className="text-sm font-semibold text-hh-ink">
											点击选择图片或拖拽到此处
										</p>
										<p className="mt-1 text-xs text-hh-muted">
											支持 JPG、PNG、WEBP
											格式，单个文件最大 10MB
										</p>
									</div>
									<input
										type="file"
										accept="image/*"
										multiple
										onChange={handleImageUpload}
										disabled={isUploading}
										className="hidden"
									/>
								</label>
							</div>
							{isUploading && (
								<div className="h-1.5 w-full overflow-hidden rounded-full bg-hh-fill">
									<div
										className="h-full bg-hh-primary transition-[width] duration-200"
										style={{ width: `${uploadProgress}%` }}
									/>
								</div>
							)}
						</DialogContent>
					</Dialog>
				</div>
			) : (
				<div className="fixed bottom-20 left-0 right-0 z-30 flex justify-center px-4 lg:bottom-4">
					<div className="mx-auto max-w-md rounded-[16px] border border-hh-line bg-hh-surface p-4 shadow-hh-lg">
						<p className="mb-2 text-sm font-bold text-hh-ink">
							{!session?.user
								? "需要登录并报名"
								: "需要报名参加活动"}
						</p>
						<p className="mb-3 text-xs leading-[1.6] text-hh-muted">
							{!session?.user
								? "您需要登录并报名参加活动后才能上传照片"
								: "您需要报名参加活动后才能上传照片"}
						</p>
						<Button
							className="h-9 w-full rounded-full bg-none bg-hh-primary px-4 text-[13px] font-bold text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
							onClick={() => {
								if (!session?.user) {
									router.push(
										buildPhotosLoginHref(
											window.location.href,
											window.location.origin,
										),
									);
								} else {
									router.push(`/events/${eventId}`);
								}
							}}
						>
							{!session?.user ? "去登录" : "去报名"}
						</Button>
					</div>
				</div>
			)}

			{/* Image Preview Modal（灯箱逻辑零改动，仅玻璃下载胶囊换 B01 口径） */}
			{selectedImage && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center bg-hh-ink/95"
					onClick={() => setSelectedImage(null)}
				>
					<img
						src={selectedImage}
						alt="Preview"
						className="max-h-full max-w-full object-contain"
					/>
					<a
						href={selectedImage}
						download
						onClick={(e) => e.stopPropagation()}
						className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-hh-glass-arrow px-4 py-2 text-sm font-semibold text-hh-ink shadow-hh transition-colors hover:bg-hh-surface"
					>
						<Download className="size-4" />
						下载照片
					</a>
				</div>
			)}
		</div>
	);
}
