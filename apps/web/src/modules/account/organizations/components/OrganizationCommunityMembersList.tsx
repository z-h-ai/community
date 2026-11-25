"use client";

import { useSession } from "@account/auth/hooks/use-session";
import {
	fullOrganizationQueryKey,
	removeOrganizationMember,
	updateOrganizationMemberRole,
	useFullOrganizationQuery,
} from "@account/organizations/lib/api";
import type { OrganizationMemberRole } from "@community/lib-server/auth";
import {
	type FilterOption,
	type MemberAction,
	type MemberData,
	MemberList,
} from "@community/ui/shared/MemberList";
import { isOrganizationAdminByMembership } from "@shared/organizations/lib/organization-admin";
import { useQueryClient } from "@tanstack/react-query";
import { LogOutIcon, TrashIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

export function OrganizationCommunityMembersList({
	organizationId,
}: {
	organizationId: string;
}) {
	const t = useTranslations();
	const queryClient = useQueryClient();
	const { user } = useSession();
	const { data: organization } = useFullOrganizationQuery(organizationId);

	// CROSS-07（B3）：只认组织成员角色，平台角色不再越权
	const userIsOrganizationAdmin = isOrganizationAdminByMembership(
		organization,
		user?.id,
	);

	// 转换组织成员数据为 MemberData 格式
	const transformedMembers: MemberData[] = (organization?.members ?? []).map(
		(member: any) => ({
			id: member.id,
			name: member.user?.name || null,
			email: member.user?.email || "",
			username: (member.user as any)?.username || null,
			image: member.user?.image || null,
			role: member.role,
			cpValue: (member.user as any)?.cpValue || 0,
			createdAt: member.createdAt.toISOString(),
			skills: (member.user as any)?.skills || [],
			userRoleString: (member.user as any)?.userRoleString || null,
			membershipLevel: (member.user as any)?.membershipLevel || null,
			inviter: member.inviter
				? {
						id: member.inviter.id,
						name: member.inviter.name || null,
						username: member.inviter.username || null,
					}
				: null,
		}),
	);

	// T-ORG-RUNTIME-04：成员角色/移除统一走 Hono 路由（:slug 定位组织），
	// 与 admin 分支（OrganizationMembersAdmin）同口径；不再经 better-auth
	// updateMemberRole / removeMember 绕过 GAP-13 与「保留≥1 管理者」保护。
	const updateMemberRole = async (
		memberId: string,
		role: OrganizationMemberRole,
	) => {
		const slug = organization?.slug;
		if (!slug) {
			toast.error("组织信息未加载，无法更新成员角色");
			return;
		}
		toast.promise(
			async () => {
				await updateOrganizationMemberRole({ slug, memberId, role });
			},
			{
				loading: "更新成员角色中...",
				success: () => {
					queryClient.invalidateQueries({
						queryKey: fullOrganizationQueryKey(organizationId),
					});
					return "成员角色更新成功";
				},
				error: (e: unknown) =>
					e instanceof Error ? e.message : "成员角色更新失败",
			},
		);
	};

	const removeMember = async (memberId: string) => {
		const slug = organization?.slug;
		if (!slug) {
			toast.error("组织信息未加载，无法移除成员");
			return;
		}
		toast.promise(
			async () => {
				await removeOrganizationMember({ slug, memberId });
			},
			{
				loading: "移除成员中...",
				success: () => {
					queryClient.invalidateQueries({
						queryKey: fullOrganizationQueryKey(organizationId),
					});
					return "成员移除成功";
				},
				error: (e: unknown) =>
					e instanceof Error ? e.message : "成员移除失败",
			},
		);
	};

	// 角色筛选选项
	const roleFilterOptions: FilterOption[] = [
		{ value: "member", label: "成员" },
		{ value: "admin", label: "管理员" },
		{ value: "owner", label: "负责人" },
		{ value: "viewer", label: "观众" },
	];

	// 主要操作按钮（对于非管理员，只显示角色选择）
	const primaryActions: MemberAction[] = userIsOrganizationAdmin
		? [
				{
					label: "角色设置",
					onClick: (member) => {
						// 这里需要实现角色设置逻辑
						// 由于 OrganizationRoleSelect 是一个特殊的组件，我们先保留原来的实现
					},
					hidden: (member) => member.role === "owner",
				},
			]
		: [];

	// 下拉菜单操作
	const dropdownActions: MemberAction[] = userIsOrganizationAdmin
		? [
				{
					label: (member: MemberData) =>
						member.id === user?.id ? "离开组织" : "移除成员",
					icon: (member: MemberData) =>
						member.id === user?.id ? LogOutIcon : TrashIcon,
					variant: "destructive",
					onClick: (member) => removeMember(member.id),
					disabled: (member) =>
						!userIsOrganizationAdmin || member.role === "owner",
				},
			]
		: [];

	return (
		<div className="space-y-4">
			<MemberList
				members={transformedMembers}
				loading={false}
				showAvatar={true}
				showLevel={true}
				showRole={true}
				showInviter={true}
				showSkills={true}
				showCP={true}
				showJoinDate={true}
				enableSearch={true}
				enableBatchSelect={false}
				enableFilters={true}
				searchPlaceholder="搜索成员姓名、邮箱或个人介绍..."
				roleFilterOptions={roleFilterOptions}
				primaryActions={primaryActions}
				dropdownActions={dropdownActions}
			/>
		</div>
	);
}
