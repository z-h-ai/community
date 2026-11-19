"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD_DASHED,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import {
	EventSeriesForm,
	type EventSeriesFormValues,
	type EventSeriesSubmitPayload,
} from "@/modules/account/events/series/components/EventSeriesForm";
import { useUserOrganizations } from "@/modules/account/organizations/hooks/use-user-organizations";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

interface EventSeriesDetail {
	id: string;
	slug: string;
	title: string;
	description?: string | null;
	richContent?: string | null;
	coverImage?: string | null;
	logoImage?: string | null;
	tags?: string[];
	organizationId?: string | null;
	isActive: boolean;
}

/**
 * P037 编辑系列（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：值表 + B06 已签收管理页语言（P032 编辑页同构）：
 * - 壳：HH_CANVAS + MobilePageHeader + HH_PAGE_SHELL；页头 `.h1` +
 *   14px muted 副文；桌面返回 ghost sm。
 * - 加载态（§10.2 .card.dashed）；表单本体走 EventSeriesForm（本批私有）。
 * - 取数（GET /api/event-series/:id）、回填与失败跳转路由零改动。
 */
export default function EditEventSeriesPage() {
	const router = useRouter();
	const params = useParams();
	const seriesId = params.seriesId as string;
	const { organizations, isLoading: organizationsLoading } =
		useUserOrganizations();

	const [series, setSeries] = useState<EventSeriesDetail | null>(null);
	const [loadingSeries, setLoadingSeries] = useState(true);
	const [isSubmitting, setIsSubmitting] = useState(false);

	const organizationOptions = useMemo(
		() =>
			organizations.map((organization) => ({
				id: organization.id,
				name: organization.name,
			})),
		[organizations],
	);

	useEffect(() => {
		const fetchSeriesDetail = async () => {
			setLoadingSeries(true);
			try {
				const response = await fetch(`/api/event-series/${seriesId}`);
				if (!response.ok) {
					const error = await response.json();
					throw new Error(error?.error || "获取系列详情失败");
				}
				const result = await response.json();
				setSeries(result?.data ?? null);
			} catch (error) {
				console.error("Error fetching event series detail:", error);
				toast.error(
					error instanceof Error ? error.message : "获取系列详情失败",
				);
				router.push("/events/series/manage");
			} finally {
				setLoadingSeries(false);
			}
		};

		if (seriesId) {
			fetchSeriesDetail();
		}
	}, [router, seriesId]);

	const handleUpdate = async (payload: EventSeriesSubmitPayload) => {
		setIsSubmitting(true);
		try {
			const response = await fetch(`/api/event-series/${seriesId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error?.error || "更新系列失败");
			}

			toast.success("系列活动已更新");
			router.push("/events/series/manage");
		} catch (error) {
			console.error("Error updating event series:", error);
			toast.error(
				error instanceof Error ? error.message : "更新系列失败",
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	const initialValues = useMemo<Partial<EventSeriesFormValues> | undefined>(
		() =>
			series
				? {
						title: series.title,
						slug: series.slug,
						description: series.description || "",
						richContent: series.richContent || "",
						coverImage: series.coverImage || "",
						logoImage: series.logoImage || "",
						tags: (series.tags ?? []).join(", "),
						organizationId: series.organizationId || "none",
						isActive: series.isActive,
					}
				: undefined,
		[series],
	);

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader
				title="编辑系列"
				onBack={() => router.push("/events/series/manage")}
			/>
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto max-w-4xl">
					<div className="mb-8">
						<div className="mb-2 hidden lg:flex">
							<Button
								variant="ghost"
								size="sm"
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								asChild
							>
								<Link href="/events/series/manage">
									返回系列管理
								</Link>
							</Button>
						</div>
						<h1 className={HH_PAGE_TITLE}>编辑系列活动</h1>
						<p className={HH_PAGE_SUB}>
							更新系列介绍、封面与展示状态，变更会同步到系列页面。
						</p>
					</div>
					{loadingSeries || organizationsLoading || !initialValues ? (
						<div className={HH_CARD_DASHED}>
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								正在加载系列信息...
							</p>
						</div>
					) : (
						<EventSeriesForm
							mode="edit"
							organizations={organizationOptions}
							initialValues={initialValues}
							isSubmitting={isSubmitting}
							onSubmit={handleUpdate}
							onCancel={() =>
								router.push("/events/series/manage")
							}
						/>
					)}
				</div>
			</div>
		</div>
	);
}
