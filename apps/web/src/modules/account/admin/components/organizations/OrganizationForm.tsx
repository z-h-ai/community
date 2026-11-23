"use client";

import { adminOrganizationsQueryKey } from "@account/admin/lib/api";
import { getAdminPath } from "@account/admin/lib/links";
import { InviteMemberForm } from "@account/organizations/components/InviteMemberForm";
import { OrganizationMembersBlock } from "@account/organizations/components/OrganizationMembersBlock";
import {
	fullOrganizationQueryKey,
	useFullOrganizationQuery,
	useUpdateOrganizationMutation,
} from "@account/organizations/lib/api";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";
import {
	HH_CARD_DASHED,
	HH_EMPTY_ICON,
	HH_H3,
	HH_MUTED_TEXT,
} from "../huahuo-admin-people";

const organizationFormSchema = z.object({
	name: z.string().min(1),
});

type OrganizationFormValues = z.infer<typeof organizationFormSchema>;

export function OrganizationForm({
	organizationId,
}: {
	organizationId: string;
}) {
	const t = useTranslations();

	const { data: organization, isError } =
		useFullOrganizationQuery(organizationId);

	const updateOrganizationMutation = useUpdateOrganizationMutation();
	const queryClient = useQueryClient();

	const form = useForm<OrganizationFormValues>({
		resolver: zodResolver(organizationFormSchema),
		defaultValues: {
			name: organization?.name ?? "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ name }) => {
		// ADM-A-ORG1-1（工单 T-ADMIN-FIX-01 ADM-02a）：本表单只在 /admin/organizations/[id]
		// 携带 id 使用；组织不存在/无权/加载中时绝不允许走 createOrganizationMutation，
		// 否则管理员填错 URL 保存会静默创建脏组织。
		if (!organization) {
			return;
		}

		try {
			// T-ORG-RUNTIME-03：改名统一走 useUpdateOrganizationMutation →
			// Hono PUT /api/organizations/:id（owner/admin 鉴权 + 长度边界 +
			// 文本审核），不再经 better-auth organization.update 双写绕过校验。
			// better-auth 侧原本也要求调用者是组织 owner/admin 成员
			// （updateOrganization 先查 member 再按角色查权限），后台管理员非
			// 成员时两侧同样拒绝，鉴权口径不变；slug 不再随改名重生成，
			// 既有 /orgs/[slug] 链接保持有效。
			const newOrganization =
				await updateOrganizationMutation.mutateAsync({
					id: organization.id,
					name,
				});

			if (!newOrganization) {
				throw new Error("Could not save organization");
			}

			queryClient.setQueryData(
				fullOrganizationQueryKey(organizationId),
				newOrganization,
			);

			queryClient.invalidateQueries({
				queryKey: adminOrganizationsQueryKey,
			});

			toast.success(t("admin.organizations.form.notifications.success"));
		} catch (error) {
			// T-ORG-RUNTIME-03：非 2xx 展示后端 message（403 / 长度边界 /
			// 内容审核），拿不到再回退通用词条。
			toast.error(
				error instanceof Error && error.message
					? error.message
					: t("admin.organizations.form.notifications.error"),
			);
		}
	});

	// ADM-A-ORG1-1（工单 T-ADMIN-FIX-01 ADM-02a）：无效/无权 id 显示错误态
	// （文案为域内硬编码中文，不改 i18n 词条集），不再渲染表单 → 无新建入口；
	// 提供「返回组织列表」链接（复用页面壳 HH_BACK_LINK 的 .crumb 语言）。
	if (isError) {
		return (
			<div className={HH_CARD_DASHED}>
				<span className={HH_EMPTY_ICON}>
					<AlertTriangleIcon className="size-5" />
				</span>
				<p className={`mt-4 ${HH_H3}`}>组织不存在或无权访问</p>
				<p className={`mt-1 ${HH_MUTED_TEXT}`}>
					链接中的组织 ID 无效，或当前账号没有该组织的管理权限。
				</p>
				<div className="mt-5 flex justify-center">
					<Link
						href={getAdminPath("/organizations")}
						className="text-[13px] font-medium text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
					>
						返回组织列表
					</Link>
				</div>
			</div>
		);
	}

	return (
		<div className="grid grid-cols-1 gap-4">
			<Card>
				<CardHeader>
					<CardTitle>
						{organization
							? t("admin.organizations.form.updateTitle")
							: t("admin.organizations.form.createTitle")}
					</CardTitle>
				</CardHeader>
				<CardContent>
					<Form {...form}>
						<form
							onSubmit={onSubmit}
							className="grid grid-cols-1 gap-4"
						>
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem>
										<FormLabel>
											{t("admin.organizations.form.name")}
										</FormLabel>
										<FormControl>
											<Input {...field} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<div className="flex justify-end">
								<Button
									type="submit"
									disabled={
										updateOrganizationMutation.isPending
									}
								>
									{t("admin.organizations.form.save")}
								</Button>
							</div>
						</form>
					</Form>
				</CardContent>
			</Card>

			{organization && (
				<>
					<OrganizationMembersBlock
						organizationId={organization.id}
					/>
					<InviteMemberForm
						organizationId={organization.id}
						organizationSlug={organization.slug}
					/>
				</>
			)}
		</div>
	);
}
