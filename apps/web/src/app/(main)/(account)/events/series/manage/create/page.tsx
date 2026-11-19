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
	type EventSeriesSubmitPayload,
} from "@/modules/account/events/series/components/EventSeriesForm";
import { useUserOrganizations } from "@/modules/account/organizations/hooks/use-user-organizations";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

/**
 * P038 创建系列（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：值表 + B06 已签收管理页语言（P036 同构）：
 * - 壳：HH_CANVAS + MobilePageHeader + HH_PAGE_SHELL；页头 `.h1` +
 *   14px muted 副文；桌面返回链接 `.crumb`/ghost sm 语言。
 * - 表单本体走 EventSeriesForm（本批私有，HH 字段语言 + useFormField 接线）。
 * - 加载态（§10.2 .card.dashed）。
 * - 取数（useUserOrganizations）与提交 POST /api/event-series 零改动。
 */
export default function CreateEventSeriesPage() {
	const router = useRouter();
	const { organizations, isLoading } = useUserOrganizations();
	const [isSubmitting, setIsSubmitting] = useState(false);

	const organizationOptions = useMemo(
		() =>
			organizations.map((organization) => ({
				id: organization.id,
				name: organization.name,
			})),
		[organizations],
	);

	const handleCreate = async (payload: EventSeriesSubmitPayload) => {
		setIsSubmitting(true);
		try {
			const response = await fetch("/api/event-series", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error?.error || "创建系列失败");
			}

			toast.success("系列活动创建成功");
			router.push("/events/series/manage");
		} catch (error) {
			console.error("Error creating event series:", error);
			toast.error(
				error instanceof Error ? error.message : "创建系列失败",
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader
				title="创建系列"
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
						<h1 className={HH_PAGE_TITLE}>创建系列活动</h1>
						<p className={HH_PAGE_SUB}>
							设置系列标题、介绍与归属，后续可绑定多个活动场次。
						</p>
					</div>
					{isLoading ? (
						<div className={HH_CARD_DASHED}>
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								正在加载组织信息...
							</p>
						</div>
					) : (
						<EventSeriesForm
							mode="create"
							organizations={organizationOptions}
							isSubmitting={isSubmitting}
							onSubmit={handleCreate}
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
