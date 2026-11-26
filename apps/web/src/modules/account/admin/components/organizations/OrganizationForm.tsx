"use client";

import { adminOrganizationsQueryKey } from "@account/admin/lib/api";
import { getAdminPath } from "@account/admin/lib/links";
import {
	adminOrganizationDetailQueryKey,
	fetchAdminOrganization,
	updateAdminOrganization,
} from "@account/admin/lib/organizations";
import { InviteMemberForm } from "@account/organizations/components/InviteMemberForm";
import { OrganizationMembersBlock } from "@account/organizations/components/OrganizationMembersBlock";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { cn } from "@community/lib-shared/utils";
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
import { useOptionalSession } from "@shared/auth/hooks/use-session";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
	const { user } = useOptionalSession();

	// AD-06（工单 T-ADMIN-IMPL-03）：改名是 MANAGE_ORGANIZATIONS 写动作（仅
	// super_admin；legacy 'admin' 经 hasPermission 映射 super_admin 全集）。
	const canManageOrganizations = hasPermission(
		user,
		AdminPermission.MANAGE_ORGANIZATIONS,
	);

	// AD-06（断点 D-8）：读改走平台级 GET /api/admin/organizations/:id
	//（VIEW_ORGANIZATIONS）。原 better-auth getFullOrganization 要求调用者是
	// 该组织成员，平台管理员非成员必失败 → 详情页读回对全部管理员 100% 不可达。
	const {
		data: organization,
		isError,
		refetch,
	} = useQuery({
		queryKey: adminOrganizationDetailQueryKey(organizationId),
		queryFn: () => fetchAdminOrganization(organizationId),
		retry: false,
	});

	const queryClient = useQueryClient();

	const form = useForm<OrganizationFormValues>({
		resolver: zodResolver(organizationFormSchema),
		defaultValues: {
			name: organization?.name ?? "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ name }) => {
		// ADM-A-ORG1-1（工单 T-ADMIN-FIX-01 ADM-02a）：本表单只在 /admin/organizations/[id]
		// 携带 id 使用；组织不存在/无权/加载中时绝不提交，避免静默创建脏组织。
		if (!organization) {
			return;
		}

		try {
			// 改名融合口径（T-ORG-RUNTIME-03 + AD-06）：后台详情页平台管理员通常
			// 非组织成员，组织内端点 PUT /api/organizations/:id（owner/admin 鉴权）
			// 对其必 403（D-8），故走平台级端点 PUT /api/admin/organizations/:id
			//（Prisma 直写 + MANAGE_ORGANIZATIONS）；两方案同效消除了
			// better-auth organization.update 双写绕过校验的旧路径。平台级改名不
			// 联动改 slug（slug 变更属显式操作，走 body.slug 由端点查重，撞占用
			// 返回 409 文案），既有 /orgs/[slug] 链接保持有效。
			const updatedOrganization = await updateAdminOrganization(
				organization.id,
				{ name },
			);

			queryClient.setQueryData(
				adminOrganizationDetailQueryKey(organizationId),
				updatedOrganization,
			);

			queryClient.invalidateQueries({
				queryKey: adminOrganizationsQueryKey,
			});

			// 回读：以服务端落值为准刷新表单基线
			await refetch();
			form.reset({ name: updatedOrganization.name });

			toast.success(t("admin.organizations.form.notifications.success"));
		} catch (error) {
			// 不吞错（AD-09 口径）：409「slug 已被占用」、403 无权限文案透传，
			// 拿不到再回退通用词条。
			toast.error(
				error instanceof Error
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

	// 票3（DARK-R1-ADMIN）桌面双栏：lg 起主栏 = 成员管理（宽表格需要宽度），
	// 侧栏 300px = 编辑组织 + 邀请成员（表单类窄栏友好）。organization 未回
	// （加载中）保持单列，避免主栏空置；<lg（含移动 390）单列纵排不回归。
	return (
		<div
			className={cn(
				"grid grid-cols-1 gap-4",
				organization &&
					"lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start",
			)}
		>
			{/* 主栏。SettingsItem（共享件）默认按 md 视口断点做「标题 | 内容」双列
			    拆分（标题列 minmax(180px,240px)），放进 ~420px 主栏会把成员表格压到
			    ~150px；此处仅在本栏作用域内消费侧叠压为单列堆叠，标题占满主栏宽。 */}
			<div className="min-w-0 [&>section>div]:lg:grid-cols-1!">
				{organization && (
					<OrganizationMembersBlock
						organizationId={organization.id}
					/>
				)}
			</div>

			{/* 侧栏：编辑组织 + 邀请成员（窄栏纵向堆叠） */}
			<div className="min-w-0 space-y-4">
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
												{t(
													"admin.organizations.form.name",
												)}
											</FormLabel>
											<FormControl>
												<Input
													{...field}
													disabled={
														!canManageOrganizations
													}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								{!canManageOrganizations && (
									<p
										className={`text-[13px] ${HH_MUTED_TEXT}`}
									>
										组织改名需要 manage_organizations
										权限（仅平台超管），当前账号仅可查看
									</p>
								)}

								<div className="flex justify-end">
									<Button
										type="submit"
										disabled={
											!organization ||
											!canManageOrganizations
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
					<InviteMemberForm
						organizationId={organization.id}
						organizationSlug={organization.slug}
					/>
				)}
			</div>
		</div>
	);
}
