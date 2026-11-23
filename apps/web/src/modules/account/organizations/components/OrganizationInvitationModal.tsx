"use client";

import { Button } from "@community/ui/ui/button";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { organizationListQueryKey } from "@account/organizations/lib/api";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_H3,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@/modules/public/organizations/components/huahuo-organizations";
import {
	HH_NOTICE_SOFT,
	HH_NOTICE_WARN,
} from "@/modules/public/organizations/components/huahuo-org-forms";
import { useRouter } from "@/hooks/router";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@community/lib-shared/utils";
import { CheckIcon, ClockIcon, InfoIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ElementType } from "react";
import { toast } from "sonner";

type StatusDisplay = {
	label: string;
	icon: ElementType;
	/** 花火标签三色映射（值表 §10.5/§10.9）：pending→warn、accepted→hot、
	 * rejected/cancelled→默认（花火无红色系，终态一律 muted 默认标签）。 */
	className: string;
};

const statusDisplayMap: Record<string, StatusDisplay> = {
	pending: {
		label: "待处理",
		icon: ClockIcon,
		className: HH_TAG_WARN,
	},
	accepted: {
		label: "已接受",
		icon: CheckIcon,
		className: HH_TAG_HOT,
	},
	rejected: {
		label: "已拒绝",
		icon: XIcon,
		className: HH_TAG_MUTED,
	},
	cancelled: {
		label: "已撤回",
		icon: XIcon,
		className: HH_TAG_MUTED,
	},
	canceled: {
		label: "已撤回",
		icon: XIcon,
		className: HH_TAG_MUTED,
	},
};

interface OrganizationInvitationModalProps {
	invitationId: string;
	organizationName: string;
	organizationSlug: string;
	logoUrl?: string;
	status: string;
	expiresAt: string;
	canRespond?: boolean;
	infoMessage?: string;
	targetUserName?: string;
	targetUserEmail?: string;
}

export function OrganizationInvitationModal({
	invitationId,
	organizationName,
	organizationSlug,
	logoUrl,
	status,
	expiresAt,
	canRespond = true,
	infoMessage,
	targetUserName,
	targetUserEmail,
}: OrganizationInvitationModalProps) {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const [submitting, setSubmitting] = useState<false | "accept" | "reject">(
		false,
	);

	const expiryText = useMemo(() => {
		try {
			return new Intl.DateTimeFormat("zh-CN", {
				dateStyle: "medium",
				timeStyle: "short",
			}).format(new Date(expiresAt));
		} catch (error) {
			return null;
		}
	}, [expiresAt]);

	const statusDisplay = useMemo<StatusDisplay | undefined>(() => {
		if (statusDisplayMap[status]) {
			return statusDisplayMap[status];
		}

		return {
			label: status,
			icon: InfoIcon,
			className: HH_TAG_MUTED,
		};
	}, [status]);

	const handleResponse = async (accept: boolean) => {
		setSubmitting(accept ? "accept" : "reject");
		try {
			if (accept) {
				const response = await fetch(
					`/api/organizations/invitations/${invitationId}/accept`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
						},
					},
				);

				const data = await response.json().catch(() => ({}));

				if (!response.ok) {
					throw new Error(data.error || "接受邀请失败");
				}

				if (data.status === "needs_profile") {
					const fields = Array.isArray(data.missingFields)
						? data.missingFields.join("、")
						: "资料信息";
					toast.info(`请先完善资料：${fields}`);
					router.replace(
						`/orgs/organization-invitation/${invitationId}/complete-profile`,
					);
					return;
				}

				await queryClient.invalidateQueries({
					queryKey: organizationListQueryKey,
				});

				router.replace(
					`/orgs/${data.organizationSlug ?? organizationSlug}`,
				);
				return;
			}

			// OR-4（T-ORG-RUNTIME-01）：拒绝走自研端点（org admin 或目标本人
			// targetUserId 匹配即可，不依赖邮箱）。better-auth rejectInvitation
			// 强校验 invitation.email === session.user.email，站内邀请的 email
			// 是占位地址，本人拒绝必 403。
			const response = await fetch(
				`/api/organizations/invitations/${invitationId}/reject`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
				},
			);
			const data = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(data.error || "拒绝邀请失败");
			}

			await queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});

			router.replace("/");
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "处理邀请时出错";
			toast.error(message);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div>
			<h1 className={HH_PAGE_TITLE}>
				{t("organizations.invitationModal.title")}
			</h1>
			<p className={cn(HH_PAGE_SUB, "mb-6")}>
				{t("organizations.invitationModal.description", {
					organizationName,
				})}
			</p>

			<div className="mb-6 flex items-center gap-3 rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-hh">
				<OrganizationLogo
					name={organizationName}
					logoUrl={logoUrl}
					className="size-12"
				/>
				<div className="flex-1">
					<strong className={HH_H3}>{organizationName}</strong>
					<div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-hh-muted">
						{statusDisplay ? (
							<span className={statusDisplay.className}>
								<statusDisplay.icon className="mr-1 size-3.5" />
								{statusDisplay.label}
							</span>
						) : null}
						{expiryText ? (
							<span>过期时间：{expiryText}</span>
						) : null}
					</div>
					{(targetUserName || targetUserEmail) && (
						<p className="mt-2 text-sm text-hh-muted">
							此邀请针对：
							<span className="font-medium text-hh-ink">
								{targetUserName || targetUserEmail}
							</span>
							{targetUserName && targetUserEmail ? (
								<span className="ml-1 text-hh-muted">
									({targetUserEmail})
								</span>
							) : null}
						</p>
					)}
				</div>
			</div>

			{infoMessage ? (
				<div
					className={cn(
						"mb-6 flex items-start gap-2",
						canRespond ? HH_NOTICE_SOFT : HH_NOTICE_WARN,
					)}
					role="alert"
				>
					<InfoIcon className="mt-0.5 size-4 shrink-0" />
					<span className="min-w-0 flex-1">{infoMessage}</span>
				</div>
			) : null}

			{canRespond ? (
				<div className="flex gap-2">
					<Button
						className={cn(HH_BTN_GHOST, "flex-1")}
						variant="outline"
						onClick={() => handleResponse(false)}
						disabled={submitting === "reject"}
					>
						<XIcon className="mr-1.5 size-4" />
						{t("organizations.invitationModal.decline")}
					</Button>
					<Button
						className={cn(HH_BTN_PRIMARY, "flex-1")}
						onClick={() => handleResponse(true)}
						disabled={submitting === "accept"}
					>
						<CheckIcon className="mr-1.5 size-4" />
						{t("organizations.invitationModal.accept")}
					</Button>
				</div>
			) : (
				<div className="flex justify-end">
					<Button
						variant="secondary"
						className={HH_BTN_GHOST}
						onClick={() => router.replace("/")}
					>
						返回社区
					</Button>
				</div>
			)}
		</div>
	);
}
